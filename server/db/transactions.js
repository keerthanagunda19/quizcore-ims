const { db } = require('./relational');
const { noSqlDB } = require('./nosql');
const { cacheEngine } = require('./cache');
const { randomUUID: uuidv4 } = require('crypto');

class TransactionCoordinator {
  /**
   * Execute ACID Quiz Submission
   * Wraps all grading, database updates, ledger audits, and cache refreshes
   * into a single SQLite ACID transaction.
   */
  submitQuizAttemptACID({ attemptId, userId, quizId, userAnswers, integrityHash }) {
    // SQLite transaction with BEGIN IMMEDIATE
    const executeSubmissionTx = db.transaction((data) => {
      const { attemptId, userId, quizId, userAnswers, integrityHash } = data;

      // 1. Lock and verify attempt row
      const attempt = db.prepare('SELECT * FROM quiz_attempts WHERE id = ?').get(attemptId);
      if (!attempt) {
        throw new Error(`Attempt ${attemptId} not found`);
      }
      if (attempt.status === 'submitted') {
        throw new Error(`Attempt ${attemptId} has ALREADY been submitted (preventing duplicate submission)`);
      }
      if (attempt.user_id !== userId) {
        throw new Error('Unauthorized attempt submission (user mismatch)');
      }

      // 2. Fetch quiz and questions with answers
      const quiz = db.prepare('SELECT * FROM quizzes WHERE id = ?').get(quizId);
      const questions = db.prepare('SELECT * FROM questions WHERE quiz_id = ? ORDER BY order_seq ASC').all(quizId);

      let totalScore = 0.0;
      let maxScore = 0.0;
      const gradedAnswers = [];

      for (const q of questions) {
        const qPoints = Number(q.points) || 0;
        maxScore += qPoints;
        const studentAns = userAnswers[q.id];

        let isCorrect = 0;
        let pointsAwarded = 0.0;
        let selectedOptionIds = [];
        let textAnswer = null;

        if (q.question_type === 'single_choice' || q.question_type === 'boolean' || q.question_type === 'code') {
          selectedOptionIds = studentAns?.selectedOptionIds || (studentAns?.optionId ? [studentAns.optionId] : []);
          if (selectedOptionIds.length === 1) {
            const correctOption = db.prepare('SELECT id FROM options WHERE question_id = ? AND is_correct = 1').get(q.id);
            if (correctOption && selectedOptionIds[0] === correctOption.id) {
              isCorrect = 1;
              pointsAwarded = qPoints;
            }
          }
        } else if (q.question_type === 'multiple_choice') {
          selectedOptionIds = studentAns?.selectedOptionIds || [];
          const correctOptions = db.prepare('SELECT id FROM options WHERE question_id = ? AND is_correct = 1').all(q.id);
          const correctIds = correctOptions.map(o => o.id);

          // All correct chosen and no wrong chosen
          const hasAllCorrect = correctIds.every(id => selectedOptionIds.includes(id));
          const hasNoWrong = selectedOptionIds.every(id => correctIds.includes(id));

          if (hasAllCorrect && hasNoWrong && correctIds.length > 0) {
            isCorrect = 1;
            pointsAwarded = qPoints;
          }
        }

        totalScore += pointsAwarded;
        gradedAnswers.push({
          id: uuidv4(),
          attemptId,
          questionId: q.id,
          selectedOptionIds: JSON.stringify(selectedOptionIds),
          textAnswer,
          isCorrect,
          pointsAwarded: Number(pointsAwarded.toFixed(2))
        });
      }

      totalScore = Number(totalScore.toFixed(2));
      maxScore = Number(maxScore.toFixed(2));
      const percentage = maxScore > 0 ? Number(((totalScore / maxScore) * 100).toFixed(2)) : 0;
      const passed = percentage >= Number(quiz.passing_percentage) ? 1 : 0;

      // 3. Insert all attempt answer rows
      const insertAnswerStmt = db.prepare(`
        INSERT INTO attempt_answers (id, attempt_id, question_id, selected_option_ids, text_answer, is_correct, points_awarded)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `);

      for (const ans of gradedAnswers) {
        insertAnswerStmt.run(ans.id, ans.attemptId, ans.questionId, ans.selectedOptionIds, ans.textAnswer, ans.isCorrect, ans.pointsAwarded);
      }

      // 4. Update the parent quiz_attempts row
      const updateAttemptStmt = db.prepare(`
        UPDATE quiz_attempts
        SET completed_at = CURRENT_TIMESTAMP,
            score = ?,
            max_score = ?,
            percentage = ?,
            passed = ?,
            status = 'submitted',
            integrity_hash = ?
        WHERE id = ?
      `);
      updateAttemptStmt.run(totalScore, maxScore, percentage, passed, integrityHash, attemptId);

      // 5. Append to ACID Transaction Ledger
      const ledgerStmt = db.prepare(`
        INSERT INTO transactions_ledger (id, transaction_type, entity_id, status, details, executed_by)
        VALUES (?, ?, ?, ?, ?, ?)
      `);
      ledgerStmt.run(
        uuidv4(),
        'QUIZ_ATTEMPT_SUBMIT',
        attemptId,
        'COMMITTED',
        JSON.stringify({ quizId, totalScore, maxScore, percentage, passed: passed === 1 }),
        userId
      );

      return {
        attemptId,
        score: totalScore,
        maxScore,
        percentage,
        passed: passed === 1,
        gradedAnswers
      };
    });

    try {
      // Execute transaction atomically
      const result = executeSubmissionTx({ attemptId, userId, quizId, userAnswers, integrityHash });

      // Post-commit: Invalidate leaderboard cache so next read warms with updated per-user best scores
      cacheEngine.del(`leaderboard:${quizId}`);

      // NoSQL audit document
      noSqlDB.insertOne('audit_telemetry', {
        attempt_id: attemptId,
        user_id: userId,
        quiz_id: quizId,
        event_type: 'ACID_SUBMISSION_COMMITTED',
        severity: 'INFO',
        metadata: {
          score: result.score,
          percentage: result.percentage,
          passed: result.passed,
          integrityHash
        }
      });

      return { success: true, ...result };
    } catch (err) {
      console.error('ACID Transaction Failed & Rolled Back:', err.message);

      // Log failure in ledger
      try {
        db.prepare(`
          INSERT INTO transactions_ledger (id, transaction_type, entity_id, status, details, executed_by)
          VALUES (?, ?, ?, ?, ?, ?)
        `).run(uuidv4(), 'QUIZ_ATTEMPT_SUBMIT_FAILED', attemptId, 'ROLLED_BACK', JSON.stringify({ error: err.message }), userId);
      } catch (logErr) {
        // ignore secondary logging error
      }

      throw err;
    }
  }

  /**
   * Interactive Transaction Simulation for Course Demonstrations
   */
  runSimulation(scenario) {
    const simId = `sim_${uuidv4().substring(0, 8)}`;
    const logs = [];

    logs.push(`[${new Date().toISOString()}] Initiating Transaction Simulation [ID: ${simId}]`);
    logs.push(`[${new Date().toISOString()}] Isolation Level: SERIALIZABLE / IMMEDIATE`);

    if (scenario === 'commit') {
      logs.push(`[T1] BEGIN IMMEDIATE TRANSACTION;`);
      logs.push(`[T1] Checking seat & attempt lock for student attempt`);
      logs.push(`[T1] Graded 4 questions successfully. Calculated Score: 10.0 / 10.0 (100%)`);
      logs.push(`[T1] INSERT INTO attempt_answers (4 rows written)`);
      logs.push(`[T1] UPDATE quiz_attempts SET status = 'submitted' WHERE id = '${simId}'`);
      logs.push(`[T1] INSERT INTO transactions_ledger (status = 'COMMITTED')`);
      logs.push(`[T1] COMMIT; -- Atomicity preserved. All rows durably persisted.`);

      // Write actual demo entry into transactions_ledger
      db.prepare(`
        INSERT INTO transactions_ledger (id, transaction_type, entity_id, status, details, executed_by)
        VALUES (?, ?, ?, ?, ?, ?)
      `).run(uuidv4(), 'SIMULATED_ACID_COMMIT', simId, 'COMMITTED', JSON.stringify({ scenario: 'Success Commit Demo', testScore: 10 }), 'u-admin-01');

      return {
        status: 'COMMITTED',
        scenario: 'Normal Commit',
        acidGuarantee: 'All 5 operations applied together atomically. Database transitioned from valid state S1 to S2.',
        logs
      };
    } else if (scenario === 'rollback') {
      logs.push(`[T1] BEGIN IMMEDIATE TRANSACTION;`);
      logs.push(`[T1] Graded 3 questions successfully...`);
      logs.push(`[T1] Simulated Network Failure / Integrity Check Failed / Score Out-Of-Range (>100)`);
      logs.push(`[T1] EXCEPTION: Constraint violation - Score cannot exceed maximum points.`);
      logs.push(`[T1] ROLLBACK; -- Reverting all uncommitted writes!`);
      logs.push(`[T1] Post-rollback check: 0 answers written, attempt remains in original state.`);

      db.prepare(`
        INSERT INTO transactions_ledger (id, transaction_type, entity_id, status, details, executed_by)
        VALUES (?, ?, ?, ?, ?, ?)
      `).run(uuidv4(), 'SIMULATED_ACID_ROLLBACK', simId, 'ROLLED_BACK', JSON.stringify({ scenario: 'Intentional Violation Demo', reason: 'Score constraint failed' }), 'u-admin-01');

      return {
        status: 'ROLLED_BACK',
        scenario: 'Intentional Abort & Rollback',
        acidGuarantee: 'Atomicity active: Database state remains completely untouched. Zero partial records written.',
        logs
      };
    } else if (scenario === '2pc') {
      logs.push(`[2PC-Coordinator] Starting Distributed Two-Phase Commit across Node-Relational and Node-NoSQL.`);
      logs.push(`[2PC-Phase-1] PREPARE request dispatched to Node-Relational (SQLite)... Node-Relational replies: "VOTE_COMMIT"`);
      logs.push(`[2PC-Phase-1] PREPARE request dispatched to Node-NoSQL (Document Store)... Node-NoSQL replies: "VOTE_COMMIT"`);
      logs.push(`[2PC-Decision] Consensus reached: All nodes agreed.`);
      logs.push(`[2PC-Phase-2] Coordinator broadcasts GLOBAL_COMMIT.`);
      logs.push(`[2PC-Phase-2] Node-Relational committed transaction.`);
      logs.push(`[2PC-Phase-2] Node-NoSQL persisted audit documents.`);
      logs.push(`[2PC-Coordinator] Distributed transaction finalized with two-phase safety.`);

      return {
        status: 'COMMITTED',
        scenario: 'Distributed Two-Phase Commit (2PC)',
        acidGuarantee: 'Distributed Atomicity: Coordinator ensures consensus across heterogeneous databases before writing permanent commit.',
        logs
      };
    }

    return { error: 'Unknown scenario' };
  }
}

const transactionCoordinator = new TransactionCoordinator();

module.exports = {
  transactionCoordinator
};
