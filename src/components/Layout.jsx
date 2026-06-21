import React from 'react';
import { useApp } from '../contexts/AppContext';

const NAV_ITEMS = [
  { id: 'input',     icon: 'description', label: 'Input',     screen: 'input' },
  { id: 'interview', icon: 'mic_none',    label: 'Interview', screen: 'interview' },
  { id: 'results',   icon: 'analytics',   label: 'Results',   screen: 'results' },
  { id: 'history',   icon: 'inventory_2', label: 'Archive',   screen: 'history' },
];

export default function Layout({ children }) {
  const { screen, navigate, interviewData, clearSession, theme, toggleTheme } = useApp();

  const handleNav = (targetScreen) => {
    if (targetScreen === 'input') { clearSession(); navigate('input'); }
    else navigate(targetScreen);
  };

  return (
    <div style={{ minHeight: '100vh', position: 'relative' }}>
      {/* Ambient blobs */}
      <div className="ambient-blob" />
      <div className="ambient-blob-2" />

      {/* Grid background */}
      <div className="grid-bg" style={{ position: 'fixed', inset: 0, zIndex: 0, pointerEvents: 'none' }} />

      {/* ── Desktop Sidebar ── */}
      <aside className="sidebar">
        {/* Brand */}
        <div className="sidebar__brand">
          <div className="sidebar__brand-title">AI Career Co-pilot</div>
          <div className="sidebar__brand-sub">Ready for your next move?</div>
        </div>

        {/* Nav */}
        <nav className="sidebar__nav">
          {NAV_ITEMS.map(item => (
            <button
              key={item.id}
              id={`sidebar-nav-${item.id}`}
              className={`nav-item ${screen === item.screen ? 'active' : ''}`}
              onClick={() => handleNav(item.screen)}
              aria-label={item.label}
            >
              <span className="material-symbols-outlined icon-md">{item.icon}</span>
              {item.label}
            </button>
          ))}
        </nav>

        {/* Bottom */}
        <div className="sidebar__bottom">
          <button
            id="sidebar-start-practice"
            className="sidebar__cta"
            onClick={() => { clearSession(); navigate('input'); }}
          >
            <span className="material-symbols-outlined icon-sm icon-filled">play_arrow</span>
            Start Practice
          </button>
          <button
            id="sidebar-archive"
            className={`nav-item ${screen === 'history' ? 'active' : ''}`}
            onClick={() => navigate('history')}
          >
            <span className="material-symbols-outlined icon-md">inventory_2</span>
            Archive
          </button>
          <button
            id="sidebar-theme-toggle"
            className="nav-item"
            onClick={toggleTheme}
            aria-label="Toggle Theme"
          >
            <span className="material-symbols-outlined icon-md">
              {theme === 'dark' ? 'light_mode' : 'dark_mode'}
            </span>
            {theme === 'dark' ? 'Light Theme' : 'Dark Theme'}
          </button>
          <button className="nav-item" aria-label="Support">
            <span className="material-symbols-outlined icon-md">help_outline</span>
            Support
          </button>
        </div>
      </aside>

      {/* ── Mobile Header ── */}
      <header className="mobile-header" id="mobile-header">
        <span className="mobile-header__title">InterviewAI</span>
        <div className="mobile-header__actions">
          <button
            id="mobile-theme-toggle"
            className="mobile-header__btn"
            onClick={toggleTheme}
            aria-label="Toggle Theme"
          >
            <span className="material-symbols-outlined icon-md">
              {theme === 'dark' ? 'light_mode' : 'dark_mode'}
            </span>
          </button>
          <button className="mobile-header__btn" aria-label="Notifications">
            <span className="material-symbols-outlined icon-md">notifications</span>
          </button>
          <button className="mobile-header__btn" aria-label="Settings">
            <span className="material-symbols-outlined icon-md">settings</span>
          </button>
        </div>
      </header>

      {/* ── Main Content ── */}
      <main className="main-content" style={{ position: 'relative', zIndex: 10 }}>
        {children}
      </main>

      {/* ── Mobile Bottom Nav ── */}
      <nav className="mobile-bottom-nav" aria-label="Mobile navigation">
        <div className="mobile-bottom-nav__inner">
          {NAV_ITEMS.map(item => (
            <button
              key={item.id}
              id={`mobile-nav-${item.id}`}
              className={`mobile-nav-item ${screen === item.screen ? 'active' : ''}`}
              onClick={() => handleNav(item.screen)}
              aria-label={item.label}
            >
              <span className="material-symbols-outlined" style={{ fontSize: 22 }}>{item.icon}</span>
              {item.label}
            </button>
          ))}
        </div>
      </nav>
    </div>
  );
}
