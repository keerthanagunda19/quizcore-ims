import React, { useState, useEffect } from 'react';
import confetti from 'canvas-confetti';
import { api } from '../api/client';
import { CheckCircle2, XCircle, Award, ShieldCheck, ArrowLeft, Download, RotateCcw, FileText, Code } from 'lucide-react';
import CertificateModal from './CertificateModal';

export default function QuizResult({ quizId, attemptId, onBackToList, onRetake, onOpenLeaderboard }) {
  const [resultData, setResultData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [certificate, setCertificate] = useState(null);
  const [generatingCert, setGeneratingCert] = useState(false);
  const [showCertModal, setShowCertModal] = useState(false);

  useEffect(() => {
    loadAttempt();
  }, [quizId, attemptId]);

  async function loadAttempt() {
    setLoading(true);
    try {
      const data = await api.getAttemptResult(quizId, attemptId);
      setResultData(data);
      if (data.attempt?.passed === 1) {
        confetti({
          particleCount: 80,
          spread: 70,
          origin: { y: 0.6 }
        });
      }
    } catch (err) {
      console.error('Error loading attempt result:', err);
    } finally {
      setLoading(false);
    }
  }

  async function handleClaimCertificate() {
    if (!resultData?.attempt) return;
    setGeneratingCert(true);
    try {
      const certRes = await api.generateCertificate({
        attemptId: resultData.attempt.id,
        studentName: resultData.attempt.student_name,
        quizTitle: resultData.attempt.quiz_title,
        percentage: resultData.attempt.percentage,
        completedAt: resultData.attempt.completed_at
      });
      setCertificate(certRes);
      setShowCertModal(true);
    } catch (err) {
      alert(`Certificate generation error: ${err.message}`);
    } finally {
      setGeneratingCert(false);
    }
  }

  if (loading) {
    return (
      <div style={{ maxWidth: '900px', margin: '60px auto', textAlign: 'center', color: '#94a3b8' }}>
        Fetching final results from Relational Ledger and Cache...
      </div>
    );
  }

  if (!resultData || !resultData.attempt) {
    return (
      <div style={{ maxWidth: '900px', margin: '60px auto', textAlign: 'center', color: '#94a3b8' }}>
        Unable to load attempt results.
      </div>
    );
  }

  const { attempt, answers } = resultData;
  const isPassed = attempt.passed === 1;
  const totalQuestions = attempt.total_questions ?? answers.length;
  const attemptedQuestions = attempt.attempted_questions ?? answers.filter(a => a.selected_option_ids?.length > 0).length;
  const correctCount = attempt.correct_count ?? answers.filter(a => a.is_correct === 1).length;
  const marksObtained = Number((attempt.marks_obtained ?? attempt.score ?? 0).toFixed(2));
  const totalMarks = Number((attempt.total_marks ?? attempt.max_score ?? 0).toFixed(2));
  const formattedPercentage = totalMarks > 0
    ? Number(((marksObtained / totalMarks) * 100).toFixed(2))
    : Number((attempt.percentage || 0).toFixed(2));

  const formatTypeLabel = (type) => {
    if (type === 'boolean') return 'True / False';
    if (type === 'single_choice') return 'Single Choice';
    if (type === 'multiple_choice') return 'Multiple Choice';
    if (type === 'code') return 'Code Analysis';
    return type;
  };

  return (
    <div style={{ maxWidth: '1000px', margin: '30px auto', padding: '0 20px' }}>
      
      {/* Result Summary Card */}
      <div className="glass-card" style={{ padding: '36px', marginBottom: '32px', textAlign: 'center', position: 'relative' }}>
        
        <div style={{
          width: '72px',
          height: '72px',
          borderRadius: '50%',
          background: isPassed ? 'rgba(16, 185, 129, 0.2)' : 'rgba(239, 68, 68, 0.2)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          margin: '0 auto 16px'
        }}>
          {isPassed ? (
            <CheckCircle2 size={40} color="#10b981" />
          ) : (
            <XCircle size={40} color="#ef4444" />
          )}
        </div>

        <span className={`badge ${isPassed ? 'badge-green' : 'badge-rose'}`} style={{ fontSize: '0.8rem', padding: '6px 14px', marginBottom: '12px' }}>
          {isPassed ? 'ASSESSMENT PASSED' : 'NEEDS IMPROVEMENT'}
        </span>

        <h1 style={{ fontSize: '2rem', fontWeight: 800, color: '#fff', marginBottom: '6px' }}>
          {attempt.quiz_title}
        </h1>
        <div style={{ color: '#94a3b8', fontSize: '0.9rem', marginBottom: '24px' }}>
          Candidate: <strong style={{ color: '#f8fafc' }}>{attempt.student_name}</strong> &bull; Completed at {new Date(attempt.completed_at).toLocaleTimeString()}
        </div>

        {/* Score metrics */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '16px', maxWidth: '760px', margin: '0 auto 28px' }}>
          <div style={{ background: 'rgba(255,255,255,0.04)', padding: '16px', borderRadius: '12px', border: '1px solid rgba(255,255,255,0.06)' }}>
            <div style={{ fontSize: '0.75rem', color: '#64748b', marginBottom: '4px' }}>TOTAL QUESTIONS</div>
            <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#f8fafc' }}>{totalQuestions}</div>
            <div style={{ fontSize: '0.72rem', color: '#94a3b8', marginTop: '4px' }}>
              {correctCount} Correct &bull; {attemptedQuestions} Attempted
            </div>
          </div>
          <div style={{ background: 'rgba(255,255,255,0.04)', padding: '16px', borderRadius: '12px', border: '1px solid rgba(255,255,255,0.06)' }}>
            <div style={{ fontSize: '0.75rem', color: '#64748b', marginBottom: '4px' }}>MARKS OBTAINED</div>
            <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#38bdf8' }}>{marksObtained} / {totalMarks}</div>
            <div style={{ fontSize: '0.72rem', color: '#94a3b8', marginTop: '4px' }}>
              Total Marks: {totalMarks}
            </div>
          </div>
          <div style={{ background: 'rgba(255,255,255,0.04)', padding: '16px', borderRadius: '12px', border: '1px solid rgba(255,255,255,0.06)' }}>
            <div style={{ fontSize: '0.75rem', color: '#64748b', marginBottom: '4px' }}>PERCENTAGE</div>
            <div style={{ fontSize: '1.5rem', fontWeight: 800, color: isPassed ? '#10b981' : '#f59e0b' }}>
              {formattedPercentage}%
            </div>
            <div style={{ fontSize: '0.72rem', color: '#94a3b8', marginTop: '4px' }}>
              Pass Required: {attempt.passing_percentage}%
            </div>
          </div>
          <div style={{ background: 'rgba(255,255,255,0.04)', padding: '16px', borderRadius: '12px', border: '1px solid rgba(255,255,255,0.06)' }}>
            <div style={{ fontSize: '0.75rem', color: '#64748b', marginBottom: '4px' }}>PASS STATUS</div>
            <div style={{ fontSize: '1.5rem', fontWeight: 800, color: isPassed ? '#10b981' : '#ef4444' }}>
              {isPassed ? 'PASSED' : 'FAILED'}
            </div>
            <div style={{ fontSize: '0.72rem', color: '#94a3b8', marginTop: '4px' }}>
              {isPassed ? 'Threshold Cleared' : 'Below Pass Threshold'}
            </div>
          </div>
        </div>

        {/* Cryptographic Hash Badge */}
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', background: 'rgba(0,0,0,0.3)', padding: '6px 14px', borderRadius: '999px', border: '1px solid rgba(56, 189, 248, 0.2)', marginBottom: '28px' }}>
          <ShieldCheck size={16} color="#38bdf8" />
          <span className="font-mono" style={{ fontSize: '0.75rem', color: '#94a3b8' }}>
            HMAC Integrity Hash: {attempt.integrity_hash?.substring(0, 32)}...
          </span>
        </div>

        {/* Buttons */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '12px', flexWrap: 'wrap' }}>
          {isPassed && (
            <button
              onClick={handleClaimCertificate}
              disabled={generatingCert}
              className="btn btn-primary"
              style={{ background: 'linear-gradient(135deg, #d97706, #fbbf24)', color: '#0f172a' }}
            >
              <Award size={18} />
              {generatingCert ? 'Generating SVG Certificate...' : 'Claim Digital Certificate'}
            </button>
          )}

          <button onClick={() => onOpenLeaderboard(quizId)} className="btn btn-secondary">
            <Award size={18} color="#fbbf24" /> View Leaderboard
          </button>

          <button onClick={onRetake} className="btn btn-secondary">
            <RotateCcw size={16} /> Retake Quiz
          </button>

          <button onClick={onBackToList} className="btn btn-secondary">
            <ArrowLeft size={16} /> Back to Catalog
          </button>
        </div>

      </div>

      {/* Question Review Section */}
      <div style={{ marginBottom: '40px' }}>
        <h2 style={{ fontSize: '1.3rem', fontWeight: 700, color: '#f8fafc', marginBottom: '20px', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <FileText size={20} color="#38bdf8" /> Detailed Question Analysis &amp; Explanations ({answers.length} of {totalQuestions} Questions)
        </h2>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          {answers.map((ans, idx) => {
            const isAnsCorrect = ans.is_correct === 1;
            const selectedIds = ans.selected_option_ids || [];
            const wasAttempted = selectedIds.length > 0;
            const selectedTexts = (ans.options || [])
              .filter(o => selectedIds.includes(o.id))
              .map(o => o.option_text);
            const correctTexts = (ans.options || [])
              .filter(o => o.is_correct === 1)
              .map(o => o.option_text);

            return (
              <div
                key={ans.id}
                className="glass-card"
                style={{
                  padding: '24px',
                  borderLeft: `4px solid ${isAnsCorrect ? '#10b981' : '#ef4444'}`
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px', marginBottom: '12px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <span style={{ fontWeight: 700, fontSize: '0.9rem', color: '#f8fafc' }}>
                      Question {idx + 1}
                    </span>
                    <span className="badge badge-purple" style={{ fontSize: '0.68rem' }}>
                      {formatTypeLabel(ans.question_type)}
                    </span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    {!wasAttempted && (
                      <span className="badge badge-amber" style={{ fontSize: '0.7rem' }}>
                        Not Answered
                      </span>
                    )}
                    <span className={`badge ${isAnsCorrect ? 'badge-green' : 'badge-rose'}`}>
                      {isAnsCorrect
                        ? `+${ans.points_awarded} / ${ans.question_points} Marks (Correct)`
                        : `0 / ${ans.question_points} Marks (Incorrect)`}
                    </span>
                  </div>
                </div>

                <div style={{ fontSize: '1rem', color: '#cbd5e1', marginBottom: '16px', lineHeight: 1.5 }}>
                  {ans.question_text}
                </div>

                {/* Optional Code Snippet */}
                {ans.code_snippet && (
                  <div style={{ background: '#090d16', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '10px', padding: '14px', marginBottom: '16px', overflowX: 'auto' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#38bdf8', fontSize: '0.75rem', fontWeight: 600, marginBottom: '6px' }}>
                      <Code size={14} /> Code Context:
                    </div>
                    <pre className="font-mono" style={{ color: '#e2e8f0', fontSize: '0.82rem', lineHeight: 1.5 }}>
                      {ans.code_snippet}
                    </pre>
                  </div>
                )}

                {/* Options display */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '16px' }}>
                  {ans.options?.map(opt => {
                    const wasSelected = selectedIds.includes(opt.id);
                    const isActuallyCorrect = opt.is_correct === 1;

                    let bg = 'rgba(255,255,255,0.03)';
                    let border = 'rgba(255,255,255,0.06)';
                    let color = '#94a3b8';

                    if (isActuallyCorrect) {
                      bg = 'rgba(16, 185, 129, 0.15)';
                      border = '#10b981';
                      color = '#34d399';
                    } else if (wasSelected && !isActuallyCorrect) {
                      bg = 'rgba(239, 68, 68, 0.15)';
                      border = '#ef4444';
                      color = '#fca5a5';
                    }

                    return (
                      <div
                        key={opt.id}
                        style={{
                          background: bg,
                          border: `1px solid ${border}`,
                          borderRadius: '8px',
                          padding: '10px 14px',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '12px',
                          fontSize: '0.85rem'
                        }}
                      >
                        <span style={{ color, fontWeight: wasSelected || isActuallyCorrect ? 600 : 400 }}>
                          {opt.option_text}
                        </span>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
                          {wasSelected && (
                            <span className={`badge ${isActuallyCorrect ? 'badge-blue' : 'badge-rose'}`} style={{ fontSize: '0.65rem' }}>
                              Your Choice
                            </span>
                          )}
                          {isActuallyCorrect && (
                            <span className="badge badge-green" style={{ fontSize: '0.65rem' }}>
                              Correct Answer
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Clear Selected vs Correct Summary + Explanation */}
                <div style={{ background: 'rgba(56, 189, 248, 0.06)', border: '1px solid rgba(56, 189, 248, 0.2)', borderRadius: '8px', padding: '12px 16px', fontSize: '0.85rem', color: '#e2e8f0', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '16px', fontSize: '0.8rem', paddingBottom: ans.explanation ? '6px' : '0', borderBottom: ans.explanation ? '1px solid rgba(56, 189, 248, 0.15)' : 'none' }}>
                    <span>
                      <strong style={{ color: '#94a3b8' }}>Your Selected Answer: </strong>
                      <span style={{ color: isAnsCorrect ? '#34d399' : '#fca5a5', fontWeight: 600 }}>
                        {selectedTexts.length > 0 ? selectedTexts.join(', ') : 'Not Answered'}
                      </span>
                    </span>
                    <span>
                      <strong style={{ color: '#94a3b8' }}>Correct Answer: </strong>
                      <span style={{ color: '#34d399', fontWeight: 600 }}>
                        {correctTexts.join(', ')}
                      </span>
                    </span>
                  </div>
                  {ans.explanation && (
                    <div>
                      <strong style={{ color: '#38bdf8' }}>Explanation: </strong>
                      {ans.explanation}
                    </div>
                  )}
                </div>

              </div>
            );
          })}
        </div>
      </div>

      {/* Certificate Modal */}
      {showCertModal && certificate && (
        <CertificateModal
          certificate={certificate}
          onClose={() => setShowCertModal(false)}
        />
      )}

    </div>
  );
}
