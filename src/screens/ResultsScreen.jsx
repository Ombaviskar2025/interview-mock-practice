import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { useApp } from '../contexts/AppContext';

function scoreColor(s) {
  return s >= 70 ? 'var(--success)' : s >= 50 ? 'var(--primary-container)' : 'var(--error)';
}
function scoreLabel(s) {
  return s >= 70 ? 'Strong Performance' : s >= 50 ? 'Good Effort' : 'Needs Improvement';
}

function ScoreRing({ score }) {
  const color = scoreColor(score);
  const C = 2 * Math.PI * 44;
  const offset = C - (score / 100) * C;
  return (
    <div className="score-ring-wrap">
      <svg width="120" height="120" viewBox="0 0 120 120" style={{ transform: 'rotate(-90deg)' }}>
        <circle cx="60" cy="60" r="44" fill="none" stroke="var(--bg-muted)" strokeWidth="8" />
        <motion.circle
          cx="60" cy="60" r="44" fill="none"
          stroke={color} strokeWidth="8" strokeLinecap="round"
          strokeDasharray={C}
          initial={{ strokeDashoffset: C }}
          animate={{ strokeDashoffset: offset }}
          transition={{ duration: 1.2, ease: 'easeOut', delay: 0.3 }}
        />
      </svg>
      <div className="score-ring-inner">
        <span style={{ fontWeight: 900, fontSize: 28, lineHeight: 1, color }}>{score}</span>
        <span className="micro-label">/100</span>
      </div>
    </div>
  );
}

function Badge({ children, color = 'var(--on-surface-variant)', bg = 'var(--surface-container-low)', border = 'var(--outline-variant)' }) {
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center', gap: 4,
      padding: '3px 10px', borderRadius: 99,
      fontSize: 11, fontWeight: 700,
      color, background: bg, border: `1px solid ${border}`,
      whiteSpace: 'nowrap',
    }}>{children}</span>
  );
}

function QuestionCard({ question, item, index }) {
  const [open, setOpen] = useState(false);
  const score = item?.score || 0;
  const color = score >= 8 ? 'var(--success)' : score >= 5 ? 'var(--primary-container)' : 'var(--error)';
  const bg    = score >= 8 ? 'var(--success-bg)' : score >= 5 ? 'var(--surface-container)' : 'var(--error-bg)';

  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.06 }}
      className="q-card"
    >
      <div className="q-card__header">
        <div style={{ flex: 1 }}>
          <span className="micro-label" style={{ marginBottom: 6 }}>Question {index + 1}</span>
          <p style={{ fontSize: 14, fontWeight: 600, color: 'var(--on-surface)', lineHeight: 1.5 }}>
            {question || item?.question || 'Question not recorded'}
          </p>
        </div>
        {item && (
          <div style={{
            display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 4, flexShrink: 0,
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
              <span className="material-symbols-outlined" style={{ fontSize: 14, color, fontVariationSettings: "'FILL' 1" }}>star</span>
              <span style={{ fontWeight: 900, fontSize: 18, color }}>{score}</span>
              <span style={{ fontSize: 11, color: 'var(--on-surface-variant)' }}>/10</span>
            </div>
            {item.scores && (
              <div style={{ display: 'flex', gap: 3, flexDirection: 'column', alignItems: 'flex-end' }}>
                <span className="text-micro" style={{ fontSize: 8, opacity: 0.8, color: 'var(--on-surface-variant)' }}>Comm: {item.scores.communication}/10</span>
                <span className="text-micro" style={{ fontSize: 8, opacity: 0.8, color: 'var(--on-surface-variant)' }}>Tech: {item.scores.technical_accuracy}/10</span>
                <span className="text-micro" style={{ fontSize: 8, opacity: 0.8, color: 'var(--on-surface-variant)' }}>Clarity: {item.scores.clarity}/10</span>
              </div>
            )}
          </div>
        )}
      </div>

      {item && (
        <>
          {/* Score bar */}
          <div className="progress-bar">
            <motion.div
              className="progress-fill"
              initial={{ width: 0 }}
              animate={{ width: `${score * 10}%` }}
              transition={{ duration: 0.75, delay: index * 0.06 + 0.25, ease: 'easeOut' }}
              style={{ background: `linear-gradient(90deg, ${color}80, ${color})` }}
            />
          </div>

          {/* Collapsible Answer */}
          {item.answer && (
            <div className="collapsible-answer">
              <div
                className="collapsible-answer__header"
                onClick={() => setOpen(!open)}
              >
                <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--on-surface-variant)', display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span className="material-symbols-outlined" style={{ fontSize: 14 }}>chat_bubble</span>
                  Your Answer
                </span>
                <span className="material-symbols-outlined" style={{ fontSize: 16, transform: open ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s' }}>
                  expand_more
                </span>
              </div>
              {open && (
                <div className="collapsible-answer__content">
                  {item.answer}
                </div>
              )}
            </div>
          )}

          {/* Feedback cells */}
          <div className="q-card__feedback-grid">
            {item.what_was_good && (
              <div className="feedback-cell" style={{ background: 'var(--success-bg)', border: '1px solid rgba(16,185,129,0.18)' }}>
                <span className="material-symbols-outlined" style={{ fontSize: 16, color: 'var(--success)', flexShrink: 0, marginTop: 2 }}>check_circle</span>
                <div>
                  <span className="micro-label" style={{ color: 'var(--success)', marginBottom: 4 }}>What was good</span>
                  <p style={{ color: 'var(--on-surface-variant)' }}>{item.what_was_good}</p>
                </div>
              </div>
            )}
            {item.missing_elements && item.missing_elements !== 'N/A' && (
              <div className="feedback-cell" style={{ background: 'var(--error-bg)', border: '1px solid rgba(239,68,68,0.18)' }}>
                <span className="material-symbols-outlined" style={{ fontSize: 16, color: 'var(--error)', flexShrink: 0, marginTop: 2 }}>cancel</span>
                <div>
                  <span className="micro-label" style={{ color: 'var(--error)', marginBottom: 4 }}>What was missing</span>
                  <p style={{ color: 'var(--on-surface-variant)' }}>{item.missing_elements}</p>
                </div>
              </div>
            )}
            {item.how_to_improve && (
              <div className="feedback-cell" style={{ background: 'var(--surface-container)', border: '1px solid rgba(245,158,11,0.18)' }}>
                <span className="material-symbols-outlined" style={{ fontSize: 16, color: 'var(--primary-container)', flexShrink: 0, marginTop: 2 }}>lightbulb</span>
                <div>
                  <span className="micro-label" style={{ color: 'var(--primary-container)', marginBottom: 4 }}>How to improve</span>
                  <p style={{ color: 'var(--on-surface-variant)' }}>{item.how_to_improve}</p>
                </div>
              </div>
            )}
          </div>
        </>
      )}
    </motion.div>
  );
}

export default function ResultsScreen() {
  const { navigate, clearSession, interviewData, liveFeedback, viewingSessionId, sessionId } = useApp();

  const sessionData = useMemo(() => {
    const targetId = viewingSessionId || sessionId;
    if (targetId) {
      try {
        const all = JSON.parse(localStorage.getItem('interviews') || '[]');
        const found = all.find(i => i.session_id === targetId);
        if (found) return found;
      } catch {}
    }
    if (interviewData) return {
      session_id: sessionId,
      company_name: interviewData.companyName,
      job_role: interviewData.jobRole,
      interview_type: interviewData.interviewType,
      difficulty_level: interviewData.difficulty,
      timestamp: interviewData.timestamp,
      feedback: liveFeedback,
      questions: interviewData.questions,
    };
    return null;
  }, [viewingSessionId, sessionId, interviewData, liveFeedback]);

  const feedback  = sessionData?.feedback || [];
  const questions = sessionData?.questions || [];

  const averages = useMemo(() => {
    if (!feedback.length) return null;
    let commSum = 0, techSum = 0, claritySum = 0;
    let count = 0;
    feedback.forEach(f => {
      if (f.scores) {
        commSum += f.scores.communication || 0;
        techSum += f.scores.technical_accuracy || 0;
        claritySum += f.scores.clarity || 0;
        count++;
      } else if (f.score) {
        commSum += f.score;
        techSum += f.score;
        claritySum += f.score;
        count++;
      }
    });
    if (count === 0) return null;
    return {
      comm: Math.round((commSum / count) * 10),
      tech: Math.round((techSum / count) * 10),
      clarity: Math.round((claritySum / count) * 10),
    };
  }, [feedback]);

  const fmtDate = (ts) => ts ? new Date(ts).toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—';

  const handleNew = () => { clearSession(); navigate('input'); };

  const diffColor = sessionData?.difficulty_level === 'Hard' ? 'var(--error)'
    : sessionData?.difficulty_level === 'Easy' ? 'var(--success)' : 'var(--primary-container)';
  const diffBg = sessionData?.difficulty_level === 'Hard' ? 'var(--error-bg)'
    : sessionData?.difficulty_level === 'Easy' ? 'var(--success-bg)' : 'var(--surface-container)';

  if (!sessionData) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: 16, background: 'var(--surface-container-low)' }}>
        <span className="material-symbols-outlined" style={{ fontSize: 36, color: 'var(--on-surface-variant)' }}>emoji_events</span>
        <p style={{ color: 'var(--on-surface-variant)' }}>No results found.</p>
        <button onClick={handleNew} className="btn-primary" style={{ padding: '10px 20px', fontSize: 14 }}>Start New Interview</button>
      </div>
    );
  }

  return (
    <div className="page-container">
      <div className="blob blob-amber" style={{ top: -120, right: -80, opacity: 0.35, position: 'fixed', pointerEvents: 'none' }} />
      <div className="blob blob-blue"  style={{ bottom: -100, left: -80, opacity: 0.25, position: 'fixed', pointerEvents: 'none' }} />

      {/* Header */}
      <div className="page-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <button onClick={handleNew} className="btn-secondary" style={{ padding: '7px 14px', fontSize: 13, gap: 6 }} id="back-to-input-btn">
            <span className="material-symbols-outlined" style={{ fontSize: 16 }}>arrow_back</span>Back
          </button>
          <div>
            <p style={{ fontSize: 14, fontWeight: 700, color: 'var(--on-surface)' }}>Interview Summary</p>
            <span className="micro-label">{sessionData.company_name} · {sessionData.job_role}</span>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <button onClick={() => window.print()} className="btn-secondary" style={{ padding: '7px 14px', fontSize: 12, gap: 6 }} id="print-report-btn">
            <span className="material-symbols-outlined" style={{ fontSize: 16 }}>print</span>Export PDF
          </button>
          <button onClick={() => navigate('history')} className="btn-secondary" style={{ padding: '7px 14px', fontSize: 12, gap: 6 }} id="view-history-btn">
            <span className="material-symbols-outlined" style={{ fontSize: 16 }}>history</span>History
          </button>
          <button onClick={handleNew} className="btn-primary" style={{ padding: '7px 14px', fontSize: 12, gap: 6 }} id="new-interview-btn">
            <span className="material-symbols-outlined" style={{ fontSize: 16 }}>add</span>New Interview
          </button>
        </div>
      </div>

      <div className="page-content">
        {/* Score card */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          style={{
            background: 'var(--surface-container)',
            border: `1px solid ${scoreColor(overall)}40`,
            borderRadius: 'var(--radius-xl)',
            padding: '28px 28px',
            display: 'flex',
            flexDirection: 'row',
            alignItems: 'center',
            gap: 28,
            flexWrap: 'wrap',
          }}
        >
          <ScoreRing score={overall} />
          <div style={{ flex: 1, minWidth: 200 }}>
            <span className="micro-label" style={{ marginBottom: 8 }}>Overall Performance</span>
            <h2 style={{ fontSize: 22, fontWeight: 900, color: scoreColor(overall), marginBottom: 6 }}>
              {scoreLabel(overall)}
            </h2>
            <p style={{ fontSize: 13, color: 'var(--on-surface-variant)', marginBottom: 14 }}>
              Based on {feedback.length} analyzed answer{feedback.length !== 1 ? 's' : ''}
            </p>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 16 }}>
              <Badge color="var(--on-surface-variant)">
                <span className="material-symbols-outlined" style={{ fontSize: 12 }}>business</span>{sessionData.interview_type}
              </Badge>
              {sessionData.difficulty_level && (
                <Badge color={diffColor} bg={diffBg} border={diffColor + '44'}>
                  <span className="material-symbols-outlined" style={{ fontSize: 12 }}>analytics</span>{sessionData.difficulty_level}
                </Badge>
              )}
              <Badge color="var(--on-surface-variant)">
                <span className="material-symbols-outlined" style={{ fontSize: 12 }}>calendar_today</span>{fmtDate(sessionData.timestamp)}
              </Badge>
            </div>

            {/* Subscores Progress Bars */}
            {averages && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxWidth: 320 }}>
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, fontWeight: 700, color: 'var(--on-surface-variant)', marginBottom: 2 }}>
                    <span>COMMUNICATION</span>
                    <span>{averages.comm}%</span>
                  </div>
                  <div className="progress-bar" style={{ height: 4, borderRadius: 2 }}>
                    <div className="progress-fill" style={{ width: `${averages.comm}%`, background: 'var(--secondary)' }} />
                  </div>
                </div>
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, fontWeight: 700, color: 'var(--on-surface-variant)', marginBottom: 2 }}>
                    <span>TECHNICAL ACCURACY</span>
                    <span>{averages.tech}%</span>
                  </div>
                  <div className="progress-bar" style={{ height: 4, borderRadius: 2 }}>
                    <div className="progress-fill" style={{ width: `${averages.tech}%`, background: 'var(--tertiary)' }} />
                  </div>
                </div>
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, fontWeight: 700, color: 'var(--on-surface-variant)', marginBottom: 2 }}>
                    <span>CLARITY & STRUCTURE</span>
                    <span>{averages.clarity}%</span>
                  </div>
                  <div className="progress-bar" style={{ height: 4, borderRadius: 2 }}>
                    <div className="progress-fill" style={{ width: `${averages.clarity}%`, background: 'var(--primary-container)' }} />
                  </div>
                </div>
              </div>
            )}
          </div>
        </motion.div>

        {/* Per-question breakdown */}
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
            <span className="material-symbols-outlined" style={{ fontSize: 16, color: 'var(--primary-container)' }}>analytics</span>
            <span className="micro-label-amber">Question-by-Question Breakdown</span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {questions.length > 0
              ? questions.map((q, i) => (
                <QuestionCard key={i} index={i} question={q} item={feedback.find(f => f.questionNumber === i + 1)} />
              ))
              : feedback.map((item, i) => (
                <QuestionCard key={i} index={i} question={item.question} item={item} />
              ))
            }
          </div>
        </div>

        {/* Actions */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.35 }}
          style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}
        >
          <button id="results-new-interview-btn" onClick={handleNew} className="btn-primary" style={{ flex: 1, minWidth: 140, padding: '13px 20px', fontSize: 13, gap: 8 }}>
            <span className="material-symbols-outlined" style={{ fontSize: 16 }}>add</span>NEW INTERVIEW
          </button>
          <button id="results-view-history-btn" onClick={() => navigate('history')} className="btn-secondary" style={{ flex: 1, minWidth: 140, padding: '13px 20px', fontSize: 13, gap: 8 }}>
            <span className="material-symbols-outlined" style={{ fontSize: 16 }}>history</span>VIEW HISTORY
          </button>
        </motion.div>
      </div>
    </div>
  );
}
