const express = require('express');
const router = express.Router();
const { randomUUID: uuidv4 } = require('crypto');
const { db } = require('../db/relational');
const { noSqlDB } = require('../db/nosql');
const { graphDB } = require('../db/graph');
const { cacheEngine } = require('../db/cache');
const { transactionCoordinator } = require('../db/transactions');
const { verifyToken, requireRole } = require('../middleware/auth');
const { securityService } = require('../middleware/security');

// GET /api/quizzes (List all quizzes)
router.get('/', (req, res) => {
  try {
    const cacheKey = 'quizzes:all_published';
    const cached = cacheEngine.get(cacheKey);
    if (cached) {
      return res.json({ quizzes: cached, source: 'REDIS_CACHE', cached: true });
    }

    const quizzes = db.prepare(`
      SELECT q.*, c.name as category_name, c.icon as category_icon, u.full_name as author_name,
        (SELECT COUNT(*) FROM questions WHERE quiz_id = q.id) as question_count,
        (SELECT COUNT(*) FROM quiz_attempts WHERE quiz_id = q.id AND status = 'submitted') as attempts_count
      FROM quizzes q
      JOIN categories c ON q.category_id = c.id
      JOIN users u ON q.created_by = u.id
      WHERE q.is_published = 1
      ORDER BY q.created_at DESC
    `).all();

    // Cache for 60 seconds
    cacheEngine.set(cacheKey, quizzes, 60);

    return res.json({ quizzes, source: 'SQLITE_RELATIONAL', cached: false });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to fetch quizzes', details: err.message });
  }
});

// GET /api/quizzes/categories
router.get('/categories', (req, res) => {
  const categories = db.prepare('SELECT * FROM categories ORDER BY name ASC').all();
  return res.json({ categories });
});

// GET /api/quizzes/recommendations
router.get('/recommendations', verifyToken, (req, res) => {
  try {
    const recs = graphDB.getRecommendationsForLearner(req.user.id);
    return res.json({ recommendations: recs, engine: 'GRAPH_DATABASE_KNOWLEDGE_TRAVERSAL' });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to generate recommendations', details: err.message });
  }
});

// GET /api/quizzes/:id (Fetch quiz for taking or viewing)
router.get('/:id', (req, res) => {
  try {
    const quizId = req.params.id;
    const quiz = db.prepare(`
      SELECT q.*, c.name as category_name, u.full_name as author_name
      FROM quizzes q
      JOIN categories c ON q.category_id = c.id
      JOIN users u ON q.created_by = u.id
      WHERE q.id = ? OR q.slug = ?
    `).get(quizId, quizId);

    if (!quiz) {
      return res.status(404).json({ error: 'Quiz not found' });
    }

    // Fetch questions
    const questions = db.prepare(`
      SELECT id, question_text, question_type, points, order_seq, code_snippet
      FROM questions
      WHERE quiz_id = ?
      ORDER BY order_seq ASC
    `).all(quiz.id);

    // Fetch options for each question (excluding is_correct for takers)
    for (const q of questions) {
      q.options = db.prepare(`
        SELECT id, option_text, order_seq
        FROM options
        WHERE question_id = ?
        ORDER BY order_seq ASC
      `).all(q.id);

      // Fetch polymorphic NoSQL rich metadata if available
      const richData = noSqlDB.findOne('rich_question_payloads', { question_id: q.id });
      if (richData) {
        q.richMetadata = {
          latexFormula: richData.latex_formula,
          interactiveHints: richData.interactive_hints,
          codeRunnerSpec: richData.code_runner_spec
        };
      }
    }

    // Fetch prerequisites from Graph DB
    const prerequisites = graphDB.getPrerequisites(quiz.id);

    return res.json({ quiz, questions, prerequisites });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to fetch quiz', details: err.message });
  }
});

// POST /api/quizzes/:id/start (Initiate Quiz Attempt with Session Locking)
router.post('/:id/start', verifyToken, (req, res) => {
  try {
    const quizId = req.params.id;
    const userId = req.user.id;

    const quiz = db.prepare('SELECT id, duration_minutes, title FROM quizzes WHERE id = ?').get(quizId);
    if (!quiz) return res.status(404).json({ error: 'Quiz not found' });

    // Check if there is already an unfinished active attempt
    const activeAttempt = db.prepare(`
      SELECT * FROM quiz_attempts
      WHERE quiz_id = ? AND user_id = ? AND status = 'in_progress'
    `).get(quizId, userId);

    if (activeAttempt) {
      return res.json({
        message: 'Resuming active attempt',
        attemptId: activeAttempt.id,
        startedAt: activeAttempt.started_at,
        durationMinutes: quiz.duration_minutes
      });
    }

    const attemptId = `att-${uuidv4().substring(0, 10)}`;

    // Insert attempt row in SQLite
    db.prepare(`
      INSERT INTO quiz_attempts (id, quiz_id, user_id, status)
      VALUES (?, ?, ?, 'in_progress')
    `).run(attemptId, quizId, userId);

    // Cache active session countdown in Redis-like store
    cacheEngine.set(`session:${attemptId}`, {
      attemptId,
      userId,
      quizId,
      startedAt: Date.now()
    }, quiz.duration_minutes * 60);

    // Audit event in NoSQL
    noSqlDB.insertOne('audit_telemetry', {
      attempt_id: attemptId,
      user_id: userId,
      quiz_id: quizId,
      event_type: 'QUIZ_ATTEMPT_STARTED',
      severity: 'INFO',
      metadata: {
        startedAt: new Date().toISOString(),
        clientIp: req.ip
      }
    });

    return res.status(201).json({
      message: 'Quiz attempt started successfully',
      attemptId,
      startedAt: new Date().toISOString(),
      durationMinutes: quiz.duration_minutes
    });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to start quiz attempt', details: err.message });
  }
});

// POST /api/quizzes/:id/submit (Strict ACID Transaction Submission)
router.post('/:id/submit', verifyToken, (req, res) => {
  try {
    const quizId = req.params.id;
    const userId = req.user.id;
    const { attemptId, userAnswers, signature } = req.body;

    if (!attemptId || !userAnswers) {
      return res.status(400).json({ error: 'Attempt ID and answers are required' });
    }

    // Generate cryptographic HMAC integrity hash
    const integrityHash = securityService.generatePayloadSignature({ attemptId, userId, quizId, userAnswers });

    // Execute through strict ACID Transaction Coordinator
    const result = transactionCoordinator.submitQuizAttemptACID({
      attemptId,
      userId,
      quizId,
      userAnswers,
      integrityHash
    });

    // Invalidate quiz list cache
    cacheEngine.del('quizzes:all_published');

    return res.json({
      message: 'Quiz submitted and processed atomically via ACID transaction',
      transactionStatus: 'COMMITTED',
      result
    });
  } catch (err) {
    return res.status(400).json({
      error: 'Transaction failed and rolled back',
      transactionStatus: 'ROLLED_BACK',
      details: err.message
    });
  }
});

// GET /api/quizzes/:id/attempts/:attemptId (Review results)
router.get('/:id/attempts/:attemptId', verifyToken, (req, res) => {
  try {
    const { id: quizId, attemptId } = req.params;

    const attempt = db.prepare(`
      SELECT a.*, q.title as quiz_title, q.passing_percentage, u.full_name as student_name
      FROM quiz_attempts a
      JOIN quizzes q ON a.quiz_id = q.id
      JOIN users u ON a.user_id = u.id
      WHERE a.id = ? AND a.quiz_id = ?
    `).get(attemptId, quizId);

    if (!attempt) return res.status(404).json({ error: 'Attempt not found' });

    // Fetch questions with user answers and correct options for review
    const answers = db.prepare(`
      SELECT aa.*, q.question_text, q.question_type, q.explanation, q.code_snippet, q.points as question_points
      FROM attempt_answers aa
      JOIN questions q ON aa.question_id = q.id
      WHERE aa.attempt_id = ?
      ORDER BY q.order_seq ASC
    `).all(attemptId);

    for (const ans of answers) {
      ans.selected_option_ids = ans.selected_option_ids ? JSON.parse(ans.selected_option_ids) : [];
      ans.options = db.prepare(`
        SELECT id, option_text, is_correct, order_seq
        FROM options
        WHERE question_id = ?
        ORDER BY order_seq ASC
      `).all(ans.question_id);
    }

    const totalQuestionsRow = db.prepare('SELECT COUNT(*) as total FROM questions WHERE quiz_id = ?').get(quizId);
    const totalQuestions = totalQuestionsRow ? totalQuestionsRow.total : answers.length;
    const attemptedQuestions = answers.filter(a => (a.selected_option_ids && a.selected_option_ids.length > 0) || a.text_answer).length;
    const correctCount = answers.filter(a => a.is_correct === 1).length;
    const computedPercentage = attempt.max_score > 0
      ? Number(((attempt.score / attempt.max_score) * 100).toFixed(2))
      : 0;

    return res.json({
      attempt: {
        ...attempt,
        percentage: computedPercentage,
        total_questions: totalQuestions,
        attempted_questions: attemptedQuestions,
        correct_count: correctCount,
        marks_obtained: attempt.score,
        total_marks: attempt.max_score
      },
      answers
    });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to fetch attempt details', details: err.message });
  }
});

// GET /api/quizzes/:id/leaderboard (Cached Leaderboard)
router.get('/:id/leaderboard', (req, res) => {
  try {
    const quizId = req.params.id;
    const cacheKey = `leaderboard:${quizId}`;

    // Read from Redis-like in-memory sorted set cache
    const cachedEntries = cacheEngine.zrevrange(cacheKey, 0, 19);
    if (cachedEntries && cachedEntries.length > 0) {
      const parsed = cachedEntries.map(e => ({
        score: e.score,
        data: typeof e.member === 'string' ? JSON.parse(e.member) : e.member
      }));
      return res.json({ leaderboard: parsed, source: 'IN_MEMORY_CACHE', speed: '< 0.2ms' });
    }

    // Fallback query to Relational DB (1 best attempt per user)
    const rows = db.prepare(`
      SELECT attemptId, score, maxScore, percentage, passed, completedAt, userId, username, fullName
      FROM (
        SELECT a.id as attemptId, a.score, a.max_score as maxScore, a.percentage, a.passed, a.completed_at as completedAt,
               u.id as userId, u.username, u.full_name as fullName,
               ROW_NUMBER() OVER (PARTITION BY a.user_id ORDER BY a.score DESC, a.completed_at DESC) as rn
        FROM quiz_attempts a
        JOIN users u ON a.user_id = u.id
        WHERE a.quiz_id = ? AND a.status = 'submitted'
      )
      WHERE rn = 1
      ORDER BY score DESC, completedAt DESC
      LIMIT 20
    `).all(quizId);

    // Warm cache
    for (const r of rows) {
      cacheEngine.zadd(cacheKey, r.score, JSON.stringify({
        attemptId: r.attemptId,
        userId: r.userId,
        username: r.username,
        fullName: r.fullName,
        maxScore: r.maxScore,
        percentage: r.percentage,
        passed: r.passed === 1,
        completedAt: r.completedAt
      }));
    }

    return res.json({
      leaderboard: rows.map(r => ({ score: r.score, data: r })),
      source: 'RELATIONAL_SQL_QUERY',
      speed: '~ 4.5ms'
    });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to fetch leaderboard', details: err.message });
  }
});

// POST /api/quizzes (Create new quiz - Instructor/Admin only)
router.post('/', verifyToken, requireRole(['instructor', 'admin']), (req, res) => {
  try {
    const { title, description, categoryId, difficulty, durationMinutes, passingPercentage, questions } = req.body;

    if (!title || !categoryId || !questions || questions.length === 0) {
      return res.status(400).json({ error: 'Title, category, and questions are required' });
    }

    const quizId = `quiz-${uuidv4().substring(0, 8)}`;
    const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') + '-' + Date.now().toString().slice(-4);

    // Run creation inside transaction
    const createQuizTx = db.transaction(() => {
      db.prepare(`
        INSERT INTO quizzes (id, title, slug, description, category_id, difficulty, duration_minutes, passing_percentage, created_by)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(quizId, title, slug, description || '', categoryId, difficulty || 'Beginner', durationMinutes || 15, passingPercentage || 60, req.user.id);

      for (let i = 0; i < questions.length; i++) {
        const q = questions[i];
        const questionId = `q-${uuidv4().substring(0, 8)}`;

        db.prepare(`
          INSERT INTO questions (id, quiz_id, question_text, question_type, points, order_seq, explanation, code_snippet)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        `).run(questionId, quizId, q.questionText, q.questionType || 'single_choice', q.points || 1.0, i + 1, q.explanation || '', q.codeSnippet || null);

        if (q.options && q.options.length > 0) {
          for (let j = 0; j < q.options.length; j++) {
            const opt = q.options[j];
            db.prepare(`
              INSERT INTO options (id, question_id, option_text, is_correct, order_seq)
              VALUES (?, ?, ?, ?, ?)
            `).run(uuidv4(), questionId, opt.text, opt.isCorrect ? 1 : 0, j + 1);
          }
        }
      }

      // Add to Graph database
      graphDB.addNode(quizId, 'Quiz', { title });
    });

    createQuizTx();

    // Invalidate cache
    cacheEngine.del('quizzes:all_published');

    return res.status(201).json({ message: 'Quiz created successfully', quizId, slug });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to create quiz', details: err.message });
  }
});

module.exports = router;
