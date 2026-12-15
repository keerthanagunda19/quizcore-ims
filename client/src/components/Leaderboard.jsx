import React, { useState, useEffect } from 'react';
import { api } from '../api/client';
import { Trophy, Zap, Clock, User, Award, ArrowLeft, RefreshCw } from 'lucide-react';

export default function Leaderboard({ quizId: initialQuizId, onBack }) {
  const [quizzes, setQuizzes] = useState([]);
  const [selectedQuizId, setSelectedQuizId] = useState(initialQuizId || 'quiz-dbms-101');
  const [leaderboard, setLeaderboard] = useState([]);
  const [loading, setLoading] = useState(true);
  const [source, setSource] = useState('IN_MEMORY_CACHE');
  const [speed, setSpeed] = useState('< 0.2ms');

  useEffect(() => {
    loadQuizzes();
  }, []);

  useEffect(() => {
    if (selectedQuizId) {
      loadLeaderboard(selectedQuizId);
    }
  }, [selectedQuizId]);

  async function loadQuizzes() {
    try {
      const res = await api.getQuizzes();
      if (res.quizzes) {
        setQuizzes(res.quizzes);
        if (!initialQuizId && res.quizzes.length > 0) {
          setSelectedQuizId(res.quizzes[0].id);
        }
      }
    } catch (e) {
      console.error(e);
    }
  }

  async function loadLeaderboard(id) {
    setLoading(true);
    try {
      const res = await api.getLeaderboard(id);
      if (res.leaderboard) {
        setLeaderboard(res.leaderboard);
        setSource(res.source);
        setSpeed(res.speed);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div style={{ maxWidth: '1000px', margin: '30px auto', padding: '0 20px' }}>
      
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '24px', flexWrap: 'wrap', gap: '16px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          {onBack && (
            <button onClick={onBack} className="btn btn-secondary" style={{ padding: '8px' }}>
              <ArrowLeft size={16} />
            </button>
          )}
          <div>
            <h1 style={{ fontSize: '1.75rem', fontWeight: 800, color: '#f8fafc', display: 'flex', alignItems: 'center', gap: '10px' }}>
              <Trophy size={26} color="#fbbf24" /> Live High-Speed Leaderboard
            </h1>
            <p style={{ color: '#94a3b8', fontSize: '0.85rem' }}>
              Powered by In-Memory Redis-Style Sorted Sets (<code style={{ color: '#38bdf8' }}>ZREVRANGE</code>)
            </p>
          </div>
        </div>

        {/* Cache speed badge */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span className="badge badge-green" style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.75rem', padding: '6px 12px' }}>
            <Zap size={14} /> Latency: {speed} ({source})
          </span>
          <button onClick={() => loadLeaderboard(selectedQuizId)} className="btn btn-secondary" style={{ padding: '8px' }} title="Refresh">
            <RefreshCw size={15} />
          </button>
        </div>
      </div>

      {/* Quiz Selector Dropdown */}
      <div className="glass-card" style={{ padding: '16px 20px', marginBottom: '28px', display: 'flex', alignItems: 'center', gap: '16px' }}>
        <span style={{ fontSize: '0.875rem', fontWeight: 600, color: '#cbd5e1', whiteSpace: 'nowrap' }}>
          Select Assessment:
        </span>
        <select
          value={selectedQuizId}
          onChange={(e) => setSelectedQuizId(e.target.value)}
          style={{
            flex: 1,
            background: 'rgba(15, 23, 42, 0.8)',
            border: '1px solid var(--border-color)',
            borderRadius: '8px',
            padding: '8px 14px',
            color: '#fff',
            fontSize: '0.875rem',
            outline: 'none',
            cursor: 'pointer'
          }}
        >
          {quizzes.map(q => (
            <option key={q.id} value={q.id} style={{ background: '#0f172a' }}>
              {q.title} ({q.difficulty})
            </option>
          ))}
        </select>
      </div>

      {/* Leaderboard Table */}
      <div className="glass-card" style={{ overflow: 'hidden' }}>
        {loading ? (
          <div style={{ textAlign: 'center', padding: '60px 0', color: '#94a3b8' }}>
            Querying in-memory sorted set cache...
          </div>
        ) : leaderboard.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '60px 0', color: '#94a3b8' }}>
            No submissions recorded yet for this quiz. Be the first to take it!
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.875rem' }}>
              <thead>
                <tr style={{ background: 'rgba(255,255,255,0.02)', borderBottom: '1px solid rgba(255,255,255,0.08)', color: '#64748b', fontSize: '0.75rem', textTransform: 'uppercase' }}>
                  <th style={{ padding: '14px 20px' }}>Rank</th>
                  <th style={{ padding: '14px 20px' }}>Candidate</th>
                  <th style={{ padding: '14px 20px' }}>Score</th>
                  <th style={{ padding: '14px 20px' }}>Percentage</th>
                  <th style={{ padding: '14px 20px' }}>Completion Time</th>
                </tr>
              </thead>
              <tbody>
                {leaderboard.map((item, idx) => {
                  const rank = idx + 1;
                  const data = item.data || {};

                  let rankBadge = null;
                  if (rank === 1) rankBadge = <span className="badge badge-amber">🥇 1st</span>;
                  else if (rank === 2) rankBadge = <span className="badge badge-blue">🥈 2nd</span>;
                  else if (rank === 3) rankBadge = <span className="badge badge-purple">🥉 3rd</span>;
                  else rankBadge = <span style={{ fontWeight: 700, color: '#64748b', paddingLeft: '8px' }}>#{rank}</span>;

                  return (
                    <tr
                      key={idx}
                      style={{
                        borderBottom: '1px solid rgba(255,255,255,0.04)',
                        background: rank === 1 ? 'rgba(245, 158, 11, 0.05)' : 'transparent'
                      }}
                    >
                      <td style={{ padding: '16px 20px' }}>{rankBadge}</td>
                      <td style={{ padding: '16px 20px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                          <div style={{ width: '32px', height: '32px', borderRadius: '50%', background: 'rgba(56, 189, 248, 0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#38bdf8', fontWeight: 700, fontSize: '0.8rem' }}>
                            {(data.username || 'U')[0].toUpperCase()}
                          </div>
                          <div>
                            <div style={{ fontWeight: 700, color: '#f8fafc' }}>{data.fullName || data.username || 'Candidate'}</div>
                            <div style={{ fontSize: '0.7rem', color: '#64748b' }}>@{data.username || 'student'} &bull; Verified Attempt</div>
                          </div>
                        </div>
                      </td>
                      <td style={{ padding: '16px 20px', fontWeight: 700, color: '#38bdf8' }}>
                        {item.score}{data.maxScore ? ` / ${data.maxScore}` : ''} pts
                      </td>
                      <td style={{ padding: '16px 20px' }}>
                        <span className={`badge ${data.passed ? 'badge-green' : 'badge-rose'}`}>
                          {data.percentage !== undefined ? `${Number(Number(data.percentage).toFixed(2))}%` : '0%'} &bull; {data.passed ? 'Passed' : 'Failed'}
                        </span>
                      </td>
                      <td style={{ padding: '16px 20px', color: '#94a3b8', fontSize: '0.8rem' }}>
                        {data.completedAt ? new Date(data.completedAt).toLocaleTimeString() : 'Just now'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

    </div>
  );
}
