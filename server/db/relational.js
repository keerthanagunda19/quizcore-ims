const initSqlJs = require('sql.js/dist/sql-wasm-inline.js');
const path = require('path');
const fs = require('fs');
const bcrypt = require('bcryptjs');
const { randomUUID: uuidv4 } = require('crypto');

const IS_SERVERLESS = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);
const DATA_DIR = IS_SERVERLESS ? '/tmp/quiz-data' : path.join(__dirname, '..', 'data');
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}
const DB_PATH = path.join(DATA_DIR, 'quiz_system.db');

let sqlDb = null;
let txDepth = 0;
let initPromise = null;

function saveToDisk() {
  if (!sqlDb || txDepth > 0) return;
  try {
    const data = sqlDb.export();
    fs.writeFileSync(DB_PATH, Buffer.from(data));
  } catch (err) {
    console.error('Error persisting SQLite database:', err.message);
  }
}

function normalizeParams(params) {
  return params.map(p => (p === undefined ? null : p));
}

const db = {
  pragma(statement) {
    if (!sqlDb) return;
    if (/journal_mode/i.test(statement)) return;
    sqlDb.run(`PRAGMA ${statement};`);
  },
  exec(sql) {
    if (!sqlDb) throw new Error('Database not initialized');
    sqlDb.exec(sql);
    saveToDisk();
  },
  prepare(sql) {
    return {
      get(...params) {
        if (!sqlDb) throw new Error('Database not initialized');
        const stmt = sqlDb.prepare(sql);
        try {
          if (params.length > 0) stmt.bind(normalizeParams(params));
          return stmt.step() ? stmt.getAsObject() : undefined;
        } finally {
          stmt.free();
        }
      },
      all(...params) {
        if (!sqlDb) throw new Error('Database not initialized');
        const stmt = sqlDb.prepare(sql);
        try {
          if (params.length > 0) stmt.bind(normalizeParams(params));
          const rows = [];
          while (stmt.step()) {
            rows.push(stmt.getAsObject());
          }
          return rows;
        } finally {
          stmt.free();
        }
      },
      run(...params) {
        if (!sqlDb) throw new Error('Database not initialized');
        sqlDb.run(sql, normalizeParams(params));
        const changes = sqlDb.getRowsModified();
        saveToDisk();
        return { changes, lastInsertRowid: 0 };
      }
    };
  },
  transaction(fn) {
    return (...args) => {
      if (!sqlDb) throw new Error('Database not initialized');
      const isOuter = txDepth === 0;
      if (isOuter) {
        sqlDb.run('BEGIN TRANSACTION;');
      }
      txDepth++;
      try {
        const result = fn(...args);
        txDepth--;
        if (isOuter) {
          sqlDb.run('COMMIT;');
          saveToDisk();
        }
        return result;
      } catch (err) {
        txDepth--;
        if (isOuter) {
          try {
            sqlDb.run('ROLLBACK;');
          } catch (_) {}
        }
        throw err;
      }
    };
  }
};

function initRelationalDB() {
  if (initPromise) return initPromise;

  initPromise = (async () => {
    const SQL = await initSqlJs();

    if (fs.existsSync(DB_PATH)) {
      const fileBuffer = fs.readFileSync(DB_PATH);
      sqlDb = new SQL.Database(fileBuffer);
    } else {
      sqlDb = new SQL.Database();
    }

    // Enable foreign key integrity
    db.pragma('foreign_keys = ON');

    db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      username TEXT UNIQUE NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('admin', 'instructor', 'student')),
      full_name TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS categories (
      id TEXT PRIMARY KEY,
      name TEXT UNIQUE NOT NULL,
      description TEXT,
      icon TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS quizzes (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      slug TEXT UNIQUE NOT NULL,
      description TEXT,
      category_id TEXT NOT NULL,
      difficulty TEXT NOT NULL CHECK(difficulty IN ('Beginner', 'Intermediate', 'Advanced')),
      duration_minutes INTEGER NOT NULL DEFAULT 15,
      passing_percentage REAL NOT NULL DEFAULT 60.0,
      is_published INTEGER NOT NULL DEFAULT 1,
      created_by TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE RESTRICT,
      FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE RESTRICT
    );

    CREATE TABLE IF NOT EXISTS questions (
      id TEXT PRIMARY KEY,
      quiz_id TEXT NOT NULL,
      question_text TEXT NOT NULL,
      question_type TEXT NOT NULL CHECK(question_type IN ('single_choice', 'multiple_choice', 'boolean', 'code')),
      points REAL NOT NULL DEFAULT 1.0,
      order_seq INTEGER NOT NULL DEFAULT 1,
      explanation TEXT,
      code_snippet TEXT,
      FOREIGN KEY (quiz_id) REFERENCES quizzes(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS options (
      id TEXT PRIMARY KEY,
      question_id TEXT NOT NULL,
      option_text TEXT NOT NULL,
      is_correct INTEGER NOT NULL DEFAULT 0,
      order_seq INTEGER NOT NULL DEFAULT 1,
      FOREIGN KEY (question_id) REFERENCES questions(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS quiz_attempts (
      id TEXT PRIMARY KEY,
      quiz_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      started_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      completed_at DATETIME,
      score REAL DEFAULT 0.0,
      max_score REAL DEFAULT 0.0,
      percentage REAL DEFAULT 0.0,
      passed INTEGER DEFAULT 0,
      status TEXT NOT NULL CHECK(status IN ('in_progress', 'submitted', 'timed_out', 'invalidated')),
      integrity_hash TEXT,
      FOREIGN KEY (quiz_id) REFERENCES quizzes(id) ON DELETE RESTRICT,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE RESTRICT
    );

    CREATE TABLE IF NOT EXISTS attempt_answers (
      id TEXT PRIMARY KEY,
      attempt_id TEXT NOT NULL,
      question_id TEXT NOT NULL,
      selected_option_ids TEXT,
      text_answer TEXT,
      is_correct INTEGER NOT NULL DEFAULT 0,
      points_awarded REAL DEFAULT 0.0,
      FOREIGN KEY (attempt_id) REFERENCES quiz_attempts(id) ON DELETE CASCADE,
      FOREIGN KEY (question_id) REFERENCES questions(id) ON DELETE RESTRICT
    );

    CREATE TABLE IF NOT EXISTS transactions_ledger (
      id TEXT PRIMARY KEY,
      transaction_type TEXT NOT NULL,
      entity_id TEXT NOT NULL,
      status TEXT NOT NULL CHECK(status IN ('COMMITTED', 'ROLLED_BACK', 'PENDING')),
      details TEXT,
      executed_by TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    -- Create Indexes for performance
    CREATE INDEX IF NOT EXISTS idx_quizzes_category ON quizzes(category_id);
    CREATE INDEX IF NOT EXISTS idx_quizzes_slug ON quizzes(slug);
    CREATE INDEX IF NOT EXISTS idx_questions_quiz ON questions(quiz_id);
    CREATE INDEX IF NOT EXISTS idx_options_question ON options(question_id);
    CREATE INDEX IF NOT EXISTS idx_attempts_user_quiz ON quiz_attempts(user_id, quiz_id);
    CREATE INDEX IF NOT EXISTS idx_attempts_status ON quiz_attempts(status);
    CREATE INDEX IF NOT EXISTS idx_attempt_answers_attempt ON attempt_answers(attempt_id);
    CREATE INDEX IF NOT EXISTS idx_ledger_status ON transactions_ledger(status);
  `);

  seedInitialData();
  seedAdditionalQuizzes();
  normalizeQuizContent();
  saveToDisk();
  })();

  return initPromise;
}

function normalizeQuizContent() {
  // Ensure existing databases match the 8 quizzes x 3 questions x 4 options (1 correct) specification
  const tx = db.transaction(() => {
    // 1. Remove q-101-4 from quiz-dbms-101 so it has exactly 3 questions (7 total points)
    const hasQ101_4 = db.prepare('SELECT id FROM questions WHERE id = ?').get('q-101-4');
    if (hasQ101_4) {
      db.prepare('DELETE FROM attempt_answers WHERE question_id = ?').run('q-101-4');
      db.prepare('DELETE FROM questions WHERE id = ?').run('q-101-4');
      // Re-normalize existing submitted attempts for quiz-dbms-101 to max_score = 7
      const attempts = db.prepare("SELECT id, score, max_score FROM quiz_attempts WHERE quiz_id = 'quiz-dbms-101' AND status = 'submitted'").all();
      for (const att of attempts) {
        if (att.max_score === 8) {
          const newScore = Math.min(att.score, 7);
          const newPct = Number(((newScore / 7) * 100).toFixed(2));
          const newPassed = newPct >= 70 ? 1 : 0;
          db.prepare('UPDATE quiz_attempts SET score = ?, max_score = 7, percentage = ?, passed = ? WHERE id = ?')
            .run(newScore, newPct, newPassed, att.id);
        }
      }
    }

    // 2. Ensure q-401-3 exists in quiz-app-sec (so it has 3 questions)
    const hasQ401_3 = db.prepare('SELECT id FROM questions WHERE id = ?').get('q-401-3');
    if (!hasQ401_3) {
      db.prepare(`
        INSERT INTO questions (id, quiz_id, question_text, question_type, points, order_seq, explanation, code_snippet)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        'q-401-3',
        'quiz-app-sec',
        'A student enters "\' OR \'1\'=\'1" into a login form. Which backend practice completely prevents this SQL injection attack?',
        'single_choice',
        2.0,
        3,
        'Parameterized queries (prepared statements) bind user input as literal values rather than executable SQL syntax, neutralizing injection payloads.',
        null
      );
      const insOpt = db.prepare('INSERT INTO options (id, question_id, option_text, is_correct, order_seq) VALUES (?, ?, ?, ?, ?)');
      insOpt.run('opt-401-3a', 'q-401-3', 'Using parameterized queries (prepared statements) for all SQL parameters', 1, 1);
      insOpt.run('opt-401-3b', 'q-401-3', 'Concatenating input strings inside an uppercase SQL query', 0, 2);
      insOpt.run('opt-401-3c', 'q-401-3', 'Storing the login form HTML in a NoSQL document', 0, 3);
      insOpt.run('opt-401-3d', 'q-401-3', 'Disabling HTTPS on the authentication endpoint', 0, 4);
    }

    // 3. Ensure any boolean or multiple_choice questions from earlier seeds are converted to 4-option single_choice with 1 correct answer
    const replacements = [
      {
        id: 'q-201-2',
        quizId: 'quiz-nosql-graph',
        text: 'What is the primary architectural benefit of a Redis-style In-Memory Cache for live quiz leaderboards?',
        type: 'single_choice',
        points: 3.0,
        seq: 2,
        explanation: 'Caching active session countdowns and sorted-set leaderboards in memory avoids disk I/O and delivers sub-millisecond read latency under high concurrency.',
        options: [
          ['Sub-millisecond read latency and reduced disk I/O during high-concurrency lookups', 1],
          ['Permanent replacement of relational foreign key constraints', 0],
          ['Automatic generation of SQLite B-Tree indexes on disk', 0],
          ['Encryption of user passwords without hashing', 0]
        ]
      },
      {
        id: 'q-501-2',
        quizId: 'quiz-cloud-storage',
        text: 'How does Multi-Region (Geo-Redundant) cloud replication protect quiz database backups?',
        type: 'single_choice',
        points: 2.0,
        seq: 2,
        explanation: 'Multi-region replication automatically copies backup objects across geographically separated data centers so data survives a regional outage.',
        options: [
          ['It replicates backup objects across separate geographic regions to survive regional outages', 1],
          ['It deletes old backups every 5 minutes to save local RAM', 0],
          ['It converts relational tables into plain text emails', 0],
          ['It disables AES-256 encryption for faster downloads', 0]
        ]
      },
      {
        id: 'q-501-3',
        quizId: 'quiz-cloud-storage',
        text: 'An instructor wants to verify that a downloaded cloud database snapshot has not been corrupted. Which mechanism should they check?',
        type: 'single_choice',
        points: 2.0,
        seq: 3,
        explanation: 'Comparing the file\'s computed SHA-256 checksum against the stored cloud backup manifest checksum guarantees bit-level integrity.',
        options: [
          ['The SHA-256 cryptographic checksum stored in the backup manifest', 1],
          ['The browser\'s local CSS stylesheet version', 0],
          ['The number of tabs open in the client browser', 0],
          ['The quiz countdown timer duration', 0]
        ]
      },
      {
        id: 'q-502-2',
        quizId: 'quiz-cloud-micro',
        text: 'During final exams, 5,000 students log in simultaneously. Which cloud scaling strategy handles this sudden traffic spike most effectively?',
        type: 'single_choice',
        points: 2.0,
        seq: 2,
        explanation: 'Horizontal auto-scaling spins up additional stateless API instances behind a load balancer to distribute concurrent exam traffic.',
        options: [
          ['Horizontal auto-scaling by adding stateless API instances behind a load balancer', 1],
          ['Shutting down the cache layer during peak hours', 0],
          ['Converting all quiz questions into single large video files', 0],
          ['Removing JWT authentication checks to reduce CPU usage', 0]
        ]
      },
      {
        id: 'q-502-3',
        quizId: 'quiz-cloud-micro',
        text: 'Which key responsibility is handled by an API Gateway in a cloud microservices quiz architecture?',
        type: 'single_choice',
        points: 2.0,
        seq: 3,
        explanation: 'An API Gateway centralizes cross-cutting concerns such as request routing, JWT validation, and rate limiting before forwarding traffic to microservices.',
        options: [
          ['Centralized request routing, JWT validation, and rate limiting', 1],
          ['Physical hard-drive partitioning on client laptops', 0],
          ['Writing SQLite triggers directly inside CSS files', 0],
          ['Replacing all NoSQL audit logs with browser alerts', 0]
        ]
      },
      {
        id: 'q-601-3',
        quizId: 'quiz-dist-cache',
        text: 'Why is a Time-To-Live (TTL) assigned to active quiz session keys in a distributed in-memory cache?',
        type: 'single_choice',
        points: 2.0,
        seq: 3,
        explanation: 'TTL automatically expires keys after a set duration, preventing stale session data from accumulating and bounding memory usage.',
        options: [
          ['To automatically expire stale keys and bound memory consumption', 1],
          ['To permanently lock the SQLite database against all writes', 0],
          ['To double the network latency on leaderboard queries', 0],
          ['To bypass ACID transaction rollbacks', 0]
        ]
      },
      {
        id: 'q-701-3',
        quizId: 'quiz-sec-auth',
        text: 'A student switches browser tabs repeatedly during an online exam. Where should this proctoring telemetry event be stored for flexible auditing?',
        type: 'single_choice',
        points: 2.0,
        seq: 3,
        explanation: 'High-volume, semi-structured proctoring events (tab blur, timestamps, user-agent metadata) fit naturally in a NoSQL audit collection without altering relational schemas.',
        options: [
          ['In a flexible NoSQL audit telemetry collection alongside timestamps and metadata', 1],
          ['Inside the quiz title string in the relational categories table', 0],
          ['In a public unencrypted CDN bucket visible to all students', 0],
          ['Inside the JWT header of every other student', 0]
        ]
      }
    ];

    const updQ = db.prepare('UPDATE questions SET question_text = ?, question_type = ?, points = ?, order_seq = ?, explanation = ? WHERE id = ?');
    const delOpts = db.prepare('DELETE FROM options WHERE question_id = ?');
    const insOpt = db.prepare('INSERT INTO options (id, question_id, option_text, is_correct, order_seq) VALUES (?, ?, ?, ?, ?)');

    for (const r of replacements) {
      const exists = db.prepare('SELECT id, question_type FROM questions WHERE id = ?').get(r.id);
      if (exists) {
        const optCount = db.prepare('SELECT COUNT(*) as c FROM options WHERE question_id = ?').get(r.id).c;
        const correctCount = db.prepare('SELECT COUNT(*) as c FROM options WHERE question_id = ? AND is_correct = 1').get(r.id).c;
        if (exists.question_type !== 'single_choice' || optCount !== 4 || correctCount !== 1) {
          updQ.run(r.text, r.type, r.points, r.seq, r.explanation, r.id);
          delOpts.run(r.id);
          r.options.forEach(([optText, isCorrect], idx) => {
            insOpt.run(`opt-${r.id}-${idx + 1}`, r.id, optText, isCorrect, idx + 1);
          });
        }
      }
    }
  });

  tx();
}

function seedAdditionalQuizzes() {
  const existing = db.prepare('SELECT id FROM quizzes WHERE id = ?').get('quiz-cloud-storage');
  if (existing) return;

  const instructorId = 'u-inst-01';
  const insertQuiz = db.prepare(`
    INSERT OR IGNORE INTO quizzes (id, title, slug, description, category_id, difficulty, duration_minutes, passing_percentage, is_published, created_by)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const insertQuestion = db.prepare(`
    INSERT OR IGNORE INTO questions (id, quiz_id, question_text, question_type, points, order_seq, explanation, code_snippet)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const insertOption = db.prepare(`
    INSERT OR IGNORE INTO options (id, question_id, option_text, is_correct, order_seq)
    VALUES (?, ?, ?, ?, ?)
  `);

  // 1. Cloud Computing Quiz 1
  const qCloud1 = 'quiz-cloud-storage';
  insertQuiz.run(
    qCloud1,
    'Cloud Storage, Object Buckets & Backup Retention',
    'cloud-storage-and-backup-retention',
    'Master S3/GCP object storage, presigned URLs, multi-region replication, and automated database snapshot policies.',
    'cat-cloud',
    'Beginner',
    10,
    60.0,
    1,
    instructorId
  );

  insertQuestion.run('q-501-1', qCloud1, 'What is the primary purpose of a Presigned URL in Cloud Object Storage (e.g., AWS S3 or GCP Storage)?', 'single_choice', 2.0, 1, 'Presigned URLs grant temporary, time-limited access to private objects (like student certificates) using cryptographic signatures without making the entire bucket public.', null);
  insertOption.run('opt-501-1a', 'q-501-1', 'To grant temporary, cryptographically signed access to a private object without exposing credentials', 1, 1);
  insertOption.run('opt-501-1b', 'q-501-1', 'To permanently make all private buckets publicly searchable on the internet', 0, 2);
  insertOption.run('opt-501-1c', 'q-501-1', 'To compress relational SQLite files into ZIP archives', 0, 3);
  insertOption.run('opt-501-1d', 'q-501-1', 'To replace SSL/TLS encryption in transit', 0, 4);

  insertQuestion.run('q-501-2', qCloud1, 'True or False: Multi-Region (Geo-Redundant) replication protects database backups against an entire regional data center outage.', 'boolean', 1.0, 2, 'True. Multi-region replication copies objects across geographically separated regions so data survives regional failures.', null);
  insertOption.run('opt-501-2a', 'q-501-2', 'True', 1, 1);
  insertOption.run('opt-501-2b', 'q-501-2', 'False', 0, 2);

  insertQuestion.run('q-501-3', qCloud1, 'Which practices ensure reliable cloud backup retention for a multi-model quiz database?', 'multiple_choice', 3.0, 3, 'Automated point-in-time snapshots, checksum verification (SHA-256), and lifecycle retention policies ensure backups are intact and cost-effective.', null);
  insertOption.run('opt-501-3a', 'q-501-3', 'Generating cryptographic checksums (SHA-256) to verify backup integrity', 1, 1);
  insertOption.run('opt-501-3b', 'q-501-3', 'Applying automated lifecycle policies (e.g. 30-day retention & cold archival)', 1, 2);
  insertOption.run('opt-501-3c', 'q-501-3', 'Storing the only backup copy on the same local disk as the live database', 0, 3);
  insertOption.run('opt-501-3d', 'q-501-3', 'Disabling encryption at rest to speed up restores', 0, 4);

  // 2. Cloud Computing Quiz 2
  const qCloud2 = 'quiz-cloud-micro';
  insertQuiz.run(
    qCloud2,
    'Serverless Scaling, CDN & Microservices Architecture',
    'serverless-cdn-and-microservices',
    'Explore horizontal auto-scaling, edge CDN caching for media assets, API gateways, and asynchronous event workers.',
    'cat-cloud',
    'Intermediate',
    12,
    65.0,
    1,
    instructorId
  );

  insertQuestion.run('q-502-1', qCloud2, 'How does a Content Delivery Network (CDN) improve quiz media loading times for global students?', 'single_choice', 2.0, 1, 'A CDN caches static assets (images, certificates, videos) at edge nodes geographically closer to the user, reducing round-trip latency.', null);
  insertOption.run('opt-502-1a', 'q-502-1', 'By caching static assets at edge locations geographically closer to students', 1, 1);
  insertOption.run('opt-502-1b', 'q-502-1', 'By running SQLite transactions inside the browser', 0, 2);
  insertOption.run('opt-502-1c', 'q-502-1', 'By disabling HTTPS encryption on media files', 0, 3);
  insertOption.run('opt-502-1d', 'q-502-1', 'By storing all user passwords in browser cookies', 0, 4);

  insertQuestion.run('q-502-2', qCloud2, 'True or False: Horizontal scaling (adding more stateless API instances behind a load balancer) is preferred over vertical scaling for handling sudden exam traffic spikes.', 'boolean', 2.0, 2, 'True. Stateless microservices behind a load balancer can scale out elastically across multiple instances during peak exam hours.', null);
  insertOption.run('opt-502-2a', 'q-502-2', 'True', 1, 1);
  insertOption.run('opt-502-2b', 'q-502-2', 'False', 0, 2);

  insertQuestion.run('q-502-3', qCloud2, 'Which responsibilities belong to an API Gateway in a cloud microservices quiz platform?', 'multiple_choice', 3.0, 3, 'An API Gateway handles request routing, JWT authentication verification, and rate limiting before requests reach backend services.', null);
  insertOption.run('opt-502-3a', 'q-502-3', 'JWT token validation and centralized authentication enforcement', 1, 1);
  insertOption.run('opt-502-3b', 'q-502-3', 'Rate limiting and throttling to protect against brute-force bursts', 1, 2);
  insertOption.run('opt-502-3c', 'q-502-3', 'Direct physical hard-drive sector formatting', 0, 3);
  insertOption.run('opt-502-3d', 'q-502-3', 'Replacing all relational foreign key constraints', 0, 4);

  // 3. Distributed Systems Quiz 2
  const qArch2 = 'quiz-dist-cache';
  insertQuiz.run(
    qArch2,
    'Distributed Caching, Sharding & CAP Theorem',
    'distributed-caching-and-cap-theorem',
    'Test your understanding of CAP theorem trade-offs, consistent hashing, LRU cache eviction, and TTL expiration.',
    'cat-arch',
    'Intermediate',
    12,
    60.0,
    1,
    instructorId
  );

  insertQuestion.run('q-601-1', qArch2, 'According to the CAP Theorem, during a network partition (P), a distributed data store must choose between which two guarantees?', 'single_choice', 2.0, 1, 'When a network partition occurs, a distributed system can either guarantee Consistency (every read receives the most recent write) or Availability (every request receives a non-error response).', null);
  insertOption.run('opt-601-1a', 'q-601-1', 'Consistency (C) or Availability (A)', 1, 1);
  insertOption.run('opt-601-1b', 'q-601-1', 'Atomicity (A) or Durability (D)', 0, 2);
  insertOption.run('opt-601-1c', 'q-601-1', 'Encryption (E) or Compression (C)', 0, 3);
  insertOption.run('opt-601-1d', 'q-601-1', 'Indexing (I) or Normalization (N)', 0, 4);

  insertQuestion.run('q-601-2', qArch2, 'What does an LRU (Least Recently Used) cache eviction policy do when the in-memory cache reaches capacity?', 'single_choice', 2.0, 2, 'LRU tracks access timestamps and evicts the key that has not been accessed for the longest time, keeping hot data in memory.', null);
  insertOption.run('opt-601-2a', 'q-601-2', 'Evicts the cached item that has not been accessed for the longest duration', 1, 1);
  insertOption.run('opt-601-2b', 'q-601-2', 'Deletes the entire relational database on disk', 0, 2);
  insertOption.run('opt-601-2c', 'q-601-2', 'Evicts the most frequently accessed leaderboard key', 0, 3);
  insertOption.run('opt-601-2d', 'q-601-2', 'Disables TTL expiration on all remaining keys', 0, 4);

  insertQuestion.run('q-601-3', qArch2, 'True or False: Setting a Time-To-Live (TTL) on cached quiz session keys prevents stale data from staying in memory indefinitely.', 'boolean', 2.0, 3, 'True. TTL automatically expires keys after a configured duration, bounding memory usage and staleness.', null);
  insertOption.run('opt-601-3a', 'q-601-3', 'True', 1, 1);
  insertOption.run('opt-601-3b', 'q-601-3', 'False', 0, 2);

  // 4. Information Security Quiz 2
  const qSec2 = 'quiz-sec-auth';
  insertQuiz.run(
    qSec2,
    'JWT Authentication, RBAC & Anti-Cheating Controls',
    'jwt-rbac-and-anti-cheating',
    'Assess your knowledge of stateless JWT tokens, Role-Based Access Control (RBAC), and telemetry-based exam proctoring.',
    'cat-sec',
    'Intermediate',
    10,
    60.0,
    1,
    instructorId
  );

  insertQuestion.run('q-701-1', qSec2, 'Which three parts make up a standard JSON Web Token (JWT)?', 'single_choice', 2.0, 1, 'A JWT consists of Header.Payload.Signature, where the signature verifies the token has not been altered.', null);
  insertOption.run('opt-701-1a', 'q-701-1', 'Header, Payload, and Signature', 1, 1);
  insertOption.run('opt-701-1b', 'q-701-1', 'Username, Password, and Salt', 0, 2);
  insertOption.run('opt-701-1c', 'q-701-1', 'SQL Query, Index, and Foreign Key', 0, 3);
  insertOption.run('opt-701-1d', 'q-701-1', 'Bucket, Region, and Manifest', 0, 4);

  insertQuestion.run('q-701-2', qSec2, 'Why should Role-Based Access Control (RBAC) be enforced on the backend API rather than only hiding buttons in the frontend UI?', 'single_choice', 2.0, 2, 'Hiding UI buttons is not security—attackers can send direct HTTP requests to API endpoints. Server-side RBAC middleware blocks unauthorized roles with 403 Forbidden.', null);
  insertOption.run('opt-701-2a', 'q-701-2', 'Because attackers can bypass the UI and call API endpoints directly', 1, 1);
  insertOption.run('opt-701-2b', 'q-701-2', 'Because React cannot render buttons for Admin users', 0, 2);
  insertOption.run('opt-701-2c', 'q-701-2', 'Because backend RBAC speeds up CSS animations', 0, 3);
  insertOption.run('opt-701-2d', 'q-701-2', 'Because JWT tokens are stored in SQLite tables', 0, 4);

  insertQuestion.run('q-701-3', qSec2, 'True or False: Logging tab-switch / window-blur telemetry events to a NoSQL audit collection helps instructors detect suspicious exam behavior without altering relational tables.', 'boolean', 2.0, 3, 'True. Flexible NoSQL audit logs capture high-volume proctoring telemetry events cleanly alongside relational quiz records.', null);
  insertOption.run('opt-701-3a', 'q-701-3', 'True', 1, 1);
  insertOption.run('opt-701-3b', 'q-701-3', 'False', 0, 2);

  console.log('Seeded additional quizzes for Cloud, Distributed Systems, and Security.');
}

function seedInitialData() {
  const userCount = db.prepare('SELECT COUNT(*) as count FROM users').get().count;
  if (userCount > 0) return; // already seeded

  console.log('Seeding Relational Database initial users, categories, quizzes, and questions...');

  const hashPassword = (pw) => bcrypt.hashSync(pw, 10);

  // 1. Seed Users
  const insertUser = db.prepare(`
    INSERT INTO users (id, username, email, password_hash, role, full_name)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  const adminId = 'u-admin-01';
  const instructorId = 'u-inst-01';
  const student1Id = 'u-stud-01';
  const student2Id = 'u-stud-02';

  insertUser.run(adminId, 'admin', 'admin@quizsystem.edu', hashPassword('Admin@123'), 'admin', 'Dr. Sarah Connor (Admin)');
  insertUser.run(instructorId, 'instructor', 'prof.alan@quizsystem.edu', hashPassword('Teacher@123'), 'instructor', 'Prof. Alan Turing');
  insertUser.run(student1Id, 'student', 'alex@student.edu', hashPassword('Student@123'), 'student', 'Alex Mercer');
  insertUser.run(student2Id, 'keerthi', 'keerthi@student.edu', hashPassword('Student@123'), 'student', 'Keerthi S');

  // 2. Seed Categories
  const insertCat = db.prepare(`
    INSERT INTO categories (id, name, description, icon)
    VALUES (?, ?, ?, ?)
  `);

  const catDb = 'cat-db';
  const catArch = 'cat-arch';
  const catSec = 'cat-sec';
  const catCloud = 'cat-cloud';

  insertCat.run(catDb, 'Database Management Systems', 'Relational design, normalization, ACID properties, NoSQL, and Graph databases', 'Database');
  insertCat.run(catArch, 'Distributed Systems & Architecture', 'Caching, transactions, 2PC, partitioning, replication and high availability', 'Server');
  insertCat.run(catSec, 'Information Security & Cryptography', 'Authentication, RBAC, HMAC integrity, SQL injection defense and secure storage', 'ShieldCheck');
  insertCat.run(catCloud, 'Cloud Computing & Microservices', 'Blob storage, asynchronous workers, backup retention, and serverless scaling', 'Cloud');

  // 3. Seed Quizzes
  const insertQuiz = db.prepare(`
    INSERT INTO quizzes (id, title, slug, description, category_id, difficulty, duration_minutes, passing_percentage, is_published, created_by)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const quiz1Id = 'quiz-dbms-101';
  const quiz2Id = 'quiz-nosql-graph';
  const quiz3Id = 'quiz-acid-trans';
  const quiz4Id = 'quiz-app-sec';

  insertQuiz.run(
    quiz1Id,
    'Mastering Relational Databases & Normalization',
    'mastering-relational-databases',
    'Comprehensive test of BCNF, 3NF, Foreign Key integrity, indexing, and join optimization.',
    catDb,
    'Intermediate',
    10,
    70.0,
    1,
    instructorId
  );

  insertQuiz.run(
    quiz2Id,
    'NoSQL, Key-Value Caching & Graph Databases',
    'nosql-caching-and-graph-databases',
    'Evaluate document schemas, Redis cache invalidation, and graph traversal for knowledge graphs.',
    catDb,
    'Advanced',
    12,
    65.0,
    1,
    instructorId
  );

  insertQuiz.run(
    quiz3Id,
    'ACID Transactions & Two-Phase Commit (2PC)',
    'acid-transactions-and-concurrency',
    'Deep dive into transaction isolation levels (Dirty Read, Non-repeatable, Phantom), WAL logging, and distributed 2PC.',
    catArch,
    'Advanced',
    15,
    60.0,
    1,
    instructorId
  );

  insertQuiz.run(
    quiz4Id,
    'Application Security, RBAC & Data Integrity',
    'application-security-and-rbac',
    'Covers SQL injection prevention with parameterized queries, JWT expiration, HMAC integrity signatures, and role-based access control.',
    catSec,
    'Beginner',
    8,
    60.0,
    1,
    instructorId
  );

  // Helper for inserting questions & options
  const insertQuestion = db.prepare(`
    INSERT INTO questions (id, quiz_id, question_text, question_type, points, order_seq, explanation, code_snippet)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const insertOption = db.prepare(`
    INSERT INTO options (id, question_id, option_text, is_correct, order_seq)
    VALUES (?, ?, ?, ?, ?)
  `);

  // Questions for Quiz 1: Relational DB
  const q1_1 = 'q-101-1';
  insertQuestion.run(
    q1_1,
    quiz1Id,
    'Which normal form eliminates transitive dependencies among non-prime attributes?',
    'single_choice',
    2.0,
    1,
    'Third Normal Form (3NF) requires that the relation is in 2NF and no non-prime attribute is transitively dependent on the primary key.',
    null
  );
  insertOption.run(uuidv4(), q1_1, 'First Normal Form (1NF)', 0, 1);
  insertOption.run(uuidv4(), q1_1, 'Second Normal Form (2NF)', 0, 2);
  insertOption.run(uuidv4(), q1_1, 'Third Normal Form (3NF)', 1, 3);
  insertOption.run(uuidv4(), q1_1, 'Boyce-Codd Normal Form (BCNF)', 0, 4);

  const q1_2 = 'q-101-2';
  insertQuestion.run(
    q1_2,
    quiz1Id,
    'Analyze the following SQL query. Why is it vulnerable to SQL Injection?',
    'code',
    3.0,
    2,
    'Direct string concatenation of user input into raw SQL allows attackers to alter query logic with payloads like "\' OR \'1\'=\'1". Parameterized queries or prepared statements must always be used.',
    `const query = "SELECT * FROM users WHERE email = '" + req.body.email + "' AND password = '" + req.body.password + "'";
db.exec(query);`
  );
  insertOption.run(uuidv4(), q1_2, 'It uses string interpolation/concatenation instead of parameterized placeholders', 1, 1);
  insertOption.run(uuidv4(), q1_2, 'The database does not support SELECT queries on email', 0, 2);
  insertOption.run(uuidv4(), q1_2, 'The passwords are not validated using regex before the query', 0, 3);
  insertOption.run(uuidv4(), q1_2, 'It lacks an ORDER BY clause', 0, 4);

  const q1_3 = 'q-101-3';
  insertQuestion.run(
    q1_3,
    quiz1Id,
    'In a relational database, what is the primary purpose of a Foreign Key constraint?',
    'single_choice',
    2.0,
    3,
    'Foreign keys enforce referential integrity between matching columns in two tables, preventing orphan records.',
    null
  );
  insertOption.run(uuidv4(), q1_3, 'To enforce referential integrity between dependent tables', 1, 1);
  insertOption.run(uuidv4(), q1_3, 'To encrypt sensitive data columns at rest', 0, 2);
  insertOption.run(uuidv4(), q1_3, 'To automatically create composite primary keys', 0, 3);
  insertOption.run(uuidv4(), q1_3, 'To enable distributed partitioning across nodes', 0, 4);

  // Questions for Quiz 2: NoSQL, Caching & Graph
  const q2_1 = 'q-201-1';
  insertQuestion.run(
    q2_1,
    quiz2Id,
    'Which scenario is most appropriate for adopting a Graph Database over a traditional Relational schema?',
    'single_choice',
    2.0,
    1,
    'Graph databases excel at navigating interconnected, many-to-many relationship traversals (such as social networks, knowledge graphs, and prerequisite trees) without recursive expensive multi-table JOINs.',
    null
  );
  insertOption.run(uuidv4(), q2_1, 'Modeling prerequisite trees, dependency graphs, and multi-hop concept relationships', 1, 1);
  insertOption.run(uuidv4(), q2_1, 'Storing tabular financial payroll ledger with strict fixed schemas', 0, 2);
  insertOption.run(uuidv4(), q2_1, 'Writing single-record immutable log streams to disk', 0, 3);
  insertOption.run(uuidv4(), q2_1, 'Executing large batch analytical aggregations over millions of rows', 0, 4);

  const q2_2 = 'q-201-2';
  insertQuestion.run(
    q2_2,
    quiz2Id,
    'What is the primary benefit of a Redis-style In-Memory Cache in an Online Quiz System?',
    'multiple_choice',
    3.0,
    2,
    'Caching active session countdowns and global leaderboards in memory reduces disk I/O, minimizes database load during high concurrency, and delivers sub-millisecond responses.',
    null
  );
  insertOption.run(uuidv4(), q2_2, 'Sub-millisecond latency for live leaderboard lookups', 1, 1);
  insertOption.run(uuidv4(), q2_2, 'Drastically reduced read pressure on relational disk storage during mass quiz attempts', 1, 2);
  insertOption.run(uuidv4(), q2_2, 'Automatic replacement of relational ACID transactions', 0, 3);
  insertOption.run(uuidv4(), q2_2, 'Permanent zero-loss archival storage without persistence', 0, 4);

  const q2_3 = 'q-201-3';
  insertQuestion.run(
    q2_3,
    quiz2Id,
    'In a Document NoSQL database (like MongoDB or embedded JSON), how are polymorphic question structures typically stored?',
    'single_choice',
    2.0,
    3,
    'Document databases store schema-free JSON/BSON records where questions with different shapes (e.g. code snippets, audio embeds, multiple answers) can coexist in the same collection without altering table schemas.',
    null
  );
  insertOption.run(uuidv4(), q2_3, 'As flexible JSON documents accommodating diverse attributes per question type', 1, 1);
  insertOption.run(uuidv4(), q2_3, 'As strict static columns with NULL values across 50 unused fields', 0, 2);
  insertOption.run(uuidv4(), q2_3, 'By converting all attributes into comma-delimited strings', 0, 3);
  insertOption.run(uuidv4(), q2_3, 'Through binary serialized machine opcodes', 0, 4);

  // Questions for Quiz 3: ACID Transactions & Concurrency
  const q3_1 = 'q-301-1';
  insertQuestion.run(
    q3_1,
    quiz3Id,
    'In ACID transactions, what does the "A" (Atomicity) property guarantee during a student quiz submission?',
    'single_choice',
    2.0,
    1,
    'Atomicity guarantees "all-or-nothing" execution. If calculating answers, updating score, writing to ledger, or closing the attempt fails halfway, all changes are rolled back to the previous consistent state.',
    null
  );
  insertOption.run(uuidv4(), q3_1, 'All submission steps succeed together or all changes roll back completely', 1, 1);
  insertOption.run(uuidv4(), q3_1, 'The transaction runs asynchronously in the background without locks', 0, 2);
  insertOption.run(uuidv4(), q3_1, 'Data is stored in atomic units of 1 byte each', 0, 3);
  insertOption.run(uuidv4(), q3_1, 'Transactions can be viewed by all concurrent users while executing', 0, 4);

  const q3_2 = 'q-301-2';
  insertQuestion.run(
    q3_2,
    quiz3Id,
    'What problem occurs when Transaction T1 reads uncommitted changes made by Transaction T2, and then T2 executes a ROLLBACK?',
    'single_choice',
    2.0,
    2,
    'This is a Dirty Read. T1 read data that was never committed and subsequently vanished.',
    null
  );
  insertOption.run(uuidv4(), q3_2, 'Dirty Read', 1, 1);
  insertOption.run(uuidv4(), q3_2, 'Non-Repeatable Read', 0, 2);
  insertOption.run(uuidv4(), q3_2, 'Phantom Read', 0, 3);
  insertOption.run(uuidv4(), q3_2, 'Deadlock', 0, 4);

  const q3_3 = 'q-301-3';
  insertQuestion.run(
    q3_3,
    quiz3Id,
    'In a distributed Two-Phase Commit (2PC) protocol, what happens if any participating node responds with "ABORT" during the Prepare phase?',
    'single_choice',
    2.0,
    3,
    'If any participant votes ABORT (or fails to respond), the transaction coordinator issues a global ROLLBACK command to all participants.',
    null
  );
  insertOption.run(uuidv4(), q3_3, 'The coordinator issues a global ROLLBACK to all participants', 1, 1);
  insertOption.run(uuidv4(), q3_3, 'The coordinator commits on the surviving nodes and ignores the failed node', 0, 2);
  insertOption.run(uuidv4(), q3_3, 'The database automatically drops the affected table', 0, 3);
  insertOption.run(uuidv4(), q3_3, 'The transaction is re-executed with zero locks', 0, 4);

  // Questions for Quiz 4: Security
  const q4_1 = 'q-401-1';
  insertQuestion.run(
    q4_1,
    quiz4Id,
    'What role does an HMAC (Hash-Based Message Authentication Code) play in verifying student quiz submission integrity?',
    'single_choice',
    2.0,
    1,
    'An HMAC combines the quiz payload with a server secret key to generate a cryptographic signature. If any answer or timestamp is tampered with in transit, the signature check fails.',
    null
  );
  insertOption.run(uuidv4(), q4_1, 'It guarantees tamper-evident submission by verifying payload cryptographic signature', 1, 1);
  insertOption.run(uuidv4(), q4_1, 'It compresses the quiz answer JSON to save network bandwidth', 0, 2);
  insertOption.run(uuidv4(), q4_1, 'It converts student answers into plain text for display', 0, 3);
  insertOption.run(uuidv4(), q4_1, 'It replaces the need for user passwords', 0, 4);

  const q4_2 = 'q-401-2';
  insertQuestion.run(
    q4_2,
    quiz4Id,
    'Why is bcrypt preferred over raw MD5 or SHA-256 for storing user passwords?',
    'single_choice',
    2.0,
    2,
    'bcrypt incorporates a configurable work factor (computational cost) and automatic salt generation, making brute-force and rainbow table attacks computationally prohibitive.',
    null
  );
  insertOption.run(uuidv4(), q4_2, 'It includes a configurable work factor and automatic salt generation against brute-force', 1, 1);
  insertOption.run(uuidv4(), q4_2, 'It allows reversing the hash back to the original password easily', 0, 2);
  insertOption.run(uuidv4(), q4_2, 'It generates 64-bit integers instead of strings', 0, 3);
  insertOption.run(uuidv4(), q4_2, 'It requires no CPU power to compute', 0, 4);

  const q4_3 = 'q-401-3';
  insertQuestion.run(
    q4_3,
    quiz4Id,
    'A student enters "\' OR \'1\'=\'1" into a login form. Which backend practice completely prevents this SQL injection attack?',
    'single_choice',
    2.0,
    3,
    'Parameterized queries (prepared statements) bind user input as literal values rather than executable SQL syntax, neutralizing injection payloads.',
    null
  );
  insertOption.run(uuidv4(), q4_3, 'Using parameterized queries (prepared statements) for all SQL parameters', 1, 1);
  insertOption.run(uuidv4(), q4_3, 'Concatenating input strings inside an uppercase SQL query', 0, 2);
  insertOption.run(uuidv4(), q4_3, 'Storing the login form HTML in a NoSQL document', 0, 3);
  insertOption.run(uuidv4(), q4_3, 'Disabling HTTPS on the authentication endpoint', 0, 4);

  // Seed completed attempts for leaderboard demonstration
  const attemptSeedId = 'att-seed-01';
  const insertAttempt = db.prepare(`
    INSERT INTO quiz_attempts (id, quiz_id, user_id, started_at, completed_at, score, max_score, percentage, passed, status, integrity_hash)
    VALUES (?, ?, ?, datetime('now', '-2 hours'), datetime('now', '-1 hours'), ?, ?, ?, ?, ?, ?)
  `);
  insertAttempt.run(attemptSeedId, quiz1Id, student1Id, 7.0, 7.0, 100.0, 1, 'submitted', 'hmac_sha256_verified_seed_001');
  insertAttempt.run('att-seed-02', quiz1Id, student2Id, 6.0, 7.0, 85.71, 1, 'submitted', 'hmac_sha256_verified_seed_002');
  insertAttempt.run('att-seed-03', quiz1Id, instructorId, 5.0, 7.0, 71.43, 1, 'submitted', 'hmac_sha256_verified_seed_003');

  // Ledger record
  db.prepare(`
    INSERT INTO transactions_ledger (id, transaction_type, entity_id, status, details, executed_by)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(
    uuidv4(),
    'QUIZ_SUBMIT_COMMIT',
    attemptSeedId,
    'COMMITTED',
    JSON.stringify({ score: 8.0, maxScore: 8.0, percentage: 100.0, passed: true }),
    student1Id
  );

  console.log('Relational Database initialized & seeded successfully.');
}

module.exports = {
  db,
  initRelationalDB
};
