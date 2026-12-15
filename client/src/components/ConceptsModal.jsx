import React from 'react';
import { X, BookOpen, ArrowRight, Sparkles } from 'lucide-react';

const QUIZ_CONCEPTS = {
  'quiz-dbms-101': {
    subject: 'Database Management Systems (DBMS)',
    points: [
      {
        title: 'Third Normal Form (3NF)',
        detail: 'A table is in 3NF if it is in 2NF and has no transitive dependencies—non-key columns must depend only on the primary key, not on another non-key column.'
      },
      {
        title: 'SQL Injection & Parameterized Queries',
        detail: 'Never concatenate user input directly into SQL strings. Always use prepared statements with placeholders (?) so input is treated strictly as data.'
      },
      {
        title: 'Foreign Key Constraints',
        detail: 'Enforce referential integrity between related tables, ensuring child records always reference valid parent records and preventing orphan rows.'
      }
    ]
  },
  'quiz-nosql-graph': {
    subject: 'Database Management Systems (NoSQL & Graph)',
    points: [
      {
        title: 'Graph Databases',
        detail: 'Designed for connected data and multi-hop traversals (such as prerequisite trees and recommendations) without expensive recursive SQL JOINs.'
      },
      {
        title: 'In-Memory Caching (Redis-Style)',
        detail: 'Stores hot data like live leaderboards and session timers in RAM for sub-millisecond read latency and reduced disk I/O.'
      },
      {
        title: 'Document NoSQL Stores',
        detail: 'Store schema-flexible JSON/BSON documents, allowing polymorphic question types (code, formulas, rubrics) to coexist without rigid table alterations.'
      }
    ]
  },
  'quiz-acid-trans': {
    subject: 'Distributed Systems & Architecture',
    points: [
      {
        title: 'ACID Atomicity',
        detail: 'Guarantees all-or-nothing execution: if any step during quiz grading or ledger logging fails, the entire transaction rolls back cleanly.'
      },
      {
        title: 'Isolation Anomalies (Dirty Read)',
        detail: 'A Dirty Read occurs when Transaction T1 reads uncommitted data written by T2, and T2 later rolls back.'
      },
      {
        title: 'Two-Phase Commit (2PC)',
        detail: 'Coordinates distributed commits across multiple nodes in two phases (Prepare & Commit). If any node votes ABORT, the coordinator issues a global ROLLBACK.'
      }
    ]
  },
  'quiz-dist-cache': {
    subject: 'Distributed Systems & Architecture',
    points: [
      {
        title: 'CAP Theorem',
        detail: 'During a network partition (P), a distributed system must choose between Consistency (C) and Availability (A).'
      },
      {
        title: 'LRU Eviction Policy',
        detail: 'Least Recently Used (LRU) evicts the cached key that has been unused for the longest time when memory reaches capacity.'
      },
      {
        title: 'Time-To-Live (TTL)',
        detail: 'Assigning a TTL automatically expires stale keys (like active quiz sessions) after a fixed duration, bounding memory usage.'
      }
    ]
  },
  'quiz-app-sec': {
    subject: 'Information Security & Cryptography',
    points: [
      {
        title: 'HMAC-SHA256 Integrity',
        detail: 'Generates a cryptographic signature over quiz payloads using a secret key so any tampering with answers or scores is detected immediately.'
      },
      {
        title: 'bcrypt Password Hashing',
        detail: 'Uses automatic per-user cryptographic salts and an adjustable work factor to protect passwords against rainbow tables and brute-force attacks.'
      },
      {
        title: 'Prepared Statements',
        detail: 'Separates SQL code from user-supplied values, neutralizing injection payloads like "\' OR \'1\'=\'1".'
      }
    ]
  },
  'quiz-sec-auth': {
    subject: 'Information Security & Cryptography',
    points: [
      {
        title: 'JSON Web Tokens (JWT)',
        detail: 'Consist of Header.Payload.Signature, enabling stateless, tamper-evident user authentication.'
      },
      {
        title: 'Backend RBAC Enforcement',
        detail: 'Role-Based Access Control must be enforced on server API routes (returning 403 Forbidden), not just by hiding UI buttons.'
      },
      {
        title: 'NoSQL Proctoring Telemetry',
        detail: 'Semi-structured events like tab-focus changes and timestamps are logged to a NoSQL audit store without modifying relational schemas.'
      }
    ]
  },
  'quiz-cloud-storage': {
    subject: 'Cloud Computing & Microservices',
    points: [
      {
        title: 'Presigned URLs',
        detail: 'Provide temporary, cryptographically signed access to private cloud objects (such as student certificates) without making buckets public.'
      },
      {
        title: 'Multi-Region Replication',
        detail: 'Automatically copies backups across geographically separated regions to protect against regional data center outages.'
      },
      {
        title: 'Backup Integrity (SHA-256)',
        detail: 'Comparing downloaded backup snapshots against stored SHA-256 manifest checksums ensures bit-level integrity.'
      }
    ]
  },
  'quiz-cloud-micro': {
    subject: 'Cloud Computing & Microservices',
    points: [
      {
        title: 'Content Delivery Network (CDN)',
        detail: 'Caches static assets at edge locations closer to students worldwide, reducing latency.'
      },
      {
        title: 'Horizontal Auto-Scaling',
        detail: 'Adds stateless API instances behind a load balancer to handle sudden exam traffic spikes.'
      },
      {
        title: 'API Gateway',
        detail: 'Centralizes request routing, JWT authentication, and rate limiting before requests reach backend microservices.'
      }
    ]
  }
};

export default function ConceptsModal({ quiz, onClose, onStartQuiz }) {
  if (!quiz) return null;

  const conceptData = QUIZ_CONCEPTS[quiz.id] || {
    subject: quiz.category_name,
    points: [
      {
        title: quiz.title,
        detail: quiz.description || 'Review the core principles of this topic before starting the assessment.'
      }
    ]
  };

  return (
    <div style={{
      position: 'fixed',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      background: 'rgba(0, 0, 0, 0.82)',
      backdropFilter: 'blur(8px)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 100,
      padding: '20px'
    }}>
      <div className="glass-card" style={{
        maxWidth: '640px',
        width: '100%',
        maxHeight: '90vh',
        overflowY: 'auto',
        padding: '28px',
        background: '#090d16',
        border: '1px solid rgba(56, 189, 248, 0.35)'
      }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '12px', marginBottom: '18px' }}>
          <div>
            <span className="badge badge-blue" style={{ fontSize: '0.68rem', marginBottom: '8px' }}>
              {conceptData.subject}
            </span>
            <h3 style={{ fontSize: '1.25rem', fontWeight: 700, color: '#f8fafc', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <BookOpen size={20} color="#38bdf8" /> {quiz.title}
            </h3>
          </div>
          <button
            onClick={onClose}
            style={{ background: 'transparent', border: 'none', color: '#94a3b8', cursor: 'pointer' }}
          >
            <X size={20} />
          </button>
        </div>

        <div style={{ fontSize: '0.82rem', color: '#94a3b8', marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '6px' }}>
          <Sparkles size={14} color="#c084fc" /> Quick Concept Review before taking the quiz:
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginBottom: '24px' }}>
          {conceptData.points.map((pt, idx) => (
            <div key={idx} style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '10px', padding: '14px 16px' }}>
              <div style={{ fontWeight: 700, fontSize: '0.92rem', color: '#38bdf8', marginBottom: '4px' }}>
                {idx + 1}. {pt.title}
              </div>
              <div style={{ fontSize: '0.84rem', color: '#cbd5e1', lineHeight: 1.55 }}>
                {pt.detail}
              </div>
            </div>
          ))}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '10px' }}>
          <button onClick={onClose} className="btn btn-secondary">
            Close
          </button>
          <button
            onClick={() => {
              onClose();
              onStartQuiz(quiz.id);
            }}
            className="btn btn-primary"
          >
            Start Assessment <ArrowRight size={16} />
          </button>
        </div>
      </div>
    </div>
  );
}
