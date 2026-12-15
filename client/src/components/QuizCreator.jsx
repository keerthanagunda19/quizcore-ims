import React, { useState, useEffect } from 'react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { PlusCircle, Trash2, CheckCircle2, Shield, AlertCircle, Save, Sparkles, BookOpen, ArrowLeft } from 'lucide-react';

export default function QuizCreator({ onQuizCreated, onBack }) {
  const { user, quickSwitchTo } = useAuth();
  const [categories, setCategories] = useState([]);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [difficulty, setDifficulty] = useState('Intermediate');
  const [durationMinutes, setDurationMinutes] = useState(15);
  const [passingPercentage, setPassingPercentage] = useState(60);
  const [questions, setQuestions] = useState([
    {
      questionText: 'What SQL clause is used to filter aggregated group records?',
      questionType: 'single_choice',
      points: 2,
      explanation: 'HAVING filters groups created by GROUP BY, while WHERE filters individual rows before aggregation.',
      codeSnippet: '',
      options: [
        { text: 'HAVING', isCorrect: true },
        { text: 'WHERE', isCorrect: false },
        { text: 'ORDER BY', isCorrect: false },
        { text: 'LIMIT', isCorrect: false }
      ]
    }
  ]);
  const [saving, setSaving] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');

  useEffect(() => {
    loadCategories();
  }, []);

  async function loadCategories() {
    try {
      const res = await api.getCategories();
      if (res.categories && res.categories.length > 0) {
        setCategories(res.categories);
        setCategoryId(res.categories[0].id);
      }
    } catch (e) {
      console.error(e);
    }
  }

  // RBAC check
  const isAuthorized = user && (user.role === 'instructor' || user.role === 'admin');

  function handleAddQuestion() {
    setQuestions(prev => [
      ...prev,
      {
        questionText: '',
        questionType: 'single_choice',
        points: 2,
        explanation: '',
        codeSnippet: '',
        options: [
          { text: 'Option A', isCorrect: true },
          { text: 'Option B', isCorrect: false }
        ]
      }
    ]);
  }

  function handleRemoveQuestion(index) {
    setQuestions(prev => prev.filter((_, i) => i !== index));
  }

  function handleQuestionChange(index, field, value) {
    setQuestions(prev => {
      const updated = [...prev];
      updated[index] = { ...updated[index], [field]: value };
      if (field === 'questionType' && value === 'boolean') {
        updated[index].options = [
          { text: 'True', isCorrect: true },
          { text: 'False', isCorrect: false }
        ];
      }
      return updated;
    });
  }

  function handleAddOption(qIndex) {
    setQuestions(prev => {
      const updated = [...prev];
      updated[qIndex].options.push({ text: `New Option`, isCorrect: false });
      return updated;
    });
  }

  function handleOptionChange(qIndex, optIndex, field, value) {
    setQuestions(prev => {
      const updated = [...prev];
      if (field === 'isCorrect' && updated[qIndex].questionType !== 'multiple_choice') {
        // Only one correct for single choice
        updated[qIndex].options.forEach((opt, idx) => {
          opt.isCorrect = idx === optIndex;
        });
      } else {
        updated[qIndex].options[optIndex][field] = value;
      }
      return updated;
    });
  }

  function handleRemoveOption(qIndex, optIndex) {
    setQuestions(prev => {
      const updated = [...prev];
      updated[qIndex].options = updated[qIndex].options.filter((_, idx) => idx !== optIndex);
      return updated;
    });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!title || !categoryId || questions.length === 0) {
      alert('Please fill in title, category, and at least one question.');
      return;
    }

    setSaving(true);
    setSuccessMsg('');

    try {
      const payload = {
        title,
        description,
        categoryId,
        difficulty,
        durationMinutes: parseInt(durationMinutes, 10),
        passingPercentage: parseFloat(passingPercentage),
        questions
      };

      const res = await api.createQuiz(payload);
      if (res.quizId) {
        setSuccessMsg(`Quiz "${title}" created successfully and synced with Graph & Relational databases!`);
        setTimeout(() => {
          if (onQuizCreated) onQuizCreated(res.quizId);
        }, 1500);
      } else {
        alert(res.error || 'Failed to create quiz');
      }
    } catch (err) {
      alert(`Error creating quiz: ${err.message}`);
    } finally {
      setSaving(false);
    }
  }

  if (!isAuthorized) {
    return (
      <div style={{ maxWidth: '800px', margin: '60px auto', padding: '0 20px' }}>
        <div className="glass-card" style={{ padding: '40px', textAlign: 'center', borderColor: 'rgba(239, 68, 68, 0.3)' }}>
          <Shield size={48} color="#ef4444" style={{ margin: '0 auto 16px' }} />
          <h2 style={{ fontSize: '1.5rem', fontWeight: 700, color: '#f8fafc', marginBottom: '8px' }}>
            Access Restricted &bull; RBAC Enforcement
          </h2>
          <p style={{ color: '#94a3b8', fontSize: '0.95rem', maxWidth: '500px', margin: '0 auto 24px' }}>
            The Quiz Studio is protected by Role-Based Access Control. Only users with the <strong style={{ color: '#c084fc' }}>instructor</strong> or <strong style={{ color: '#fb7185' }}>admin</strong> role can author and publish assessments.
          </p>

          <div style={{ background: 'rgba(0,0,0,0.3)', padding: '16px', borderRadius: '12px', display: 'inline-block', marginBottom: '24px' }}>
            <span style={{ fontSize: '0.85rem', color: '#cbd5e1' }}>Your current authenticated role: </span>
            <span className="badge badge-blue" style={{ textTransform: 'uppercase', marginLeft: '6px' }}>{user?.role || 'Guest'}</span>
          </div>

          <div style={{ display: 'flex', justifyContent: 'center', gap: '12px', flexWrap: 'wrap' }}>
            {onBack && (
              <button onClick={onBack} className="btn btn-secondary">
                <ArrowLeft size={16} /> Back to Home
              </button>
            )}
            <button
              onClick={() => quickSwitchTo('instructor')}
              className="btn btn-primary"
              style={{ background: 'linear-gradient(135deg, #7c3aed, #a855f7)' }}
            >
              Switch to Instructor Persona (Prof. Alan Turing)
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div style={{ maxWidth: '1000px', margin: '30px auto', padding: '0 20px' }}>
      
      {/* Header */}
      {onBack && (
        <div style={{ marginBottom: '14px' }}>
          <button onClick={onBack} className="btn btn-secondary" style={{ padding: '7px 14px', fontSize: '0.82rem' }}>
            <ArrowLeft size={15} /> Back to Home
          </button>
        </div>
      )}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '28px', flexWrap: 'wrap', gap: '16px' }}>
        <div>
          <span className="badge badge-purple" style={{ marginBottom: '6px' }}>INSTRUCTOR STUDIO &bull; TRANSACTIONAL PUBLICATION</span>
          <h1 style={{ fontSize: '1.75rem', fontWeight: 800, color: '#f8fafc', display: 'flex', alignItems: 'center', gap: '10px' }}>
            <PlusCircle size={26} color="#c084fc" /> Author New Assessment
          </h1>
          <p style={{ color: '#94a3b8', fontSize: '0.85rem' }}>
            Draft and publish assessments directly into the relational SQLite schema and Knowledge Graph.
          </p>
        </div>

        <button
          onClick={handleSubmit}
          disabled={saving}
          className="btn btn-success"
          style={{ padding: '12px 24px', fontSize: '0.9rem' }}
        >
          <Save size={18} /> {saving ? 'Writing Transaction...' : 'Publish Assessment'}
        </button>
      </div>

      {successMsg && (
        <div style={{ background: 'rgba(16, 185, 129, 0.15)', border: '1px solid rgba(16, 185, 129, 0.4)', borderRadius: '12px', padding: '14px 20px', marginBottom: '24px', color: '#34d399', display: 'flex', alignItems: 'center', gap: '10px' }}>
          <CheckCircle2 size={20} />
          <span>{successMsg}</span>
        </div>
      )}

      <form onSubmit={handleSubmit}>
        
        {/* Metadata Card */}
        <div className="glass-card" style={{ padding: '28px', marginBottom: '24px' }}>
          <h3 style={{ fontSize: '1.1rem', fontWeight: 700, color: '#fff', marginBottom: '20px' }}>
            1. Quiz Specification
          </h3>

          <div className="responsive-2-1" style={{ marginBottom: '20px' }}>
            <div>
              <label style={{ display: 'block', fontSize: '0.8rem', color: '#94a3b8', marginBottom: '6px', fontWeight: 600 }}>
                Assessment Title *
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Distributed Database Sharding & Partitioning"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                style={{ width: '100%', background: 'rgba(15, 23, 42, 0.8)', border: '1px solid var(--border-color)', borderRadius: '8px', padding: '10px 14px', color: '#fff', fontSize: '0.9rem', outline: 'none' }}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.8rem', color: '#94a3b8', marginBottom: '6px', fontWeight: 600 }}>
                Curriculum Category *
              </label>
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                style={{ width: '100%', background: 'rgba(15, 23, 42, 0.8)', border: '1px solid var(--border-color)', borderRadius: '8px', padding: '10px 14px', color: '#fff', fontSize: '0.9rem', outline: 'none' }}
              >
                {categories.map(cat => (
                  <option key={cat.id} value={cat.id} style={{ background: '#0f172a' }}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div style={{ marginBottom: '20px' }}>
            <label style={{ display: 'block', fontSize: '0.8rem', color: '#94a3b8', marginBottom: '6px', fontWeight: 600 }}>
              Description &amp; Learning Objectives
            </label>
            <textarea
              rows={2}
              placeholder="Outline what technical competencies this assessment tests..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              style={{ width: '100%', background: 'rgba(15, 23, 42, 0.8)', border: '1px solid var(--border-color)', borderRadius: '8px', padding: '10px 14px', color: '#fff', fontSize: '0.85rem', outline: 'none', resize: 'vertical' }}
            />
          </div>

          <div className="responsive-3col">
            <div>
              <label style={{ display: 'block', fontSize: '0.8rem', color: '#94a3b8', marginBottom: '6px', fontWeight: 600 }}>
                Difficulty Level
              </label>
              <select
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value)}
                style={{ width: '100%', background: 'rgba(15, 23, 42, 0.8)', border: '1px solid var(--border-color)', borderRadius: '8px', padding: '10px 14px', color: '#fff', fontSize: '0.85rem', outline: 'none' }}
              >
                <option value="Beginner" style={{ background: '#0f172a' }}>Beginner</option>
                <option value="Intermediate" style={{ background: '#0f172a' }}>Intermediate</option>
                <option value="Advanced" style={{ background: '#0f172a' }}>Advanced</option>
              </select>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.8rem', color: '#94a3b8', marginBottom: '6px', fontWeight: 600 }}>
                Duration (Minutes)
              </label>
              <input
                type="number"
                min="1"
                max="180"
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(e.target.value)}
                style={{ width: '100%', background: 'rgba(15, 23, 42, 0.8)', border: '1px solid var(--border-color)', borderRadius: '8px', padding: '10px 14px', color: '#fff', fontSize: '0.85rem', outline: 'none' }}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.8rem', color: '#94a3b8', marginBottom: '6px', fontWeight: 600 }}>
                Passing Benchmark (%)
              </label>
              <input
                type="number"
                min="10"
                max="100"
                value={passingPercentage}
                onChange={(e) => setPassingPercentage(e.target.value)}
                style={{ width: '100%', background: 'rgba(15, 23, 42, 0.8)', border: '1px solid var(--border-color)', borderRadius: '8px', padding: '10px 14px', color: '#fff', fontSize: '0.85rem', outline: 'none' }}
              />
            </div>
          </div>

        </div>

        {/* Questions Builder */}
        <div style={{ marginBottom: '32px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
            <h3 style={{ fontSize: '1.1rem', fontWeight: 700, color: '#fff' }}>
              2. Assessment Questions ({questions.length})
            </h3>
            <button
              type="button"
              onClick={handleAddQuestion}
              className="btn btn-secondary"
              style={{ fontSize: '0.8rem', padding: '6px 14px' }}
            >
              <PlusCircle size={15} /> Add Question
            </button>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            {questions.map((q, qIdx) => (
              <div key={qIdx} className="glass-card" style={{ padding: '24px', border: '1px solid rgba(255,255,255,0.1)' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
                  <span style={{ fontWeight: 700, color: '#38bdf8', fontSize: '0.9rem' }}>
                    Question #{qIdx + 1}
                  </span>
                  {questions.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleRemoveQuestion(qIdx)}
                      style={{ background: 'transparent', border: 'none', color: '#fb7185', cursor: 'pointer' }}
                      title="Remove question"
                    >
                      <Trash2 size={16} />
                    </button>
                  )}
                </div>

                <div className="responsive-3-1-1" style={{ marginBottom: '14px' }}>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.75rem', color: '#94a3b8', marginBottom: '4px' }}>Question Text</label>
                    <input
                      type="text"
                      required
                      placeholder="Enter the question problem statement..."
                      value={q.questionText}
                      onChange={(e) => handleQuestionChange(qIdx, 'questionText', e.target.value)}
                      style={{ width: '100%', background: 'rgba(15, 23, 42, 0.8)', border: '1px solid var(--border-color)', borderRadius: '8px', padding: '8px 12px', color: '#fff', fontSize: '0.85rem', outline: 'none' }}
                    />
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '0.75rem', color: '#94a3b8', marginBottom: '4px' }}>Type</label>
                    <select
                      value={q.questionType}
                      onChange={(e) => handleQuestionChange(qIdx, 'questionType', e.target.value)}
                      style={{ width: '100%', background: 'rgba(15, 23, 42, 0.8)', border: '1px solid var(--border-color)', borderRadius: '8px', padding: '8px 12px', color: '#fff', fontSize: '0.85rem', outline: 'none' }}
                    >
                      <option value="single_choice" style={{ background: '#0f172a' }}>Single Choice</option>
                      <option value="multiple_choice" style={{ background: '#0f172a' }}>Multiple Choice</option>
                      <option value="boolean" style={{ background: '#0f172a' }}>True / False</option>
                      <option value="code" style={{ background: '#0f172a' }}>Code Context</option>
                    </select>
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '0.75rem', color: '#94a3b8', marginBottom: '4px' }}>Points</label>
                    <input
                      type="number"
                      step="0.5"
                      min="1"
                      value={q.points}
                      onChange={(e) => handleQuestionChange(qIdx, 'points', parseFloat(e.target.value))}
                      style={{ width: '100%', background: 'rgba(15, 23, 42, 0.8)', border: '1px solid var(--border-color)', borderRadius: '8px', padding: '8px 12px', color: '#fff', fontSize: '0.85rem', outline: 'none' }}
                    />
                  </div>
                </div>

                {q.questionType === 'code' && (
                  <div style={{ marginBottom: '14px' }}>
                    <label style={{ display: 'block', fontSize: '0.75rem', color: '#94a3b8', marginBottom: '4px' }}>Code Snippet (SQL / Script)</label>
                    <textarea
                      rows={2}
                      className="font-mono"
                      placeholder="SELECT * FROM table WHERE ..."
                      value={q.codeSnippet}
                      onChange={(e) => handleQuestionChange(qIdx, 'codeSnippet', e.target.value)}
                      style={{ width: '100%', background: '#090d16', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '8px', padding: '8px 12px', color: '#38bdf8', fontSize: '0.85rem', outline: 'none' }}
                    />
                  </div>
                )}

                {/* Options Builder */}
                <div style={{ marginBottom: '14px' }}>
                  <div style={{ fontSize: '0.75rem', color: '#94a3b8', marginBottom: '8px', fontWeight: 600 }}>
                    Options (Check the radio/box to mark as correct answer):
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {q.options.map((opt, optIdx) => (
                      <div key={optIdx} style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <input
                          type={q.questionType === 'multiple_choice' ? 'checkbox' : 'radio'}
                          name={`correct_${qIdx}`}
                          checked={opt.isCorrect}
                          onChange={(e) => handleOptionChange(qIdx, optIdx, 'isCorrect', e.target.checked)}
                          style={{ cursor: 'pointer', width: '16px', height: '16px' }}
                        />
                        <input
                          type="text"
                          required
                          value={opt.text}
                          onChange={(e) => handleOptionChange(qIdx, optIdx, 'text', e.target.value)}
                          placeholder={`Option ${optIdx + 1} text`}
                          style={{ flex: 1, background: 'rgba(15, 23, 42, 0.8)', border: '1px solid var(--border-color)', borderRadius: '6px', padding: '6px 10px', color: '#fff', fontSize: '0.85rem', outline: 'none' }}
                        />
                        {q.options.length > 2 && (
                          <button
                            type="button"
                            onClick={() => handleRemoveOption(qIdx, optIdx)}
                            style={{ background: 'transparent', border: 'none', color: '#64748b', cursor: 'pointer' }}
                          >
                            <Trash2 size={14} />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>

                  {q.questionType !== 'boolean' && (
                    <button
                      type="button"
                      onClick={() => handleAddOption(qIdx)}
                      style={{ background: 'transparent', border: 'none', color: '#38bdf8', fontSize: '0.75rem', cursor: 'pointer', marginTop: '8px', display: 'flex', alignItems: 'center', gap: '4px' }}
                    >
                      <PlusCircle size={13} /> Add another option
                    </button>
                  )}
                </div>

                {/* Explanation */}
                <div>
                  <label style={{ display: 'block', fontSize: '0.75rem', color: '#94a3b8', marginBottom: '4px' }}>Academic Explanation (Displayed after student submission)</label>
                  <input
                    type="text"
                    placeholder="Provide theoretical reasoning and references..."
                    value={q.explanation}
                    onChange={(e) => handleQuestionChange(qIdx, 'explanation', e.target.value)}
                    style={{ width: '100%', background: 'rgba(15, 23, 42, 0.8)', border: '1px solid var(--border-color)', borderRadius: '8px', padding: '8px 12px', color: '#fff', fontSize: '0.85rem', outline: 'none' }}
                  />
                </div>

              </div>
            ))}
          </div>
        </div>

        <div style={{ textAlign: 'center', marginBottom: '40px' }}>
          <button
            type="submit"
            disabled={saving}
            className="btn btn-success"
            style={{ padding: '14px 36px', fontSize: '1rem' }}
          >
            <Save size={20} /> {saving ? 'Writing Transaction...' : 'Publish Assessment to DBMS'}
          </button>
        </div>

      </form>

    </div>
  );
}
