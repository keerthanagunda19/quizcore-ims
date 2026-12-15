const API_BASE = '/api';

export function getAuthHeaders() {
  const token = localStorage.getItem('quiz_token');
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {})
  };
}

export const api = {
  // Auth
  async login(usernameOrEmail, password) {
    const res = await fetch(`${API_BASE}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ usernameOrEmail, password })
    });
    return res.json();
  },

  async register(data) {
    const res = await fetch(`${API_BASE}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
    return res.json();
  },

  async forgotPassword(usernameOrEmail, newPassword) {
    const res = await fetch(`${API_BASE}/auth/forgot-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ usernameOrEmail, newPassword })
    });
    return res.json();
  },

  async getMe() {
    const res = await fetch(`${API_BASE}/auth/me`, { headers: getAuthHeaders() });
    return res.json();
  },

  async getUsers() {
    const res = await fetch(`${API_BASE}/auth/users`);
    return res.json();
  },

  // Quizzes
  async getQuizzes() {
    const res = await fetch(`${API_BASE}/quizzes`);
    return res.json();
  },

  async getQuiz(id) {
    const res = await fetch(`${API_BASE}/quizzes/${id}`);
    return res.json();
  },

  async getCategories() {
    const res = await fetch(`${API_BASE}/quizzes/categories`);
    return res.json();
  },

  async getRecommendations() {
    const res = await fetch(`${API_BASE}/quizzes/recommendations`, { headers: getAuthHeaders() });
    return res.json();
  },

  async startQuiz(quizId) {
    const res = await fetch(`${API_BASE}/quizzes/${quizId}/start`, {
      method: 'POST',
      headers: getAuthHeaders()
    });
    return res.json();
  },

  async submitQuiz(quizId, payload) {
    const res = await fetch(`${API_BASE}/quizzes/${quizId}/submit`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(payload)
    });
    return res.json();
  },

  async getAttemptResult(quizId, attemptId) {
    const res = await fetch(`${API_BASE}/quizzes/${quizId}/attempts/${attemptId}`, {
      headers: getAuthHeaders()
    });
    return res.json();
  },

  async getLeaderboard(quizId) {
    const res = await fetch(`${API_BASE}/quizzes/${quizId}/leaderboard`);
    return res.json();
  },

  async createQuiz(quizData) {
    const res = await fetch(`${API_BASE}/quizzes`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(quizData)
    });
    return res.json();
  },

  // Database Explorer
  async getExplorerOverview() {
    const res = await fetch(`${API_BASE}/explorer/overview`);
    return res.json();
  },

  async executeSqlQuery(sql) {
    const res = await fetch(`${API_BASE}/explorer/sql-query`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sql })
    });
    return res.json();
  },

  async getRelationalSchema() {
    const res = await fetch(`${API_BASE}/explorer/relational-schema`);
    return res.json();
  },

  async getNoSqlDocuments(collection = 'audit_telemetry') {
    const res = await fetch(`${API_BASE}/explorer/nosql-documents?collection=${collection}`);
    return res.json();
  },

  async getGraphData() {
    const res = await fetch(`${API_BASE}/explorer/graph`);
    return res.json();
  },

  async getCacheTelemetry() {
    const res = await fetch(`${API_BASE}/explorer/cache-telemetry`);
    return res.json();
  },

  async flushCache() {
    const res = await fetch(`${API_BASE}/explorer/cache-flush`, { method: 'POST' });
    return res.json();
  },

  async simulateTransaction(scenario) {
    const res = await fetch(`${API_BASE}/explorer/transaction-simulate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ scenario })
    });
    return res.json();
  },

  async runSecurityTest(testType, payload) {
    const res = await fetch(`${API_BASE}/explorer/security-test`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ testType, payload })
    });
    return res.json();
  },

  // Cloud
  async getCloudStats() {
    const res = await fetch(`${API_BASE}/cloud/stats`);
    return res.json();
  },

  async createCloudBackup() {
    const res = await fetch(`${API_BASE}/cloud/backup`, { method: 'POST' });
    return res.json();
  },

  async getCloudBackups() {
    const res = await fetch(`${API_BASE}/cloud/backups`);
    return res.json();
  },

  async generateCertificate(certData) {
    const res = await fetch(`${API_BASE}/cloud/generate-cert`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(certData)
    });
    return res.json();
  }
};
