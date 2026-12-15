import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { Database, BookOpen, Trophy, PlusCircle, Activity, Shield, User, ArrowRightLeft, UserPlus, LogOut } from 'lucide-react';
import AuthModal from './AuthModal';

export default function Navbar({ activeTab, setActiveTab }) {
  const { user, quickSwitchTo, logout } = useAuth();
  const [showAuthModal, setShowAuthModal] = useState(false);

  const roleColors = {
    admin: 'badge-rose',
    instructor: 'badge-purple',
    student: 'badge-blue'
  };

  return (
    <>
    <nav style={{
      background: 'rgba(15, 23, 42, 0.85)',
      backdropFilter: 'blur(16px)',
      borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
      position: 'sticky',
      top: 0,
      zIndex: 50,
      padding: '12px 24px'
    }}>
      <div style={{ maxWidth: '1400px', margin: '0 auto', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '16px' }}>
        
        {/* Brand */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', cursor: 'pointer' }} onClick={() => setActiveTab('quizzes')}>
          <div style={{
            background: 'linear-gradient(135deg, #0284c7, #6366f1)',
            padding: '10px',
            borderRadius: '12px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            boxShadow: '0 4px 15px rgba(2, 132, 199, 0.4)'
          }}>
            <Database size={22} color="#ffffff" />
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span style={{ fontWeight: 800, fontSize: '1.25rem', letterSpacing: '-0.02em', background: 'linear-gradient(to right, #38bdf8, #818cf8)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
                QuizCore IMS
              </span>
              <span className="badge badge-purple" style={{ fontSize: '0.65rem' }}>PRODUCT 40</span>
            </div>
            <div style={{ fontSize: '0.75rem', color: '#64748b' }}>Multi-Model Database Information Management System</div>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', background: 'rgba(0,0,0,0.3)', padding: '4px', borderRadius: '12px', border: '1px solid rgba(255,255,255,0.05)' }}>
          <button
            onClick={() => setActiveTab('quizzes')}
            className={`btn ${activeTab === 'quizzes' ? 'btn-primary' : 'btn-secondary'}`}
            style={{ padding: '8px 14px', fontSize: '0.825rem' }}
          >
            <BookOpen size={16} />
            Quiz Hub
          </button>

          <button
            onClick={() => setActiveTab('leaderboard')}
            className={`btn ${activeTab === 'leaderboard' ? 'btn-primary' : 'btn-secondary'}`}
            style={{ padding: '8px 14px', fontSize: '0.825rem' }}
          >
            <Trophy size={16} />
            Leaderboard
          </button>

          <button
            onClick={() => setActiveTab('creator')}
            className={`btn ${activeTab === 'creator' ? 'btn-primary' : 'btn-secondary'}`}
            style={{ padding: '8px 14px', fontSize: '0.825rem' }}
          >
            <PlusCircle size={16} />
            Quiz Studio
          </button>

          <button
            onClick={() => setActiveTab('explorer')}
            className={`btn ${activeTab === 'explorer' ? 'btn-primary' : 'btn-secondary'}`}
            style={{
              padding: '8px 16px',
              fontSize: '0.825rem',
              background: activeTab === 'explorer' ? 'linear-gradient(135deg, #10b981, #0284c7)' : 'rgba(16, 185, 129, 0.1)',
              borderColor: activeTab === 'explorer' ? 'transparent' : 'rgba(16, 185, 129, 0.3)',
              color: activeTab === 'explorer' ? '#fff' : '#34d399'
            }}
          >
            <Activity size={16} className="animate-pulse-glow" />
            <span>Architecture & DB Explorer</span>
            <span style={{ background: '#10b981', color: '#042f2e', fontSize: '0.65rem', padding: '1px 6px', borderRadius: '999px', fontWeight: 800 }}>
              7 ENGINES
            </span>
          </button>
        </div>

        {/* Quick Role Switcher for Evaluators */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', background: 'rgba(255,255,255,0.04)', padding: '4px 10px', borderRadius: '10px', border: '1px solid rgba(255,255,255,0.08)' }}>
            <ArrowRightLeft size={14} color="#94a3b8" />
            <span style={{ fontSize: '0.75rem', color: '#94a3b8' }}>Switch Persona:</span>
            <button
              onClick={() => quickSwitchTo('student')}
              style={{
                background: user?.role === 'student' ? '#38bdf8' : 'transparent',
                color: user?.role === 'student' ? '#0f172a' : '#94a3b8',
                border: 'none',
                borderRadius: '6px',
                padding: '3px 8px',
                fontSize: '0.75rem',
                fontWeight: 600,
                cursor: 'pointer'
              }}
            >
              Student
            </button>
            <button
              onClick={() => quickSwitchTo('instructor')}
              style={{
                background: user?.role === 'instructor' ? '#c084fc' : 'transparent',
                color: user?.role === 'instructor' ? '#0f172a' : '#94a3b8',
                border: 'none',
                borderRadius: '6px',
                padding: '3px 8px',
                fontSize: '0.75rem',
                fontWeight: 600,
                cursor: 'pointer'
              }}
            >
              Instructor
            </button>
            <button
              onClick={() => quickSwitchTo('admin')}
              style={{
                background: user?.role === 'admin' ? '#fb7185' : 'transparent',
                color: user?.role === 'admin' ? '#0f172a' : '#94a3b8',
                border: 'none',
                borderRadius: '6px',
                padding: '3px 8px',
                fontSize: '0.75rem',
                fontWeight: 600,
                cursor: 'pointer'
              }}
            >
              Admin
            </button>
          </div>

          {/* New Student / Login Button */}
          <button
            onClick={() => setShowAuthModal(true)}
            className="btn btn-secondary"
            style={{ padding: '6px 12px', fontSize: '0.75rem', borderColor: 'rgba(56, 189, 248, 0.35)', color: '#38bdf8' }}
          >
            <UserPlus size={14} /> New Student / Login
          </button>

          {/* User Profile Info & Logout */}
          {user ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <div style={{ textAlign: 'right' }}>
                <div style={{ fontSize: '0.85rem', fontWeight: 700, color: '#f1f5f9' }}>{user.fullName}</div>
                <div className={`badge ${roleColors[user.role] || 'badge-blue'}`} style={{ textTransform: 'uppercase', fontSize: '0.65rem', padding: '1px 6px' }}>
                  {user.role}
                </div>
              </div>
              <button
                onClick={() => {
                  logout();
                  setActiveTab('quizzes');
                }}
                className="btn btn-secondary"
                title="Logout"
                style={{ padding: '6px 10px', fontSize: '0.75rem', borderColor: 'rgba(244, 63, 94, 0.35)', color: '#fb7185' }}
              >
                <LogOut size={14} /> Logout
              </button>
            </div>
          ) : (
            <span className="badge badge-amber" style={{ fontSize: '0.7rem' }}>Logged Out</span>
          )}
        </div>

      </div>
    </nav>
    {showAuthModal && <AuthModal onClose={() => setShowAuthModal(false)} />}
    </>
  );
}
