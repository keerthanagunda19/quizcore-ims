import React, { useState } from 'react';
import { AuthProvider } from './context/AuthContext';
import Navbar from './components/Navbar';
import QuizList from './components/QuizList';
import QuizTaker from './components/QuizTaker';
import QuizResult from './components/QuizResult';
import Leaderboard from './components/Leaderboard';
import QuizCreator from './components/QuizCreator';
import DatabaseExplorer from './components/DatabaseExplorer';

export default function App() {
  const [activeTab, setActiveTab] = useState('quizzes'); // quizzes, taking, result, leaderboard, creator, explorer
  const [selectedQuizId, setSelectedQuizId] = useState(null);
  const [completedAttemptId, setCompletedAttemptId] = useState(null);
  const [explorerSubTab, setExplorerSubTab] = useState('overview');

  function handleStartQuiz(quizId) {
    setSelectedQuizId(quizId);
    setActiveTab('taking');
  }

  function handleQuizFinished(attemptId) {
    setCompletedAttemptId(attemptId);
    setActiveTab('result');
  }

  function handleOpenLeaderboard(quizId) {
    setSelectedQuizId(quizId);
    setActiveTab('leaderboard');
  }

  return (
    <AuthProvider>
      <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
        <Navbar activeTab={activeTab} setActiveTab={setActiveTab} />

        <main style={{ flex: 1 }}>
          {activeTab === 'quizzes' && (
            <QuizList
              onSelectQuiz={handleStartQuiz}
              onOpenLeaderboard={handleOpenLeaderboard}
              onOpenExplorer={(subTab) => {
                setExplorerSubTab(subTab || 'overview');
                setActiveTab('explorer');
              }}
            />
          )}

          {activeTab === 'taking' && selectedQuizId && (
            <QuizTaker
              quizId={selectedQuizId}
              onFinish={handleQuizFinished}
              onCancel={() => setActiveTab('quizzes')}
            />
          )}

          {activeTab === 'result' && selectedQuizId && completedAttemptId && (
            <QuizResult
              quizId={selectedQuizId}
              attemptId={completedAttemptId}
              onBackToList={() => setActiveTab('quizzes')}
              onRetake={() => setActiveTab('taking')}
              onOpenLeaderboard={handleOpenLeaderboard}
            />
          )}

          {activeTab === 'leaderboard' && (
            <Leaderboard
              quizId={selectedQuizId}
              onBack={() => setActiveTab('quizzes')}
            />
          )}

          {activeTab === 'creator' && (
            <QuizCreator
              onBack={() => setActiveTab('quizzes')}
              onQuizCreated={(newQuizId) => {
                setSelectedQuizId(newQuizId);
                setActiveTab('quizzes');
              }}
            />
          )}

          {activeTab === 'explorer' && (
            <DatabaseExplorer
              initialSubTab={explorerSubTab}
              onBack={() => setActiveTab('quizzes')}
            />
          )}
        </main>

        {/* Global Footer */}
        <footer style={{
          borderTop: '1px solid rgba(255, 255, 255, 0.08)',
          background: 'rgba(10, 15, 29, 0.85)',
          padding: '24px',
          textAlign: 'center',
          color: '#64748b',
          fontSize: '0.8rem',
          marginTop: 'auto'
        }}>
          <div>
            <strong>Product 40: Online Quiz Management System</strong> &bull; Multi-Model Information Management Architecture
          </div>
          <div style={{ marginTop: '4px' }}>
            Built with Relational (SQLite ACID), NoSQL (Documents &amp; Telemetry), Graph Database (Knowledge Trees), Redis-Style Caching, 2PC Transactions &amp; Cryptographic Security.
          </div>
        </footer>
      </div>
    </AuthProvider>
  );
}
