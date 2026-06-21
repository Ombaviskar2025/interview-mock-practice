import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';

const AppContext = createContext(null);

const SS_KEYS = {
  currentScreen: 'currentScreen',
  interviewData: 'interviewData',
  sessionId: 'sessionId',
  currentQuestionIndex: 'currentQuestionIndex',
  chatMessages: 'chatMessages',
  liveFeedback: 'liveFeedback',
  chatFontSize: 'chatFontSize',
  currentApiKey: 'currentApiKey',
  currentProvider: 'currentProvider',
};

function ssGet(key, fallback = null) {
  try {
    const raw = sessionStorage.getItem(key);
    if (raw === null) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function ssSet(key, value) {
  try {
    sessionStorage.setItem(key, JSON.stringify(value));
  } catch (e) {
    console.warn('sessionStorage write failed:', e);
  }
}

export function AppProvider({ children }) {
  const [currentScreen, setCurrentScreenState] = useState(() =>
    ssGet(SS_KEYS.currentScreen, 'input')
  );
  const [interviewData, setInterviewDataState] = useState(() =>
    ssGet(SS_KEYS.interviewData, null)
  );
  const [sessionId, setSessionIdState] = useState(() =>
    ssGet(SS_KEYS.sessionId, null)
  );
  const [currentQuestionIndex, setCurrentQuestionIndexState] = useState(() =>
    ssGet(SS_KEYS.currentQuestionIndex, 0)
  );
  const [chatMessages, setChatMessagesState] = useState(() =>
    ssGet(SS_KEYS.chatMessages, [])
  );
  const [liveFeedback, setLiveFeedbackState] = useState(() =>
    ssGet(SS_KEYS.liveFeedback, [])
  );
  const [chatFontSize, setChatFontSizeState] = useState(() =>
    ssGet(SS_KEYS.chatFontSize, 'medium')
  );
  const [currentApiKey, setCurrentApiKeyState] = useState(() =>
    ssGet(SS_KEYS.currentApiKey, '')
  );
  const [currentProvider, setCurrentProviderState] = useState(() =>
    ssGet(SS_KEYS.currentProvider, 'gemini')
  );
  // Which past session to view in results (history navigation)
  const [viewingSessionId, setViewingSessionId] = useState(null);

  // --- New Theme, Timer, and Resume States ---
  const [theme, setThemeState] = useState(() => {
    const saved = localStorage.getItem('theme');
    return saved === 'light' ? 'light' : 'dark';
  });

  const [timerDuration, setTimerDurationState] = useState(() => {
    const saved = localStorage.getItem('timerDuration');
    return saved !== null ? parseInt(saved, 10) : 120; // 120s default
  });

  const [resumeText, setResumeTextState] = useState(() => {
    return localStorage.getItem('resumeText') || '';
  });

  // Sync theme attribute on data-theme
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  // Sync setters — always persist to sessionStorage
  const navigate = useCallback((screen) => {
    setCurrentScreenState(screen);
    ssSet(SS_KEYS.currentScreen, screen);
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeState(prev => {
      const next = prev === 'dark' ? 'light' : 'dark';
      localStorage.setItem('theme', next);
      return next;
    });
  }, []);

  const setTimerDuration = useCallback((duration) => {
    setTimerDurationState(duration);
    localStorage.setItem('timerDuration', String(duration));
  }, []);

  const setResumeText = useCallback((text) => {
    setResumeTextState(text);
    localStorage.setItem('resumeText', text);
  }, []);

  const setInterviewData = useCallback((data) => {
    setInterviewDataState(data);
    ssSet(SS_KEYS.interviewData, data);
  }, []);

  const setSessionId = useCallback((id) => {
    setSessionIdState(id);
    ssSet(SS_KEYS.sessionId, id);
  }, []);

  const setCurrentQuestionIndex = useCallback((idx) => {
    setCurrentQuestionIndexState(idx);
    ssSet(SS_KEYS.currentQuestionIndex, idx);
  }, []);

  const setChatMessages = useCallback((msgs) => {
    setChatMessagesState(prev => {
      const value = typeof msgs === 'function' ? msgs(prev) : msgs;
      ssSet(SS_KEYS.chatMessages, value);
      return value;
    });
  }, []);

  const addChatMessage = useCallback((msg) => {
    setChatMessagesState(prev => {
      const updated = [...prev, { ...msg, timestamp: new Date().toISOString() }];
      ssSet(SS_KEYS.chatMessages, updated);
      return updated;
    });
  }, []);

  const setLiveFeedback = useCallback((fb) => {
    setLiveFeedbackState(prev => {
      const value = typeof fb === 'function' ? fb(prev) : fb;
      ssSet(SS_KEYS.liveFeedback, value);
      return value;
    });
  }, []);

  const addLiveFeedback = useCallback((entry) => {
    setLiveFeedbackState(prev => {
      const updated = [...prev, entry];
      ssSet(SS_KEYS.liveFeedback, updated);
      return updated;
    });
  }, []);

  const setChatFontSize = useCallback((size) => {
    setChatFontSizeState(size);
    ssSet(SS_KEYS.chatFontSize, size);
  }, []);

  const setApiCredentials = useCallback((apiKey, provider) => {
    setCurrentApiKeyState(apiKey);
    setCurrentProviderState(provider);
    ssSet(SS_KEYS.currentApiKey, apiKey);
    ssSet(SS_KEYS.currentProvider, provider);
  }, []);

  const clearSession = useCallback(() => {
    // Clear active interview state but keep history
    sessionStorage.removeItem(SS_KEYS.chatMessages);
    sessionStorage.removeItem(SS_KEYS.liveFeedback);
    sessionStorage.removeItem(SS_KEYS.currentQuestionIndex);
    sessionStorage.removeItem(SS_KEYS.chatFontSize);
    sessionStorage.removeItem(SS_KEYS.interviewData);
    sessionStorage.removeItem(SS_KEYS.sessionId);
    sessionStorage.removeItem(SS_KEYS.currentScreen);

    setChatMessagesState([]);
    setLiveFeedbackState([]);
    setCurrentQuestionIndexState(0);
    setChatFontSizeState('medium');
    setInterviewDataState(null);
    setSessionIdState(null);
    setCurrentScreenState('input');
  }, []);

  // Save finished interview to localStorage
  const saveInterviewToHistory = useCallback((sessionData) => {
    try {
      const existing = JSON.parse(localStorage.getItem('interviews') || '[]');
      const updated = [sessionData, ...existing.filter(i => i.session_id !== sessionData.session_id)];
      localStorage.setItem('interviews', JSON.stringify(updated));
    } catch (e) {
      console.warn('Failed to save interview to history:', e);
    }
  }, []);

  const value = {
    // State
    currentScreen,
    screen: currentScreen, // Expose screen alias for Layout.jsx compatibility
    interviewData,
    sessionId,
    currentQuestionIndex,
    chatMessages,
    liveFeedback,
    chatFontSize,
    currentApiKey,
    currentProvider,
    viewingSessionId,
    theme,
    timerDuration,
    resumeText,
    // Actions
    navigate,
    toggleTheme,
    setTimerDuration,
    setResumeText,
    setInterviewData,
    setSessionId,
    setCurrentQuestionIndex,
    setChatMessages,
    addChatMessage,
    setLiveFeedback,
    addLiveFeedback,
    setChatFontSize,
    setApiCredentials,
    clearSession,
    saveInterviewToHistory,
    setViewingSessionId,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}
