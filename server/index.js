require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const { initRelationalDB } = require('./db/relational');

// Initialize Relational Database Schema and Seeds
const dbReady = initRelationalDB();

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json());

// Ensure SQLite WASM database is initialized before handling any request
app.use(async (req, res, next) => {
  try {
    await dbReady;
    next();
  } catch (err) {
    console.error('Database initialization error:', err);
    res.status(500).json({ error: 'Database initialization failed', details: err.message });
  }
});

// Request logger for API calls
app.use((req, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    const duration = Date.now() - start;
    if (req.originalUrl.startsWith('/api')) {
      console.log(`[${req.method}] ${req.originalUrl} - ${res.statusCode} (${duration}ms)`);
    }
  });
  next();
});

// API Routes
app.use('/api/auth', require('./routes/auth'));
app.use('/api/quizzes', require('./routes/quizzes'));
app.use('/api/explorer', require('./routes/dbExplorer'));
app.use('/api/cloud', require('./routes/cloud'));

// System Health endpoint
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ONLINE',
    project: 'Product 40: Online Quiz Management System',
    concept: 'Relational + NoSQL + Graph + Caching + ACID Transactions + Cloud + Security',
    timestamp: new Date().toISOString()
  });
});

// Serve frontend in production/dist
const distPath = path.join(__dirname, '..', 'client', 'dist');
app.use(express.static(distPath));

// For SPA routing fallback to index.html if dist exists
app.use((req, res) => {
  const indexHtml = path.join(distPath, 'index.html');
  res.sendFile(indexHtml, (err) => {
    if (err) {
      res.json({
        message: 'Online Quiz Management System Backend Running',
        apiDocs: {
          quizzes: '/api/quizzes',
          dbExplorer: '/api/explorer/overview',
          cloudStats: '/api/cloud/stats',
          auth: '/api/auth/users'
        }
      });
    }
  });
});

// Global Error Handler
app.use((err, req, res, next) => {
  console.error('Unhandled server error:', err);
  res.status(500).json({ error: 'Internal Server Error', message: err.message });
});

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`================================================================`);
    console.log(`🚀 Online Quiz Management System Server running on http://localhost:${PORT}`);
    console.log(`📊 DB Explorer API: http://localhost:${PORT}/api/explorer/overview`);
    console.log(`📚 Quiz Catalog API: http://localhost:${PORT}/api/quizzes`);
    console.log(`================================================================`);
  });
}

module.exports = app;
