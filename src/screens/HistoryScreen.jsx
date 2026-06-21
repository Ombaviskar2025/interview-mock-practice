import React, { useMemo } from 'react';
import { motion } from 'framer-motion';
import { useApp } from '../contexts/AppContext';

function scoreColor(s) {
  return s === null ? 'var(--on-surface-variant)' : s >= 70 ? 'var(--success)' : s >= 50 ? 'var(--primary-container)' : 'var(--error)';
}

function DiffBadge({ difficulty }) {
  const map = {
    Hard:   { color: 'var(--error)',   bg: 'var(--error-bg)',   border: 'rgba(239,68,68,0.25)' },
    Medium: { color: 'var(--primary-container)', bg: 'var(--surface-container)', border: 'rgba(245,158,11,0.25)' },
    Easy:   { color: 'var(--success)', bg: 'var(--success-bg)', border: 'rgba(16,185,129,0.25)' },
  };
  const s = map[difficulty] || map.Medium;
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center',
      padding: '3px 9px', borderRadius: 99,
      fontSize: 11, fontWeight: 700,
      color: s.color, background: s.bg, border: `1px solid ${s.border}`,
    }}>
      {difficulty}
    </span>
  );
}

function TypeBadge({ type }) {
  const short = { 'HR Round': 'HR', 'Technical Round': 'Tech', 'System Design': 'SysD', 'Behavioural Round': 'Behav' };
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center',
      padding: '3px 9px', borderRadius: 99,
      fontSize: 11, fontWeight: 600,
      color: 'var(--on-surface-variant)', background: 'var(--surface-container-low)', border: '1px solid var(--outline-variant)',
    }}>
      {short[type] || type}
    </span>
  );
}

function HistoryCard({ interview, index, onView }) {
  const feedback = interview.feedback || [];
  const overallScore = useMemo(() => {
    if (!feedback.length) return null;
    return Math.round(feedback.reduce((s, f) => s + (f.score || 0), 0) / feedback.length * 10);
  }, [feedback]);

  const color = scoreColor(overallScore);
  const fmtDate = (ts) => ts ? new Date(ts).toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '';

  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.05 }}
      className="history-card"
      onClick={onView}
      role="button"
      tabIndex={0}
      onKeyDown={e => e.key === 'Enter' && onView()}
    >
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 6 }}>
            <TypeBadge type={interview.interview_type} />
            {interview.difficulty_level && <DiffBadge difficulty={interview.difficulty_level} />}
          </div>
          <p style={{ fontSize: 14, fontWeight: 700, color: 'var(--on-surface)', marginBottom: 4, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {interview.job_role}
          </p>
          <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
            <span className="material-symbols-outlined" style={{ fontSize: 12, color: 'var(--on-surface-variant)' }}>business</span>
            <span style={{ fontSize: 12, color: 'var(--on-surface-variant)' }}>{interview.company_name}</span>
          </div>
        </div>
        {overallScore !== null ? (
          <div style={{ textAlign: 'right', flexShrink: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 4, justifyContent: 'flex-end' }}>
              <span className="material-symbols-outlined" style={{ fontSize: 14, color, fontVariationSettings: "'FILL' 1" }}>star</span>
              <span style={{ fontWeight: 900, fontSize: 20, lineHeight: 1, color }}>{overallScore}</span>
              <span style={{ fontSize: 11, color: 'var(--on-surface-variant)', lineHeight: 1 }}>/100</span>
            </div>
            <span className="micro-label" style={{ marginTop: 3 }}>score</span>
          </div>
        ) : (
          <span className="micro-label">No score</span>
        )}
      </div>

      {overallScore !== null && (
        <div className="progress-bar">
          <div
            className="progress-fill"
            style={{ width: `${overallScore}%`, background: `linear-gradient(90deg, ${color}60, ${color})`, transition: 'none' }}
          />
        </div>
      )}

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 5, color: 'var(--on-surface-variant)' }}>
          <span className="material-symbols-outlined" style={{ fontSize: 12 }}>calendar_today</span>
          <span style={{ fontSize: 11 }}>{fmtDate(interview.timestamp)}</span>
        </div>
        <button
          id={`view-results-${interview.session_id}`}
          onClick={e => { e.stopPropagation(); onView(); }}
          style={{
            background: 'none', border: 'none', cursor: 'pointer',
            fontSize: 12, fontWeight: 700, color: 'var(--primary-container)',
            display: 'flex', alignItems: 'center', gap: 4,
          }}
        >
          View Results <span className="material-symbols-outlined" style={{ fontSize: 14 }}>arrow_forward</span>
        </button>
      </div>
    </motion.div>
  );
}

export default function HistoryScreen() {
  const { navigate, setViewingSessionId, clearSession } = useApp();

  const interviews = useMemo(() => {
    try {
      const raw = localStorage.getItem('interviews');
      if (!raw) return [];
      return JSON.parse(raw).sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
    } catch { return []; }
  }, []);

  const handleView = (iv) => { setViewingSessionId(iv.session_id); navigate('results'); };
  const handleNew  = () => { clearSession(); navigate('input'); };

  const stats = useMemo(() => {
    const withScores = interviews.filter(i => i.feedback?.length > 0);
    const avg = withScores.length === 0 ? null
      : Math.round(withScores.reduce((s, i) => s + i.feedback.reduce((a, f) => a + (f.score || 0), 0) / i.feedback.length * 10, 0) / withScores.length);
    const scores = withScores.map(i => Math.round(i.feedback.reduce((a, f) => a + (f.score || 0), 0) / i.feedback.length * 10));
    return { total: interviews.length, avg: avg ?? '—', best: scores.length ? Math.max(...scores) : '—' };
  }, [interviews]);

  const chronologicalInterviews = useMemo(() => {
    return [...interviews].reverse();
  }, [interviews]);

  const chartData = useMemo(() => {
    return chronologicalInterviews.map((iv, idx) => {
      const feedback = iv.feedback || [];
      if (!feedback.length) return null;
      const score = Math.round(feedback.reduce((s, f) => s + (f.score || 0), 0) / feedback.length * 10);
      return {
        index: idx,
        score,
        date: iv.timestamp ? new Date(iv.timestamp).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : '',
      };
    }).filter(pt => pt !== null);
  }, [chronologicalInterviews]);

  const scoreTrend = useMemo(() => {
    const scored = interviews.filter(i => i.feedback?.length > 0).map(i => {
      return Math.round(i.feedback.reduce((a, f) => a + (f.score || 0), 0) / i.feedback.length * 10);
    }).reverse();

    if (scored.length < 2) return null;
    const mid = Math.floor(scored.length / 2);
    const firstHalf = scored.slice(0, mid);
    const secondHalf = scored.slice(mid);
    
    const avg1 = firstHalf.reduce((a, b) => a + b, 0) / firstHalf.length;
    const avg2 = secondHalf.reduce((a, b) => a + b, 0) / secondHalf.length;
    
    const diff = Math.round(avg2 - avg1);
    return {
      val: diff,
      label: diff >= 0 ? `+${diff}% improvement` : `${diff}% change`,
      isImprovement: diff >= 0
    };
  }, [interviews]);

  return (
    <div className="page-container">
      <div className="blob blob-amber" style={{ top: -80, left: -80, opacity: 0.35, position: 'fixed', pointerEvents: 'none' }} />
      <div className="blob blob-purple" style={{ bottom: -80, right: -80, opacity: 0.28, position: 'fixed', pointerEvents: 'none' }} />

      {/* Header */}
      <div className="page-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <button id="history-back-btn" onClick={() => navigate('input')} className="btn-secondary" style={{ padding: '7px 14px', fontSize: 13, gap: 6 }}>
            <span className="material-symbols-outlined" style={{ fontSize: 16 }}>arrow_back</span>Back
          </button>
          <div>
            <p style={{ fontSize: 14, fontWeight: 700, color: 'var(--on-surface)' }}>Interview History</p>
            <span className="micro-label">{interviews.length} session{interviews.length !== 1 ? 's' : ''}</span>
          </div>
        </div>
        <button id="history-new-interview-btn" onClick={handleNew} className="btn-primary" style={{ padding: '7px 14px', fontSize: 12, gap: 6 }}>
          <span className="material-symbols-outlined" style={{ fontSize: 16 }}>add</span>New Interview
        </button>
      </div>

      <div className="page-content">
        {interviews.length === 0 ? (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', paddingTop: 80, paddingBottom: 80, gap: 18, textAlign: 'center' }}
          >
            <div style={{ width: 64, height: 64, borderRadius: 18, background: 'var(--surface-container-low)', border: '1px solid var(--outline-variant)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <span className="material-symbols-outlined" style={{ fontSize: 30, color: 'var(--on-surface-variant)' }}>psychology</span>
            </div>
            <div>
              <h2 style={{ fontSize: 18, fontWeight: 800, color: 'var(--on-surface)', marginBottom: 8 }}>No interviews yet</h2>
              <p style={{ fontSize: 14, color: 'var(--on-surface-variant)', lineHeight: 1.6 }}>
                Start your first AI mock interview to see your history here.
              </p>
            </div>
            <button id="empty-state-start-btn" onClick={handleNew} className="btn-primary" style={{ padding: '12px 24px', fontSize: 14, gap: 8, marginTop: 4 }}>
              <span className="material-symbols-outlined" style={{ fontSize: 16 }}>add</span>Start First Interview
            </button>
          </motion.div>
        ) : (
          <>
            {/* Summary stats */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12 }}
            >
              {[
                { label: 'Total Sessions', value: stats.total, iconName: 'analytics' },
                { label: 'Avg Score',      value: stats.avg,   iconName: 'star' },
                { label: 'Best Score',     value: stats.best,  iconName: 'emoji_events' },
              ].map(({ label, value, iconName }) => (
                <div key={label} style={{
                  background: 'var(--surface-container)', border: '1px solid var(--outline-variant)',
                  borderRadius: 'var(--radius-md)', padding: '16px 12px',
                  display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, textAlign: 'center',
                }}>
                  <span className="material-symbols-outlined" style={{ fontSize: 18, color: 'var(--primary-container)' }}>{iconName}</span>
                  <span style={{ fontWeight: 900, fontSize: 22, color: 'var(--on-surface)', lineHeight: 1 }}>{value}</span>
                  <span className="micro-label">{label}</span>
                </div>
              ))}
            </motion.div>

            {/* Performance Trend Chart */}
            {chartData.length > 1 && (
              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.1 }}
                className="trend-chart-container"
              >
                <div className="trend-chart-header">
                  <span className="text-micro" style={{ color: 'var(--primary-container)' }}>Performance Trend</span>
                  {scoreTrend && (
                    <span style={{ fontSize: 11, fontWeight: 700, color: scoreTrend.isImprovement ? 'var(--success)' : 'var(--primary-container)', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                      <span className="material-symbols-outlined" style={{ fontSize: 13, fontVariationSettings: "'FILL' 1" }}>
                        {scoreTrend.isImprovement ? 'trending_up' : 'trending_flat'}
                      </span>
                      {scoreTrend.label}
                    </span>
                  )}
                </div>
                <div style={{ height: 130, paddingBottom: 10 }}>
                  <svg viewBox="0 0 500 120" style={{ width: '100%', height: '100%', overflow: 'visible' }}>
                    {/* Draw Grid lines */}
                    {[0, 25, 50, 75, 100].map(val => {
                      const y = 100 - (val / 100) * 80;
                      return (
                        <g key={val}>
                          <line x1="30" y1={y} x2="480" y2={y} stroke="rgba(255, 255, 255, 0.05)" strokeWidth="1" />
                          <text x="5" y={y + 3} fill="var(--on-surface-variant)" style={{ fontSize: 8, fontFamily: 'var(--font-mono)', opacity: 0.7 }}>{val}</text>
                        </g>
                      );
                    })}

                    {/* Draw path and points */}
                    {(() => {
                      const points = chartData.map((pt, i) => {
                        const x = 30 + (i / (chartData.length - 1)) * 450;
                        const y = 100 - (pt.score / 100) * 80;
                        return { x, y, ...pt };
                      });

                      const d = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');

                      return (
                        <>
                          <defs>
                            <linearGradient id="chartGrad" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="0%" stopColor="var(--primary-container)" stopOpacity="0.2" />
                              <stop offset="100%" stopColor="var(--primary-container)" stopOpacity="0" />
                            </linearGradient>
                          </defs>
                          <path
                            d={`${d} L ${points[points.length - 1].x} 100 L ${points[0].x} 100 Z`}
                            fill="url(#chartGrad)"
                          />
                          <motion.path
                            d={d}
                            fill="none"
                            stroke="var(--primary-container)"
                            strokeWidth="2.5"
                            strokeLinecap="round"
                            initial={{ pathLength: 0 }}
                            animate={{ pathLength: 1 }}
                            transition={{ duration: 0.8, ease: 'easeOut' }}
                          />
                          {points.map((p, i) => (
                            <g key={i}>
                              <circle
                                cx={p.x}
                                cy={p.y}
                                r="4"
                                fill="var(--surface-container-high)"
                                stroke="var(--primary-container)"
                                strokeWidth="2"
                              />
                              <text
                                x={p.x}
                                y={p.y - 8}
                                textAnchor="middle"
                                fill="var(--on-surface)"
                                style={{ fontSize: 9, fontWeight: 700, fontFamily: 'var(--font-mono)' }}
                              >
                                {p.score}
                              </text>
                              <text
                                x={p.x}
                                y="115"
                                textAnchor="middle"
                                fill="var(--on-surface-variant)"
                                style={{ fontSize: 7, fontFamily: 'var(--font-mono)', opacity: 0.8 }}
                              >
                                {p.date}
                              </text>
                            </g>
                          ))}
                        </>
                      );
                    })()}
                  </svg>
                </div>
              </motion.div>
            )}

            {/* Cards */}
            <div className="history-grid">
              {interviews.map((iv, i) => (
                <HistoryCard key={iv.session_id} interview={iv} index={i} onView={() => handleView(iv)} />
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
