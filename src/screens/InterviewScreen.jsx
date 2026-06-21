import React, { useState, useRef, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useApp } from '../contexts/AppContext';
import { getChatResponse, analyzeFeedback, buildInterviewerPrompt, classifyError } from '../services/aiService';


const FONT_CLASS = { small: 'chat-font-small', medium: 'chat-font-medium', large: 'chat-font-large' };

function TypingIndicator() {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 4, padding: '12px 16px' }}>
      <span className="typing-dot" />
      <span className="typing-dot" />
      <span className="typing-dot" />
    </div>
  );
}

function ScoreBadge({ score }) {
  const color = score >= 8 ? 'var(--success)' : score >= 5 ? 'var(--primary-container)' : 'var(--error)';
  const bg    = score >= 8 ? 'rgba(78,222,163,0.1)' : score >= 5 ? 'rgba(245,158,11,0.1)' : 'rgba(255,180,171,0.1)';
  return (
    <span className="score-badge" style={{ color, background: bg, borderColor: color + '55' }}>
      {score}/10
    </span>
  );
}

function FeedbackCard({ item, index }) {
  return (
    <motion.div
      initial={{ opacity: 0, x: -10 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay: index * 0.04 }}
      style={{
        background: 'var(--surface-container-high)',
        border: '1px solid rgba(255,255,255,0.07)',
        borderRadius: '8px', padding: '12px',
        display: 'flex', flexDirection: 'column', gap: 8,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, justifyContent: 'space-between' }}>
        <span className="text-micro" style={{ color: 'var(--on-surface-variant)' }}>Q{item.questionNumber}</span>
        <ScoreBadge score={item.score} />
      </div>

      {item.scores && (
        <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginTop: -2 }}>
          <span style={{ fontSize: 9, fontWeight: 700, padding: '2px 5px', borderRadius: 4, background: 'rgba(255,255,255,0.03)', color: 'var(--on-surface-variant)', border: '1px solid var(--outline-variant)' }}>
            Comm: {item.scores.communication}/10
          </span>
          <span style={{ fontSize: 9, fontWeight: 700, padding: '2px 5px', borderRadius: 4, background: 'rgba(255,255,255,0.03)', color: 'var(--on-surface-variant)', border: '1px solid var(--outline-variant)' }}>
            Tech: {item.scores.technical_accuracy}/10
          </span>
          <span style={{ fontSize: 9, fontWeight: 700, padding: '2px 5px', borderRadius: 4, background: 'rgba(255,255,255,0.03)', color: 'var(--on-surface-variant)', border: '1px solid var(--outline-variant)' }}>
            Clarity: {item.scores.clarity}/10
          </span>
        </div>
      )}

      <p style={{ fontSize: 10, color: 'var(--on-surface-variant)', fontStyle: 'italic', lineHeight: 1.45, opacity: 0.8 }}>
        "{(item.question || '').slice(0, 72)}{(item.question || '').length > 72 ? '…' : ''}"
      </p>
      {item.what_was_good && (
        <div style={{ display: 'flex', gap: 6, alignItems: 'flex-start' }}>
          <span className="material-symbols-outlined" style={{ fontSize: 13, color: 'var(--success)', flexShrink: 0, marginTop: 1, fontVariationSettings: "'FILL' 1" }}>check_circle</span>
          <p style={{ fontSize: 11, color: 'var(--on-surface-variant)', lineHeight: 1.45 }}>{item.what_was_good}</p>
        </div>
      )}
      {item.how_to_improve && (
        <div style={{ display: 'flex', gap: 6, alignItems: 'flex-start' }}>
          <span className="material-symbols-outlined" style={{ fontSize: 13, color: 'var(--primary-container)', flexShrink: 0, marginTop: 1 }}>lightbulb</span>
          <p style={{ fontSize: 11, color: 'var(--on-surface-variant)', lineHeight: 1.45 }}>{item.how_to_improve}</p>
        </div>
      )}
    </motion.div>
  );
}

export default function InterviewScreen() {
  const {
    interviewData, currentQuestionIndex, setCurrentQuestionIndex,
    chatMessages, addChatMessage, liveFeedback, addLiveFeedback,
    chatFontSize, setChatFontSize, currentApiKey, currentProvider,
    navigate, saveInterviewToHistory, sessionId,
    timerDuration, setTimerDuration,
  } = useApp();

  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [streamingMessage, setStreamingMessage] = useState('');
  const [voiceEnabled, setVoiceEnabled] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [error, setError] = useState('');
  const [answerCount, setAnswerCount] = useState(0);
  const [analyzing, setAnalyzing] = useState(false);
  const [overallScore, setOverallScore] = useState(null);
  const [interviewComplete, setInterviewComplete] = useState(false);

  const [timeLeft, setTimeLeft] = useState(timerDuration);

  const chatEndRef = useRef(null);
  const recognitionRef = useRef(null);
  const synthRef = useRef(window.speechSynthesis);
  const interviewStartedRef = useRef(false);

  // Timer Effect
  useEffect(() => {
    if (timerDuration === 0 || interviewComplete || isTyping) return;
    const interval = setInterval(() => {
      setTimeLeft(prev => {
        if (prev <= 1) return 0;
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [timerDuration, interviewComplete, isTyping]);

  // Reset timer on question change or limit change
  useEffect(() => {
    setTimeLeft(timerDuration);
  }, [currentQuestionIndex, timerDuration, chatMessages.length]);

  const formatTime = (secs) => {
    if (secs <= 0) return '0:00';
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  const questions = interviewData?.questions || [];
  const totalQuestions = questions.length;
  const currentQ = questions[currentQuestionIndex] || '';

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages, streamingMessage, isTyping]);

  useEffect(() => {
    if (liveFeedback.length > 0) {
      const avg = liveFeedback.reduce((s, f) => s + (f.score || 0), 0) / liveFeedback.length;
      setOverallScore(Math.round(avg * 10));
    }
  }, [liveFeedback]);

  useEffect(() => {
    if (chatMessages.length === 0 && interviewData && questions.length > 0 && !interviewStartedRef.current) {
      interviewStartedRef.current = true;
      startInterview();
    }
  }, [interviewData]);

  useEffect(() => {
    const lastMsg = chatMessages[chatMessages.length - 1];
    if (!lastMsg || lastMsg.role !== 'assistant') return;
    const text = lastMsg.content || '';
    const match = text.match(/[Mm]oving to question (\d+)/i);
    if (match) {
      const nextIdx = parseInt(match[1]) - 1;
      if (nextIdx >= 0 && nextIdx < totalQuestions && nextIdx !== currentQuestionIndex) {
        setCurrentQuestionIndex(nextIdx);
      }
    }
    if (text.includes('concludes our interview')) setInterviewComplete(true);
  }, [chatMessages]);

  const buildSystemPrompt = useCallback(() => buildInterviewerPrompt({
    companyName: interviewData?.companyName || 'the company',
    interviewType: interviewData?.interviewType || 'Technical',
    jobRole: interviewData?.jobRole || 'the role',
    questions,
    currentQuestionIndex,
  }), [interviewData, questions, currentQuestionIndex]);

  const speak = useCallback((text) => {
    if (!voiceEnabled || !synthRef.current) return;
    synthRef.current.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.rate = 0.95;
    synthRef.current.speak(utter);
  }, [voiceEnabled]);

  async function startInterview() {
    setIsTyping(true);
    setError('');
    try {
      const systemPrompt = buildInterviewerPrompt({
        companyName: interviewData.companyName,
        interviewType: interviewData.interviewType,
        jobRole: interviewData.jobRole,
        questions,
        currentQuestionIndex: 0,
      });
      const aiText = await getChatResponse({
        systemPrompt,
        conversationHistory: [{ role: 'user', content: 'Please start the interview and ask me the first question.' }],
        apiKey: currentApiKey,
        provider: currentProvider,
        onChunk: (t) => setStreamingMessage(t),
      });
      setStreamingMessage('');
      addChatMessage({ role: 'assistant', content: aiText });
      speak(aiText);
    } catch (err) {
      setError(classifyError(err, currentProvider));
    } finally {
      setIsTyping(false);
    }
  }

  const handleSend = async (textOverride) => {
    const content = (textOverride || input).trim();
    if (!content || isTyping) return;
    setInput('');
    setError('');
    addChatMessage({ role: 'user', content });
    setAnswerCount(c => c + 1);
    const history = [...chatMessages, { role: 'user', content }];
    setIsTyping(true);
    setStreamingMessage('');
    try {
      const aiText = await getChatResponse({
        systemPrompt: buildSystemPrompt(),
        conversationHistory: history,
        apiKey: currentApiKey,
        provider: currentProvider,
        onChunk: (t) => setStreamingMessage(t),
      });
      setStreamingMessage('');
      addChatMessage({ role: 'assistant', content: aiText });
      speak(aiText);
      analyzeCandidateAnswer(content, currentQ, currentQuestionIndex);
    } catch (err) {
      setStreamingMessage('');
      setError(classifyError(err, currentProvider));
    } finally {
      setIsTyping(false);
    }
  };

  async function analyzeCandidateAnswer(answer, question, qIndex) {
    setAnalyzing(true);
    try {
      const feedback = await analyzeFeedback({
        question, answer,
        interviewType: interviewData?.interviewType || 'Technical',
        apiKey: currentApiKey, provider: currentProvider,
      });
      addLiveFeedback({ questionNumber: qIndex + 1, question, answer, ...feedback });
    } catch { /* silent */ }
    finally { setAnalyzing(false); }
  }

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSend(); }
  };

  const toggleVoiceInput = () => {
    if (!('SpeechRecognition' in window || 'webkitSpeechRecognition' in window)) {
      return setError('Voice recognition not supported in this browser.');
    }
    if (isRecording) { recognitionRef.current?.stop(); return setIsRecording(false); }
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    const r = new SR();
    r.continuous = true; r.interimResults = true; r.lang = 'en-US';
    r.onresult = (e) => {
      const transcript = Array.from(e.results)
        .map(result => result[0].transcript)
        .join('');
      setInput(transcript);
    };
    r.onend = () => setIsRecording(false);
    r.onerror = () => { setIsRecording(false); setError('Voice error. Please try again.'); };
    recognitionRef.current = r;
    r.start(); setIsRecording(true);
  };

  const handleFinish = () => {
    synthRef.current?.cancel();
    saveInterviewToHistory({
      session_id: sessionId,
      company_name: interviewData?.companyName,
      job_role: interviewData?.jobRole,
      interview_type: interviewData?.interviewType,
      difficulty_level: interviewData?.difficulty,
      timestamp: interviewData?.timestamp || new Date().toISOString(),
      messages: chatMessages,
      feedback: liveFeedback,
      questions,
      ai_provider: currentProvider,
    });
    navigate('results');
  };

  const canFinish = (interviewComplete || currentQuestionIndex >= totalQuestions - 1) && answerCount >= 2;
  const fontClass = FONT_CLASS[chatFontSize] || 'chat-font-medium';

  if (!interviewData) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--bg-primary)', flexDirection: 'column', gap: 16 }}>
        <p style={{ color: 'var(--text-muted)' }}>No interview data found.</p>
        <button onClick={() => navigate('input')} className="btn-primary" style={{ padding: '10px 20px', fontSize: 14 }}>Start New Interview</button>
      </div>
    );
  }

  const diffColor = interviewData.difficulty === 'Hard' ? 'var(--error)' : interviewData.difficulty === 'Easy' ? 'var(--success)' : 'var(--primary-container)';

  return (
    <div className="interview-page">
      {/* Header */}
      <div className="interview-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ fontSize: 13, fontFamily: 'var(--font-display)', fontWeight: 700, color: 'var(--on-surface)' }}>
                Question {Math.min(currentQuestionIndex + 1, totalQuestions)}
              </span>
              <span style={{ fontSize: 13, color: 'var(--on-surface-variant)' }}>of {totalQuestions}</span>
              {timerDuration > 0 && (
                <div className={`timer-badge ${timeLeft === 0 ? 'warning' : ''}`} style={{ marginLeft: 8 }}>
                  <span className="material-symbols-outlined" style={{ fontSize: 14 }}>
                    {timeLeft === 0 ? 'alarm' : 'schedule'}
                  </span>
                  <span>{timeLeft === 0 ? 'Overtime' : formatTime(timeLeft)}</span>
                </div>
              )}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 3 }}>
              <span className="material-symbols-outlined" style={{ fontSize: 11, color: 'var(--on-surface-variant)' }}>business</span>
              <span className="text-micro" style={{ color: 'var(--on-surface-variant)' }}>{interviewData.companyName}</span>
              <span style={{ color: 'var(--outline-variant)' }}>·</span>
              <span className="text-micro" style={{ color: 'var(--on-surface-variant)' }}>{interviewData.interviewType}</span>
              <span style={{ color: 'var(--outline-variant)' }}>·</span>
              <span className="text-micro" style={{ color: diffColor }}>{interviewData.difficulty}</span>
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          {/* Timer setting selector */}
          <div className="select-wrap" style={{ width: 105, height: 32, position: 'relative' }}>
            <select
              id="timer-select"
              className="form-input"
              style={{ padding: '4px 24px 4px 8px', fontSize: 11, height: 32, borderRadius: 6, background: 'var(--surface-container-high)', borderColor: 'var(--outline-variant)' }}
              value={timerDuration}
              onChange={e => setTimerDuration(parseInt(e.target.value, 10))}
            >
              <option value={0}>Timer Off</option>
              <option value={60}>1 Min Limit</option>
              <option value={120}>2 Min Limit</option>
              <option value={180}>3 Min Limit</option>
              <option value={300}>5 Min Limit</option>
            </select>
            <span className="material-symbols-outlined select-arrow" style={{ right: 6, fontSize: 14, top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }}>expand_more</span>
          </div>

          {/* Font size controls */}
          <div className="font-size-group">
            {['small', 'medium', 'large'].map((sz, i) => (
              <button
                key={sz}
                id={`font-${sz}`}
                className={`font-size-btn ${chatFontSize === sz ? 'active' : ''}`}
                style={{ fontSize: [10, 13, 16][i] }}
                onClick={() => setChatFontSize(sz)}
                title={`Font: ${sz}`}
                aria-label={`Set font size to ${sz}`}
              >A</button>
            ))}
          </div>

          {/* Voice output */}
          <button
            id="voice-toggle"
            className={`icon-btn ${voiceEnabled ? 'active-amber' : ''}`}
            onClick={() => setVoiceEnabled(v => !v)}
            title="Toggle voice output"
            aria-label="Toggle voice output"
          >
            <span className="material-symbols-outlined icon-md">{voiceEnabled ? 'volume_up' : 'volume_off'}</span>
          </button>

          {/* Finish */}
          {canFinish && (
            <motion.button
              id="finish-interview-btn"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              onClick={handleFinish}
              className="btn-primary"
              style={{ padding: '7px 14px', fontSize: 12, gap: 6 }}
            >
              <span className="material-symbols-outlined icon-sm icon-filled">flag</span>
              Finish
            </motion.button>
          )}
        </div>
      </div>

      {/* Progress bar */}
      <div className="progress-bar" style={{ borderRadius: 0 }}>
        <div
          className="progress-fill"
          style={{
            width: `${(currentQuestionIndex / totalQuestions) * 100}%`,
            background: 'linear-gradient(90deg, var(--amber-600), var(--amber-400))',
          }}
        />
      </div>

      {/* Body */}
      <div className="interview-body">
        {/* Feedback panel */}
        <div className="feedback-panel">
          <div className="feedback-panel__header">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <span className="material-symbols-outlined icon-sm" style={{ color: 'var(--primary-container)' }}>lightbulb</span>
                <span className="text-micro" style={{ color: 'var(--primary-container)' }}>Live Feedback</span>
              </div>
              {overallScore !== null && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                  <span className="material-symbols-outlined" style={{ fontSize: 11, color: 'var(--primary-container)', fontVariationSettings: "'FILL' 1" }}>star</span>
                  <span style={{
                    fontWeight: 900, fontSize: 20, lineHeight: 1,
                    color: overallScore >= 70 ? 'var(--success)' : overallScore >= 50 ? 'var(--primary-container)' : 'var(--error)',
                  }}>{overallScore}</span>
                </div>
              )}
            </div>
            <span className="text-micro" style={{ color: 'var(--on-surface-variant)' }}>
              {liveFeedback.length > 0 ? `${liveFeedback.length} of ${answerCount} analyzed` : 'Answer to see feedback'}
            </span>
            {analyzing && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 6 }}>
                <span className="typing-dot" /><span className="typing-dot" /><span className="typing-dot" />
                <span className="micro-label" style={{ marginLeft: 4 }}>Analyzing…</span>
              </div>
            )}
          </div>
          <div className="feedback-panel__body">
            {liveFeedback.length === 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: 120, gap: 10 }}>
                <span className="material-symbols-outlined" style={{ fontSize: 22, color: 'var(--on-surface-variant)' }}>emoji_events</span>
                <span className="text-micro" style={{ color: 'var(--on-surface-variant)', textAlign: 'center' }}>Answer questions to see live feedback</span>
              </div>
            ) : (
              [...liveFeedback].reverse().map((item, i) => (
                <FeedbackCard key={item.questionNumber} item={item} index={i} />
              ))
            )}
          </div>
        </div>

        {/* Chat panel */}
        <div className="chat-panel">
          {/* Error */}
          <AnimatePresence>
            {error && (
              <motion.div
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                style={{
                  padding: '10px 16px', fontSize: 12,
                  background: 'var(--error-bg)', color: 'var(--error)',
                  borderBottom: '1px solid rgba(239,68,68,0.2)',
                  display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                }}
              >
                <span>⚠️ {error}</span>
                <button onClick={() => setError('')} style={{ background: 'none', border: 'none', color: 'var(--error)', cursor: 'pointer', fontSize: 16 }}>×</button>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Messages */}
          <div className="chat-messages">
            <AnimatePresence initial={false}>
              {chatMessages.map((msg, i) => (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.22 }}
                  style={{ display: 'flex', justifyContent: msg.role === 'user' ? 'flex-end' : 'flex-start' }}
                >
                  <div
                    className={msg.role === 'user' ? 'chat-bubble-user' : 'chat-bubble-interviewer'}
                    style={{ maxWidth: '80%', padding: '12px 16px' }}
                  >
            <span className="text-micro" style={{ color: msg.role === 'user' ? 'var(--primary-container)' : 'var(--on-surface-variant)', marginBottom: 6, display: 'block', textAlign: msg.role === 'user' ? 'right' : 'left' }}>
              {msg.role === 'user' ? 'YOU' : 'INTERVIEWER'}
            </span>
                    <p className={fontClass} style={{ whiteSpace: 'pre-wrap', color: 'var(--text-primary)' }}>
                      {msg.content}
                    </p>
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>

            {/* Streaming */}
            {streamingMessage && (
              <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} style={{ display: 'flex' }}>
                <div className="chat-bubble-interviewer" style={{ maxWidth: '80%', padding: '12px 16px' }}>
                  <span className="text-micro" style={{ marginBottom: 6, display: 'block' }}>INTERVIEWER</span>
                  <p className={fontClass} style={{ whiteSpace: 'pre-wrap', color: 'var(--text-primary)' }}>
                    {streamingMessage}
                    <span style={{ display: 'inline-block', width: 2, height: '1em', background: 'var(--amber-500)', marginLeft: 2, verticalAlign: 'text-bottom', animation: 'typing-dot 0.8s ease-in-out infinite' }} />
                  </p>
                </div>
              </motion.div>
            )}

            {/* Typing dots */}
            {isTyping && !streamingMessage && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} style={{ display: 'flex' }}>
                <div className="chat-bubble-interviewer">
                  <TypingIndicator />
                </div>
              </motion.div>
            )}
            <div ref={chatEndRef} />
          </div>

          {/* Input area */}
          <div className="chat-input-area">
            <textarea
              id="chat-input"
              className="chat-textarea"
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Type your answer… (Enter to send · Shift+Enter for new line)"
              rows={2}
              disabled={isTyping}
              aria-label="Your answer"
            />
            <div className="chat-action-btns">
            {isRecording && (
              <div className="voice-wave" style={{ marginRight: 4 }}>
                <div className="voice-wave__bar" />
                <div className="voice-wave__bar" />
                <div className="voice-wave__bar" />
                <div className="voice-wave__bar" />
                <div className="voice-wave__bar" />
              </div>
            )}
            <button id="voice-input-btn" className={`icon-btn ${isRecording ? 'active-red' : ''}`} onClick={toggleVoiceInput} title={isRecording ? 'Stop' : 'Voice input'} aria-label="Toggle voice">
              <span className="material-symbols-outlined icon-md">{isRecording ? 'mic_off' : 'mic'}</span>
            </button>
            <motion.button id="send-message-btn" whileTap={{ scale: 0.92 }} onClick={() => handleSend()} disabled={!input.trim() || isTyping} className="btn-primary icon-btn" style={{ border:'none', width:40, opacity:(!input.trim()||isTyping)?0.45:1 }} aria-label="Send">
              <span className="material-symbols-outlined icon-sm icon-filled">send</span>
            </motion.button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
