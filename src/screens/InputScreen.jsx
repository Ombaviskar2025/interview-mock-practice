import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useApp } from '../contexts/AppContext';
import { generateQuestions, classifyError } from '../services/aiService';

const INTERVIEW_TYPES = [
  'Technical / System Design',
  'Behavioral',
  'HR Round',
  'Case Study',
  'General Culture Fit',
];

const PROVIDER_INFO = {
  gemini: {
    url:      'https://aistudio.google.com/app/apikey',
    urlLabel: 'aistudio.google.com/app/apikey',
    hint:     'Free tier available · Includes AI analysis',
    placeholder: 'AIza… or AQ.…',
  },
  openai: {
    url:      'https://platform.openai.com/api-keys',
    urlLabel: 'platform.openai.com/api-keys',
    hint:     'GPT-4o via direct browser fetch (CORS-enabled)',
    placeholder: 'sk-…',
  },
};

export default function InputScreen() {
  const { navigate, setInterviewData, setSessionId, setApiCredentials, clearSession, resumeText, setResumeText } = useApp();

  const [form, setForm] = useState({
    companyName:   '',
    jobRole:       '',
    jobDescription:'',
    resume:        resumeText,
    interviewType: 'Technical / System Design',
    provider:      'gemini',
    apiKey:        '',
  });
  const [showKey, setShowKey]       = useState(false);
  const [loading, setLoading]       = useState(false);
  const [loadingMsg, setLoadingMsg] = useState('');
  const [error, setError]           = useState('');
  const [keyMismatch, setKeyMismatch] = useState(false);

  const set = (field) => (e) => {
    setForm(prev => ({ ...prev, [field]: e.target.value }));
    if (error) setError('');
  };

  // Auto-detect provider from pasted API key prefix
  const handleKeyChange = (e) => {
    const val = e.target.value;
    setForm(prev => {
      let provider = prev.provider;
      let mismatch = false;
      if (val.startsWith('AIza') || val.startsWith('AQ.')) {
        provider = 'gemini';
      } else if (val.startsWith('sk-')) {
        provider = 'openai';
      }
      // Check for mismatch: gemini key with openai selected or vice versa
      if (val.length > 6) {
        mismatch = ((val.startsWith('AIza') || val.startsWith('AQ.')) && prev.provider === 'openai') ||
                   (val.startsWith('sk-')  && prev.provider === 'gemini');
      }
      setKeyMismatch(mismatch);
      return { ...prev, apiKey: val, provider };
    });
    if (error) setError('');
  };

  const setProvider = (p) => {
    setForm(prev => ({ ...prev, provider: p }));
    setKeyMismatch(false);
    if (error) setError('');
  };

  // Key format hint
  const getKeyFormatInfo = () => {
    const key = form.apiKey.trim();
    if (!key) return null;
    if (form.provider === 'gemini' && !key.startsWith('AIza') && !key.startsWith('AQ.')) {
      return { type: 'warn', msg: 'Gemini keys start with AIza… or AQ.… — switch to OpenAI if using an sk- key.' };
    }
    if (form.provider === 'openai' && !key.startsWith('sk-')) {
      return { type: 'warn', msg: 'OpenAI keys start with sk-… — switch to Gemini if using a Google key.' };
    }
    if (key.length < 20) {
      return { type: 'warn', msg: 'Key looks too short — make sure you copied the full key.' };
    }
    return { type: 'ok', msg: 'Key format looks correct ✓' };
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.companyName.trim()) return setError('Target company is required.');
    if (!form.jobRole.trim())     return setError('Job role is required.');
    if (!form.apiKey.trim())      return setError('API key is required.');

    setLoading(true);
    setError('');
    try {
      setLoadingMsg(form.resume.trim() ? 'Analyzing job description & resume…' : 'Analyzing job description…');
      const result = await generateQuestions({
        companyName:   form.companyName.trim(),
        jobRole:       form.jobRole.trim(),
        jobDescription:form.jobDescription.trim(),
        resume:        form.resume.trim(),
        interviewType: form.interviewType,
        apiKey:        form.apiKey.trim(),
        provider:      form.provider,
      });

      setLoadingMsg('Preparing your interview…');
      clearSession();
      setResumeText(form.resume.trim());

      const newSessionId = `interview_${Date.now()}`;
      setApiCredentials(form.apiKey.trim(), form.provider);
      setSessionId(newSessionId);
      setInterviewData({
        companyName:   form.companyName.trim(),
        jobRole:       form.jobRole.trim(),
        jobDescription:form.jobDescription.trim(),
        resume:        form.resume.trim(),
        interviewType: form.interviewType,
        provider:      form.provider,
        difficulty:    result.difficulty_level || 'Medium',
        questions:     result.questions || [],
        sessionId:     newSessionId,
        timestamp:     new Date().toISOString(),
      });
      navigate('interview');
    } catch (err) {
      setError(classifyError(err, form.provider));
    } finally {
      setLoading(false);
      setLoadingMsg('');
    }
  };

  const pInfo = PROVIDER_INFO[form.provider];

  return (
    <div className="form-card">
      {/* Glassmorphism wrapper */}
      <div className="glass-panel" style={{ padding: '36px 36px 40px' }}>

        {/* Header */}
        <div className="form-card__header">
          <motion.h2
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
            className="form-card__title"
          >
            Setup Interview
          </motion.h2>
          <p className="form-card__subtitle">
            Provide context for the AI to generate a highly tailored practice session.
          </p>
        </div>

        {/* Form */}
        <motion.form
          onSubmit={handleSubmit}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.08 }}
          className="form-body"
          noValidate
        >
          {/* Company + Role */}
          <div className="form-row-2">
            <div className="form-field">
              <label className="form-label" htmlFor="company-name">
                <span className="material-symbols-outlined icon-sm">business</span>
                Target Company
              </label>
              <input
                id="company-name"
                type="text"
                className="form-input"
                placeholder="e.g. Google, Stripe, Acme Corp"
                value={form.companyName}
                onChange={set('companyName')}
                disabled={loading}
                required
              />
            </div>
            <div className="form-field">
              <label className="form-label" htmlFor="job-role">
                <span className="material-symbols-outlined icon-sm">badge</span>
                Job Role
              </label>
              <input
                id="job-role"
                type="text"
                className="form-input"
                placeholder="e.g. Senior Product Manager"
                value={form.jobRole}
                onChange={set('jobRole')}
                disabled={loading}
                required
              />
            </div>
          </div>

          {/* Job Description */}
          <div className="form-field">
            <label className="form-label" htmlFor="job-description">
              <span className="material-symbols-outlined icon-sm">description</span>
              Job Description / Focus Area
            </label>
            <textarea
              id="job-description"
              className="form-input"
              placeholder="Paste key responsibilities or focus areas here… (optional — AI will infer difficulty)"
              rows={4}
              value={form.jobDescription}
              onChange={set('jobDescription')}
              disabled={loading}
            />
          </div>

          {/* Resume/LinkedIn Profile */}
          <div className="form-field">
            <label className="form-label" htmlFor="resume-content">
              <span className="material-symbols-outlined icon-sm">person</span>
              Your Resume / LinkedIn Profile (Optional)
            </label>
            <textarea
              id="resume-content"
              className="form-input"
              placeholder="Paste your resume or LinkedIn profile content here to customize questions specifically to your background and achievements…"
              rows={4}
              value={form.resume}
              onChange={set('resume')}
              disabled={loading}
            />
          </div>

          <hr className="form-divider" />

          {/* Interview Type + AI Engine */}
          <div className="form-row-2">
            <div className="form-field">
              <label className="form-label" htmlFor="interview-type">
                <span className="material-symbols-outlined icon-sm">psychology</span>
                Interview Type
              </label>
              <div className="select-wrap">
                <select
                  id="interview-type"
                  className="form-input"
                  value={form.interviewType}
                  onChange={set('interviewType')}
                  disabled={loading}
                >
                  {INTERVIEW_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                </select>
                <span className="material-symbols-outlined select-arrow">expand_more</span>
              </div>
            </div>

            <div className="form-field">
              <label className="form-label">
                <span className="material-symbols-outlined icon-sm">memory</span>
                AI Engine
              </label>
              <div className="engine-toggle">
                <button
                  id="provider-gemini"
                  type="button"
                  className={`engine-btn ${form.provider === 'gemini' ? 'active' : ''}`}
                  onClick={() => setProvider('gemini')}
                  disabled={loading}
                >
                  Gemini
                </button>
                <button
                  id="provider-openai"
                  type="button"
                  className={`engine-btn ${form.provider === 'openai' ? 'active' : ''}`}
                  onClick={() => setProvider('openai')}
                  disabled={loading}
                >
                  OpenAI
                </button>
              </div>
            </div>
          </div>

          {/* Provider hint */}
          <AnimatePresence mode="wait">
            <motion.div
              key={form.provider}
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 4 }}
              transition={{ duration: 0.18 }}
              className="provider-hint"
            >
              <span className="material-symbols-outlined icon-sm" style={{ color: 'var(--primary-container)', flexShrink: 0, marginTop: 1 }}>info</span>
              <span>
                {pInfo.hint} ·{' '}
                <a href={pInfo.url} target="_blank" rel="noopener noreferrer">
                  {pInfo.urlLabel}
                </a>
              </span>
            </motion.div>
          </AnimatePresence>

          {/* API Key */}
          <div className="form-field">
            <label className="form-label" htmlFor="api-key">
              <span className="material-symbols-outlined icon-sm">key</span>
              API Key (Session Storage Only)
            </label>
            <div className="key-wrap">
              <input
                id="api-key"
                type={showKey ? 'text' : 'password'}
                className="form-input"
                placeholder={pInfo.placeholder}
                value={form.apiKey}
                onChange={handleKeyChange}
                disabled={loading}
                autoComplete="off"
                required
              />
              <button
                type="button"
                className="key-toggle"
                onClick={() => setShowKey(v => !v)}
                aria-label={showKey ? 'Hide key' : 'Show key'}
              >
                <span className="material-symbols-outlined icon-md">
                  {showKey ? 'visibility_off' : 'visibility'}
                </span>
              </button>
            </div>
            <p className="key-hint">
              <span className="material-symbols-outlined" style={{ fontSize: 13 }}>lock</span>
              Stored in sessionStorage only — never sent to any server
            </p>

            {/* Key format validation */}
            {(() => {
              const info = getKeyFormatInfo();
              if (!info) return null;
              return (
                <motion.p
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="key-hint"
                  style={{
                    color: info.type === 'ok' ? 'var(--success)' : 'var(--primary-container)',
                    opacity: 1,
                    marginTop: 2,
                  }}
                >
                  <span className="material-symbols-outlined" style={{ fontSize: 13 }}>
                    {info.type === 'ok' ? 'check_circle' : 'info'}
                  </span>
                  {info.msg}
                  {info.type === 'warn' && (form.apiKey.startsWith('AIza') || form.apiKey.startsWith('AQ.')) && form.provider === 'openai' && (
                    <button
                      type="button"
                      onClick={() => setProvider('gemini')}
                      style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--primary-container)', fontWeight: 700, textDecoration: 'underline', padding: '0 4px', fontSize: 12 }}
                    >
                      Switch to Gemini
                    </button>
                  )}
                  {info.type === 'warn' && form.apiKey.startsWith('sk-') && form.provider === 'gemini' && (
                    <button
                      type="button"
                      onClick={() => setProvider('openai')}
                      style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--primary-container)', fontWeight: 700, textDecoration: 'underline', padding: '0 4px', fontSize: 12 }}
                    >
                      Switch to OpenAI
                    </button>
                  )}
                </motion.p>
              );
            })()}

          </div>

          {/* Error */}
          <AnimatePresence>
            {error && (
              <motion.div
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="error-banner"
              >
                <span className="material-symbols-outlined icon-sm" style={{ flexShrink: 0, marginTop: 2 }}>warning</span>
                {error}
              </motion.div>
            )}
          </AnimatePresence>

          <hr className="form-divider" />

          {/* Submit */}
          <motion.button
            id="run-interview-btn"
            type="submit"
            disabled={loading}
            whileHover={!loading ? { scale: 1.01 } : {}}
            whileTap={!loading ? { scale: 0.99 } : {}}
            className="btn-primary"
          >
            {loading ? (
              <>
                <motion.span
                  animate={{ rotate: 360 }}
                  transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
                  className="material-symbols-outlined icon-filled"
                >
                  autorenew
                </motion.span>
                {loadingMsg || 'Generating interview…'}
              </>
            ) : (
              <>
                <span className="material-symbols-outlined icon-filled icon-lg">play_arrow</span>
                Initialize Co-pilot
              </>
            )}
          </motion.button>
        </motion.form>
      </div>
    </div>
  );
}
