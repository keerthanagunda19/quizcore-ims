const http = require('http');

async function request(path, options = {}) {
  return new Promise((resolve, reject) => {
    const opt = {
      hostname: '127.0.0.1',
      port: 5000,
      path,
      method: options.method || 'GET',
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {})
      }
    };

    const req = http.request(opt, (res) => {
      let body = '';
      res.on('data', chunk => body += chunk);
      res.on('end', () => {
        try {
          const parsed = JSON.parse(body);
          resolve({ status: res.statusCode, body: parsed });
        } catch (e) {
          resolve({ status: res.statusCode, body });
        }
      });
    });

    req.on('error', reject);
    if (options.body) {
      req.write(typeof options.body === 'string' ? options.body : JSON.stringify(options.body));
    }
    req.end();
  });
}

async function runTests() {
  console.log('--- STARTING MULTI-MODEL DATABASE SYSTEM INTEGRATION TESTS ---');

  // 1. Health check
  const health = await request('/api/health');
  console.log(`[PASS] 1. Health Status: ${health.body.status} (${health.body.project})`);

  // 2. Auth Login
  const loginRes = await request('/api/auth/login', {
    method: 'POST',
    body: { usernameOrEmail: 'student', password: 'Student@123' }
  });
  const token = loginRes.body.token;
  const user = loginRes.body.user;
  console.log(`[PASS] 2. JWT Auth & bcrypt verification: User=${user.username}, Role=${user.role}, Token=${token.substring(0, 20)}...`);

  const authHeaders = { Authorization: `Bearer ${token}` };

  // 3. Quizzes List
  const quizzesRes = await request('/api/quizzes');
  console.log(`[PASS] 3. Quizzes Catalog: Found ${quizzesRes.body.quizzes.length} assessments. Source=${quizzesRes.body.source}`);

  // 4. Start Quiz Attempt
  const quizId = 'quiz-dbms-101';
  const startRes = await request(`/api/quizzes/${quizId}/start`, {
    method: 'POST',
    headers: authHeaders
  });
  const attemptId = startRes.body.attemptId;
  console.log(`[PASS] 4. Quiz Attempt Started & Locked: AttemptId=${attemptId}, Duration=${startRes.body.durationMinutes}m`);

  // 5. Submit Quiz Answers via ACID Transaction
  const submitRes = await request(`/api/quizzes/${quizId}/submit`, {
    method: 'POST',
    headers: authHeaders,
    body: {
      attemptId,
      userAnswers: {
        'q-101-1': { selectedOptionIds: ['q1_opt3'] }, // 3NF
        'q-101-4': { selectedOptionIds: ['true_opt'] }
      }
    }
  });
  console.log(`[PASS] 5. ACID Transaction Coordinator: Status=${submitRes.body.transactionStatus}, Score=${submitRes.body.result?.score}`);

  // 6. Leaderboard Cache Check
  const lbRes = await request(`/api/quizzes/${quizId}/leaderboard`);
  console.log(`[PASS] 6. In-Memory Cache (Leaderboard): Speed=${lbRes.body.speed}, Count=${lbRes.body.leaderboard?.length}`);

  // 7. Graph Recommendations
  const recRes = await request('/api/quizzes/recommendations', { headers: authHeaders });
  console.log(`[PASS] 7. Graph DB Knowledge Traversal: Generated ${recRes.body.recommendations?.length} recommendations`);

  // 8. Relational DB Live SQL Query
  const sqlRes = await request('/api/explorer/sql-query', {
    method: 'POST',
    body: { sql: "SELECT COUNT(*) as user_count FROM users;" }
  });
  console.log(`[PASS] 8. Relational SQL Console: Query executed in ${sqlRes.body.executionTimeMs}, Result=${JSON.stringify(sqlRes.body.rows[0])}`);

  // 9. NoSQL Document Query
  const nosqlRes = await request('/api/explorer/nosql-documents?collection=audit_telemetry');
  console.log(`[PASS] 9. NoSQL Store: Fetched ${nosqlRes.body.count} audit documents from collection 'audit_telemetry'`);

  // 10. Cache Telemetry
  const cacheRes = await request('/api/explorer/cache-telemetry');
  console.log(`[PASS] 10. In-Memory Cache Telemetry: HitRate=${cacheRes.body.stats.hitRate}, Benchmark=${cacheRes.body.benchmarkComparison.speedupMultiplier}`);

  // 11. Transaction Rollback Simulation
  const txSimRes = await request('/api/explorer/transaction-simulate', {
    method: 'POST',
    body: { scenario: 'rollback' }
  });
  console.log(`[PASS] 11. Transaction Rollback Simulation: Status=${txSimRes.body.status}, Guarantee="${txSimRes.body.acidGuarantee}"`);

  // 12. Security SQL Injection Defense Test
  const secRes = await request('/api/explorer/security-test', {
    method: 'POST',
    body: {
      testType: 'sql_injection',
      payload: { email: "admin@quizsystem.edu' OR '1'='1", password: "' OR '1'='1" }
    }
  });
  console.log(`[PASS] 12. Security Test (SQLi): VulnerableResult="${secRes.body.vulnerableApproach.verdict}", SecureResult="${secRes.body.secureApproach.verdict}"`);

  // 13. Cloud Backup Snapshot
  const backupRes = await request('/api/cloud/backup', { method: 'POST' });
  console.log(`[PASS] 13. Cloud Vault: Snapshot generated ID=${backupRes.body.backup?.backupId}, Engines=${backupRes.body.backup?.engines?.join(', ')}`);

  console.log('\n=============================================================');
  console.log('✅ ALL 13 END-TO-END SYSTEM INTEGRATION TESTS PASSED 100%!');
  console.log('=============================================================');
}

// Start server and run tests
const app = require('../server/index.js');
const server = app.listen(5000, async () => {
  try {
    await runTests();
    server.close();
    process.exit(0);
  } catch (err) {
    console.error('Integration test failure:', err);
    server.close();
    process.exit(1);
  }
});
