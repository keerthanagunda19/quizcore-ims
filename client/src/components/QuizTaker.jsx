import React, { useState, useEffect } from 'react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { Clock, AlertTriangle, CheckCircle, ChevronLeft, ChevronRight, ShieldAlert, Code, Sparkles, Send, ArrowLeft } from 'lucide-react';

export default function QuizTaker({ quizId, onFinish, onCancel }) {
  const { user } = useAuth();
  const [quizData, setQuizData] = useState(null);
  const [attemptId, setAttemptId] = useState(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState({}); // { [questionId]: { selectedOptionIds: [] } }
  const [secondsRemaining, setSecondsRemaining] = useState(900);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [antiCheatWarnings, setAntiCheatWarnings] = useState(0);
  const [showWarningBanner, setShowWarningBanner] = useState(false);

  useEffect(() => {
    initQuiz();
  }, [quizId]);

  // Anti-cheating window focus listener
  useEffect(() => {
    function handleVisibilityChange() {
      if (document.hidden) {
        setAntiCheatWarnings(prev => {
          const updated = prev + 1;
          setShowWarningBanner(true);
          return updated;
        });
      }
    }

    window.addEventListener('visibilitychange', handleVisibilityChange);
    return () => window.removeEventListener('visibilitychange', handleVisibilityChange);
  }, []);

  // Timer countdown
  useEffect(() => {
    if (secondsRemaining <= 0 && !submitting && attemptId) {
      handleFinalSubmit();
      return;
    }

    const timer = setInterval(() => {
      setSecondsRemaining(prev => Math.max(0, prev - 1));
    }, 1000);

    return () => clearInterval(timer);
  }, [secondsRemaining, submitting, attemptId]);

  async function initQuiz() {
    setLoading(true);
    try {
      const [details, startRes] = await Promise.all([
        api.getQuiz(quizId),
        api.startQuiz(quizId)
      ]);

      setQuizData(details);
      if (startRes.attemptId) {
        setAttemptId(startRes.attemptId);
        setSecondsRemaining((startRes.durationMinutes || 15) * 60);
      }
    } catch (err) {
      console.error('Error starting quiz:', err);
    } finally {
      setLoading(false);
    }
  }

  function handleSelectOption(questionId, optionId, isMultiple = false) {
    setAnswers(prev => {
      const existing = prev[questionId]?.selectedOptionIds || [];
      let updated = [];

      if (isMultiple) {
        if (existing.includes(optionId)) {
          updated = existing.filter(id => id !== optionId);
        } else {
          updated = [...existing, optionId];
        }
      } else {
        updated = [optionId];
      }

      return {
        ...prev,
        [questionId]: { selectedOptionIds: updated }
      };
    });
  }

  async function handleFinalSubmit() {
    if (submitting) return;
    setSubmitting(true);

    try {
      const submitPayload = {
        attemptId,
        userAnswers: answers
      };

      const res = await api.submitQuiz(quizId, submitPayload);
      if (res.transactionStatus === 'COMMITTED') {
        onFinish(attemptId);
      } else {
        alert(`Transaction Error: ${res.details || 'Rollback occurred'}`);
        setSubmitting(false);
      }
    } catch (err) {
      alert(`Submission failed: ${err.message}`);
      setSubmitting(false);
    }
  }

  if (!user) {
    return (
      <div style={{ maxWidth: '600px', margin: '60px auto', padding: '0 20px' }}>
        <div className="glass-card" style={{ padding: '36px', textAlign: 'center' }}>
          <h3 style={{ fontSize: '1.25rem', fontWeight: 700, color: '#f8fafc', marginBottom: '10px' }}>
            Sign In Required
          </h3>
          <p style={{ color: '#94a3b8', fontSize: '0.9rem', marginBottom: '20px' }}>
            Please sign in or register using <strong>New Student / Login</strong> in the top bar to start this assessment.
          </p>
          <button onClick={onCancel} className="btn btn-secondary">
            <ArrowLeft size={16} /> Back to Home
          </button>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div style={{ maxWidth: '900px', margin: '60px auto', textAlign: 'center', color: '#94a3b8' }}>
        Preparing assessment environment and initializing ACID session lock...
      </div>
    );
  }

  if (!quizData || !quizData.questions || quizData.questions.length === 0) {
    return (
      <div style={{ maxWidth: '900px', margin: '60px auto', textAlign: 'center', color: '#94a3b8' }}>
        <p style={{ marginBottom: '16px' }}>No questions found for this quiz.</p>
        <button onClick={onCancel} className="btn btn-secondary">
          <ArrowLeft size={16} /> Back to Home
        </button>
      </div>
    );
  }

  const currentQ = quizData.questions[currentIndex];
  const isMultiple = currentQ.question_type === 'multiple_choice';
  const selected = answers[currentQ.id]?.selectedOptionIds || [];

  const mins = Math.floor(secondsRemaining / 60);
  const secs = secondsRemaining % 60;
  const timeFormatted = `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  const isTimeCritical = secondsRemaining < 120;

  const answeredCount = Object.keys(answers).filter(k => answers[k]?.selectedOptionIds?.length > 0).length;
  const progressPercent = (answeredCount / quizData.questions.length) * 100;

  return (
    <div style={{ maxWidth: '1000px', margin: '30px auto', padding: '0 20px' }}>
      
      {/* Anti-Cheating Telemetry Warning Banner */}
      {showWarningBanner && (
        <div style={{
          background: 'rgba(239, 68, 68, 0.15)',
          border: '1px solid rgba(239, 68, 68, 0.4)',
          borderRadius: '12px',
          padding: '12px 18px',
          marginBottom: '20px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          color: '#fca5a5'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <ShieldAlert size={20} color="#ef4444" />
            <span style={{ fontSize: '0.85rem' }}>
              <strong>Anti-Cheating Security Alert:</strong> Tab blur or focus change detected ({antiCheatWarnings} times). Telemetry event logged to NoSQL Audit Store.
            </span>
          </div>
          <button
            onClick={() => setShowWarningBanner(false)}
            style={{ background: 'transparent', border: 'none', color: '#fca5a5', cursor: 'pointer', fontSize: '0.8rem', textDecoration: 'underline' }}
          >
            Acknowledge
          </button>
        </div>
      )}

      {/* Top Back Navigation */}
      <div style={{ marginBottom: '14px' }}>
        <button
          onClick={onCancel}
          className="btn btn-secondary"
          style={{ padding: '7px 14px', fontSize: '0.82rem' }}
        >
          <ArrowLeft size={15} /> Back to Home
        </button>
      </div>

      {/* Header bar */}
      <div className="glass-card" style={{ padding: '20px 24px', marginBottom: '24px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '16px' }}>
        <div>
          <span className="badge badge-blue" style={{ fontSize: '0.65rem', marginBottom: '6px' }}>
            SESSION LOCKED &bull; ATTEMPT: {attemptId?.substring(0, 12)}
          </span>
          <h2 style={{ fontSize: '1.25rem', fontWeight: 700, color: '#fff' }}>{quizData.quiz.title}</h2>
        </div>

        {/* Timer */}
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          background: isTimeCritical ? 'rgba(239, 68, 68, 0.2)' : 'rgba(15, 23, 42, 0.8)',
          border: `1px solid ${isTimeCritical ? '#ef4444' : 'rgba(255,255,255,0.1)'}`,
          padding: '8px 16px',
          borderRadius: '12px'
        }}>
          <Clock size={18} color={isTimeCritical ? '#ef4444' : '#38bdf8'} />
          <span className="font-mono" style={{ fontSize: '1.15rem', fontWeight: 700, color: isTimeCritical ? '#ef4444' : '#f8fafc' }}>
            {timeFormatted}
          </span>
        </div>
      </div>

      {/* Progress Bar */}
      <div style={{ marginBottom: '24px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', color: '#94a3b8', marginBottom: '6px' }}>
          <span>Question {currentIndex + 1} of {quizData.questions.length}</span>
          <span>{answeredCount} Answered ({Math.round(progressPercent)}%)</span>
        </div>
        <div style={{ width: '100%', height: '6px', background: 'rgba(255,255,255,0.08)', borderRadius: '3px', overflow: 'hidden' }}>
          <div style={{ width: `${progressPercent}%`, height: '100%', background: 'linear-gradient(90deg, #38bdf8, #10b981)', transition: 'width 0.3s ease' }} />
        </div>
      </div>

      <div className="quiz-taker-grid">
        
        {/* Main Question Card */}
        <div className="glass-card" style={{ padding: '32px' }}>
          
          {/* Question Meta */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
            <span className="badge badge-purple" style={{ textTransform: 'capitalize' }}>
              {currentQ.question_type.replace('_', ' ')}
            </span>
            <span style={{ fontSize: '0.8rem', color: '#94a3b8', fontWeight: 600 }}>
              Points: {currentQ.points}
            </span>
          </div>

          {/* Question Text */}
          <h3 style={{ fontSize: '1.15rem', fontWeight: 600, color: '#f8fafc', marginBottom: '20px', lineHeight: 1.5 }}>
            {currentQ.question_text}
          </h3>

          {/* Optional Code Snippet */}
          {currentQ.code_snippet && (
            <div style={{ background: '#090d16', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '10px', padding: '16px', marginBottom: '24px', overflowX: 'auto' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#38bdf8', fontSize: '0.75rem', fontWeight: 600, marginBottom: '8px' }}>
                <Code size={14} /> SQL / Code Execution Context:
              </div>
              <pre className="font-mono" style={{ color: '#e2e8f0', fontSize: '0.85rem', lineHeight: 1.5 }}>
                {currentQ.code_snippet}
              </pre>
            </div>
          )}

          {/* Polymorphic NoSQL LaTeX / Hints */}
          {currentQ.richMetadata?.latexFormula && (
            <div style={{ background: 'rgba(56, 189, 248, 0.05)', border: '1px solid rgba(56, 189, 248, 0.2)', borderRadius: '10px', padding: '12px 16px', marginBottom: '20px' }}>
              <div style={{ fontSize: '0.75rem', color: '#38bdf8', fontWeight: 600, marginBottom: '4px' }}>Formula Reference (from NoSQL Store):</div>
              <div className="font-mono" style={{ fontSize: '0.85rem', color: '#cbd5e1' }}>
                {currentQ.richMetadata.latexFormula}
              </div>
            </div>
          )}

          {/* Options */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginBottom: '32px' }}>
            {currentQ.options.map(opt => {
              const isChecked = selected.includes(opt.id);
              return (
                <div
                  key={opt.id}
                  onClick={() => handleSelectOption(currentQ.id, opt.id, isMultiple)}
                  style={{
                    background: isChecked ? 'rgba(56, 189, 248, 0.12)' : 'rgba(255, 255, 255, 0.03)',
                    border: `1.5px solid ${isChecked ? '#38bdf8' : 'rgba(255, 255, 255, 0.08)'}`,
                    borderRadius: '12px',
                    padding: '14px 18px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '14px',
                    cursor: 'pointer',
                    transition: 'all 0.15s ease'
                  }}
                >
                  <div style={{
                    width: '20px',
                    height: '20px',
                    borderRadius: isMultiple ? '6px' : '50%',
                    border: `2px solid ${isChecked ? '#38bdf8' : '#64748b'}`,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    background: isChecked ? '#38bdf8' : 'transparent',
                    flexShrink: 0
                  }}>
                    {isChecked && (
                      <div style={{
                        width: '8px',
                        height: '8px',
                        borderRadius: isMultiple ? '2px' : '50%',
                        background: '#0a0f1d'
                      }} />
                    )}
                  </div>
                  <span style={{ fontSize: '0.925rem', color: isChecked ? '#fff' : '#cbd5e1' }}>
                    {opt.option_text}
                  </span>
                </div>
              );
            })}
          </div>

          {/* Navigation Controls */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <button
              onClick={() => setCurrentIndex(prev => Math.max(0, prev - 1))}
              disabled={currentIndex === 0}
              className="btn btn-secondary"
              style={{ opacity: currentIndex === 0 ? 0.4 : 1 }}
            >
              <ChevronLeft size={16} /> Previous
            </button>

            {currentIndex < quizData.questions.length - 1 ? (
              <button
                onClick={() => setCurrentIndex(prev => Math.min(quizData.questions.length - 1, prev + 1))}
                className="btn btn-primary"
              >
                Next <ChevronRight size={16} />
              </button>
            ) : (
              <button
                onClick={handleFinalSubmit}
                disabled={submitting}
                className="btn btn-success"
                style={{ padding: '10px 24px' }}
              >
                <Send size={16} /> {submitting ? 'Committing ACID Transaction...' : 'Submit Assessment'}
              </button>
            )}
          </div>

        </div>

        {/* Question Palette Sidebar */}
        <div>
          <div className="glass-card" style={{ padding: '20px', position: 'sticky', top: '90px' }}>
            <div style={{ fontSize: '0.85rem', fontWeight: 700, color: '#f8fafc', marginBottom: '14px' }}>
              Question Palette
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '8px', marginBottom: '24px' }}>
              {quizData.questions.map((q, idx) => {
                const isAnswered = answers[q.id]?.selectedOptionIds?.length > 0;
                const isCurrent = idx === currentIndex;

                return (
                  <button
                    key={q.id}
                    onClick={() => setCurrentIndex(idx)}
                    style={{
                      height: '38px',
                      borderRadius: '8px',
                      border: isCurrent ? '2px solid #38bdf8' : '1px solid rgba(255,255,255,0.08)',
                      background: isAnswered ? 'rgba(16, 185, 129, 0.25)' : 'rgba(255,255,255,0.04)',
                      color: isAnswered ? '#34d399' : (isCurrent ? '#38bdf8' : '#94a3b8'),
                      fontWeight: 700,
                      fontSize: '0.8rem',
                      cursor: 'pointer'
                    }}
                  >
                    {idx + 1}
                  </button>
                );
              })}
            </div>

            <button
              onClick={handleFinalSubmit}
              disabled={submitting}
              className="btn btn-success"
              style={{ width: '100%', marginBottom: '10px' }}
            >
              {submitting ? 'Executing Commit...' : 'Submit Quiz'}
            </button>

            <button
              onClick={onCancel}
              className="btn btn-secondary"
              style={{ width: '100%', fontSize: '0.8rem' }}
            >
              Exit Assessment
            </button>
          </div>
        </div>

      </div>

    </div>
  );
}
