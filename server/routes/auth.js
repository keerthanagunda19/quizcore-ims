const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const { randomUUID: uuidv4 } = require('crypto');
const { db } = require('../db/relational');
const { generateToken, verifyToken } = require('../middleware/auth');
const { securityService } = require('../middleware/security');

// POST /api/auth/login
router.post('/login', (req, res) => {
  try {
    const { usernameOrEmail, password } = req.body;
    if (!usernameOrEmail || !password) {
      return res.status(400).json({ error: 'Username/Email and password are required' });
    }

    // Parameterized SQL query to prevent SQL Injection
    const user = db.prepare(`
      SELECT * FROM users
      WHERE username = ? OR email = ?
    `).get(usernameOrEmail, usernameOrEmail);

    if (!user) {
      securityService.logSecurityEvent({
        userId: 'anonymous',
        eventType: 'LOGIN_FAILED_USER_NOT_FOUND',
        severity: 'WARNING',
        details: { usernameOrEmail }
      });
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const isMatch = bcrypt.compareSync(password, user.password_hash);
    if (!isMatch) {
      securityService.logSecurityEvent({
        userId: user.id,
        eventType: 'LOGIN_FAILED_BAD_PASSWORD',
        severity: 'WARNING',
        details: { username: user.username }
      });
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const token = generateToken(user);

    securityService.logSecurityEvent({
      userId: user.id,
      eventType: 'LOGIN_SUCCESS',
      severity: 'INFO',
      details: { role: user.role }
    });

    return res.json({
      token,
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        role: user.role,
        fullName: user.full_name
      }
    });
  } catch (err) {
    return res.status(500).json({ error: 'Internal server error', details: err.message });
  }
});

// POST /api/auth/register
router.post('/register', (req, res) => {
  try {
    const { username, email, password, fullName, role = 'student' } = req.body;
    if (!username || !email || !password || !fullName) {
      return res.status(400).json({ error: 'All fields are required' });
    }

    const existing = db.prepare('SELECT id FROM users WHERE username = ? OR email = ?').get(username, email);
    if (existing) {
      return res.status(409).json({ error: 'Username or email already in use' });
    }

    const salt = bcrypt.genSaltSync(10);
    const passwordHash = bcrypt.hashSync(password, salt);
    const userId = `u-${uuidv4().substring(0, 8)}`;

    const userRole = ['student', 'instructor'].includes(role) ? role : 'student';

    db.prepare(`
      INSERT INTO users (id, username, email, password_hash, role, full_name)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(userId, username, email, passwordHash, userRole, fullName);

    const user = { id: userId, username, email, role: userRole, full_name: fullName };
    const token = generateToken(user);

    return res.status(201).json({
      message: 'Account registered successfully',
      token,
      user: {
        id: userId,
        username,
        email,
        role: userRole,
        fullName
      }
    });
  } catch (err) {
    return res.status(500).json({ error: 'Registration failed', details: err.message });
  }
});

// POST /api/auth/forgot-password
router.post('/forgot-password', (req, res) => {
  try {
    const { usernameOrEmail, newPassword } = req.body;
    if (!usernameOrEmail || !newPassword) {
      return res.status(400).json({ error: 'Username/Email and new password are required' });
    }
    if (newPassword.length < 6) {
      return res.status(400).json({ error: 'New password must be at least 6 characters' });
    }

    const user = db.prepare(`
      SELECT id, username, email FROM users
      WHERE username = ? OR email = ?
    `).get(usernameOrEmail.trim(), usernameOrEmail.trim());

    if (!user) {
      return res.status(404).json({ error: 'No account found with that username or email' });
    }

    const salt = bcrypt.genSaltSync(10);
    const passwordHash = bcrypt.hashSync(newPassword, salt);

    db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(passwordHash, user.id);

    securityService.logSecurityEvent({
      userId: user.id,
      eventType: 'PASSWORD_RESET_SUCCESS',
      severity: 'INFO',
      details: { username: user.username }
    });

    return res.json({
      message: 'Password reset successfully! You can now sign in with your new password.',
      username: user.username
    });
  } catch (err) {
    return res.status(500).json({ error: 'Password reset failed', details: err.message });
  }
});

// GET /api/auth/me
router.get('/me', verifyToken, (req, res) => {
  const user = db.prepare('SELECT id, username, email, role, full_name, created_at FROM users WHERE id = ?').get(req.user.id);
  if (!user) return res.status(404).json({ error: 'User not found' });
  return res.json({ user });
});

// GET /api/auth/users (for test user switcher in demo)
router.get('/users', (req, res) => {
  const users = db.prepare('SELECT id, username, email, role, full_name FROM users ORDER BY role ASC').all();
  return res.json({ users });
});

module.exports = router;
