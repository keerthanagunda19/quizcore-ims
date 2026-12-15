import React, { useState, useEffect } from 'react';
import { api } from '../api/client';
import { BookOpen, Clock, Award, CheckCircle2, Sparkles, Filter, Search, ArrowRight, Zap, GitFork, ShieldCheck, Database, Server } from 'lucide-react';
import ConceptsModal from './ConceptsModal';

export default function QuizList({ onSelectQuiz, onOpenLeaderboard, onOpenExplorer }) {
  const [quizzes, setQuizzes] = useState([]);
  const [categories, setCategories] = useState([]);
  const [recommendations, setRecommendations] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [dataSource, setDataSource] = useState('');
  const [conceptQuiz, setConceptQuiz] = useState(null);

  useEffect(() => {
    loadData();
  }, []);

  async function loadData() {
    setLoading(true);
    try {
      const [quizRes, catRes, recRes] = await Promise.all([
        api.getQuizzes(),
        api.getCategories(),
        api.getRecommendations()
      ]);

      if (quizRes.quizzes) {
        setQuizzes(quizRes.quizzes);
        setDataSource(quizRes.source || 'SQLITE_RELATIONAL');
      }
      if (catRes.categories) setCategories(catRes.categories);
      if (recRes.recommendations) setRecommendations(recRes.recommendations);
    } catch (err) {
      console.error('Error loading quizzes:', err);
    } finally {
      setLoading(false);
    }
  }

  const filteredQuizzes = quizzes.filter(q => {
    const matchesCat = selectedCategory === 'ALL' || q.category_id === selectedCategory;
    const matchesSearch = q.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          q.description.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCat && matchesSearch;
  });

  const difficultyColors = {
    Beginner: 'badge-green',
    Intermediate: 'badge-amber',
    Advanced: 'badge-rose'
  };

  return (
    <div style={{ maxWidth: '1400px', margin: '0 auto', padding: '32px 24px' }}>
      
      {/* Compact Hero Header */}
      <div className="glass-card" style={{ padding: '22px 26px', marginBottom: '22px', position: 'relative', overflow: 'hidden' }}>
        <div style={{ position: 'absolute', top: '-60px', right: '-60px', width: '200px', height: '200px', background: 'radial-gradient(circle, rgba(56, 189, 248, 0.14) 0%, transparent 70%)', pointerEvents: 'none' }} />

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px', marginBottom: '14px' }}>
          <div>
            <h1 style={{ fontSize: '1.8rem', fontWeight: 800, letterSpacing: '-0.025em', marginBottom: '4px', background: 'linear-gradient(to right, #ffffff, #cbd5e1)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
              Database-Centric Online Quiz Management System
            </h1>
            <p style={{ color: '#94a3b8', fontSize: '0.9rem' }}>
              Hybrid <strong style={{ color: '#38bdf8' }}>Relational</strong>, <strong style={{ color: '#34d399' }}>NoSQL</strong>, <strong style={{ color: '#c084fc' }}>Graph</strong>, <strong style={{ color: '#fbbf24' }}>Cache</strong> &amp; <strong style={{ color: '#fb7185' }}>Security</strong> platform.
            </p>
          </div>
          {dataSource === 'REDIS_CACHE' && (
            <span className="badge badge-green" style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
              <Zap size={12} /> CACHED (&lt; 0.3ms)
            </span>
          )}
        </div>

        {/* Clickable Architecture Pills */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
          <button
            onClick={() => onOpenExplorer && onOpenExplorer('relational')}
            className="btn btn-secondary"
            style={{ padding: '7px 14px', fontSize: '0.8rem', color: '#38bdf8', borderColor: 'rgba(56, 189, 248, 0.25)' }}
          >
            <Database size={14} /> Relational
          </button>

          <button
            onClick={() => onOpenExplorer && onOpenExplorer('nosql')}
            className="btn btn-secondary"
            style={{ padding: '7px 14px', fontSize: '0.8rem', color: '#34d399', borderColor: 'rgba(52, 211, 153, 0.25)' }}
          >
            <Server size={14} /> NoSQL Store
          </button>

          <button
            onClick={() => onOpenExplorer && onOpenExplorer('graph')}
            className="btn btn-secondary"
            style={{ padding: '7px 14px', fontSize: '0.8rem', color: '#c084fc', borderColor: 'rgba(192, 132, 252, 0.25)' }}
          >
            <GitFork size={14} /> Graph DB
          </button>

          <button
            onClick={() => onOpenExplorer && onOpenExplorer('cache')}
            className="btn btn-secondary"
            style={{ padding: '7px 14px', fontSize: '0.8rem', color: '#fbbf24', borderColor: 'rgba(251, 191, 36, 0.25)' }}
          >
            <Zap size={14} /> In-Memory Cache
          </button>

          <button
            onClick={() => onOpenExplorer && onOpenExplorer('transactions')}
            className="btn btn-secondary"
            style={{ padding: '7px 14px', fontSize: '0.8rem', color: '#fb7185', borderColor: 'rgba(251, 113, 133, 0.25)' }}
          >
            <ShieldCheck size={14} /> ACID &amp; Security
          </button>
        </div>
      </div>

      {/* Graph Database Recommendations Widget */}
      {recommendations.length > 0 && (
        <div className="glass-card" style={{ padding: '20px 24px', marginBottom: '32px', background: 'linear-gradient(135deg, rgba(168, 85, 247, 0.1), rgba(15, 23, 42, 0.8))', borderColor: 'rgba(168, 85, 247, 0.3)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
            <Sparkles size={18} color="#c084fc" />
            <span style={{ fontWeight: 700, fontSize: '0.95rem', color: '#f3e8ff' }}>
              Graph Knowledge Engine Recommendations for You
            </span>
            <span className="badge badge-purple" style={{ fontSize: '0.65rem' }}>GRAPH TRAVERSAL</span>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '16px' }}>
            {recommendations.map((rec, idx) => (
              <div key={idx} style={{ background: 'rgba(0,0,0,0.3)', padding: '14px 18px', borderRadius: '12px', border: '1px solid rgba(168, 85, 247, 0.2)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <div>
                  <div style={{ fontWeight: 700, fontSize: '0.9rem', color: '#fff', marginBottom: '4px' }}>{rec.title}</div>
                  <div style={{ fontSize: '0.75rem', color: '#cbd5e1' }}>{rec.reason}</div>
                </div>
                <button
                  onClick={() => onSelectQuiz(rec.quizId)}
                  className="btn btn-primary"
                  style={{ padding: '6px 12px', fontSize: '0.75rem', flexShrink: 0, marginLeft: '12px' }}
                >
                  Take <ArrowRight size={14} />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Filters and Search Bar */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '16px', marginBottom: '24px' }}>
        
        {/* Category Pills */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <button
            onClick={() => setSelectedCategory('ALL')}
            className={`btn ${selectedCategory === 'ALL' ? 'btn-primary' : 'btn-secondary'}`}
            style={{ padding: '6px 14px', fontSize: '0.8rem' }}
          >
            All Quizzes ({quizzes.length})
          </button>
          {categories.map(cat => (
            <button
              key={cat.id}
              onClick={() => setSelectedCategory(cat.id)}
              className={`btn ${selectedCategory === cat.id ? 'btn-primary' : 'btn-secondary'}`}
              style={{ padding: '6px 14px', fontSize: '0.8rem' }}
            >
              {cat.name}
            </button>
          ))}
        </div>

        {/* Search */}
        <div style={{ position: 'relative', width: '280px' }}>
          <Search size={16} color="#64748b" style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)' }} />
          <input
            type="text"
            placeholder="Search quizzes or topics..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={{
              width: '100%',
              background: 'rgba(15, 23, 42, 0.8)',
              border: '1px solid var(--border-color)',
              borderRadius: '10px',
              padding: '9px 12px 9px 36px',
              color: '#fff',
              fontSize: '0.85rem',
              outline: 'none'
            }}
          />
        </div>

      </div>

      {/* Quiz Grid */}
      {loading ? (
        <div style={{ textAlign: 'center', padding: '60px 0', color: '#94a3b8' }}>
          Loading assessment catalog...
        </div>
      ) : filteredQuizzes.length === 0 ? (
        <div className="glass-card" style={{ textAlign: 'center', padding: '60px 24px', color: '#94a3b8' }}>
          No quizzes found matching your search.
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))', gap: '24px' }}>
          {filteredQuizzes.map(quiz => (
            <div key={quiz.id} className="glass-card glass-card-interactive" style={{ padding: '24px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
              <div>
                
                {/* Header tags */}
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', marginBottom: '14px' }}>
                  <span className="badge badge-blue" style={{ fontSize: '0.7rem' }}>
                    {quiz.category_name}
                  </span>
                  <span className={`badge ${difficultyColors[quiz.difficulty] || 'badge-blue'}`} style={{ fontSize: '0.7rem' }}>
                    {quiz.difficulty}
                  </span>
                </div>

                {/* Title */}
                <h3 style={{ fontSize: '1.2rem', fontWeight: 700, color: '#f8fafc', marginBottom: '8px', lineHeight: 1.35 }}>
                  {quiz.title}
                </h3>

                {/* Description */}
                <p style={{ color: '#94a3b8', fontSize: '0.875rem', marginBottom: '20px', minHeight: '42px', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                  {quiz.description}
                </p>

                {/* Meta stats */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '16px', color: '#64748b', fontSize: '0.8rem', marginBottom: '20px', paddingBottom: '16px', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <Clock size={15} color="#38bdf8" />
                    <span>{quiz.duration_minutes} Mins</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <BookOpen size={15} color="#34d399" />
                    <span>{quiz.question_count} Questions</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <Award size={15} color="#fbbf24" />
                    <span>Pass: {quiz.passing_percentage}%</span>
                  </div>
                </div>

              </div>

              {/* Action buttons */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <button
                  onClick={() => onSelectQuiz(quiz.id)}
                  className="btn btn-primary"
                  style={{ flex: 1 }}
                >
                  Start Assessment <ArrowRight size={16} />
                </button>
                <button
                  onClick={() => setConceptQuiz(quiz)}
                  className="btn btn-secondary"
                  title="Study Key Concepts"
                  style={{ padding: '10px 12px', fontSize: '0.8rem', color: '#38bdf8' }}
                >
                  <BookOpen size={16} /> Concepts
                </button>
                <button
                  onClick={() => onOpenLeaderboard(quiz.id)}
                  className="btn btn-secondary"
                  title="View Cached Leaderboard"
                  style={{ padding: '10px' }}
                >
                  <Award size={18} color="#fbbf24" />
                </button>
              </div>

            </div>
          ))}
        </div>
      )}

      {conceptQuiz && (
        <ConceptsModal
          quiz={conceptQuiz}
          onClose={() => setConceptQuiz(null)}
          onStartQuiz={(id) => onSelectQuiz(id)}
        />
      )}

    </div>
  );
}
