import React from 'react';
import { AppProvider, useApp } from './contexts/AppContext';
import Layout from './components/Layout';
import InputScreen from './screens/InputScreen';
import InterviewScreen from './screens/InterviewScreen';
import ResultsScreen from './screens/ResultsScreen';
import HistoryScreen from './screens/HistoryScreen';

// Interview screen fills the whole viewport (no sidebar layout)
function Router() {
  const { currentScreen } = useApp();

  if (currentScreen === 'interview') {
    return <InterviewScreen />;
  }

  return (
    <Layout>
      <div className="page-canvas">
        {currentScreen === 'results'  ? <ResultsScreen />  :
         currentScreen === 'history'  ? <HistoryScreen />  :
         <InputScreen />}
      </div>
    </Layout>
  );
}

export default function App() {
  return (
    <AppProvider>
      <Router />
    </AppProvider>
  );
}
