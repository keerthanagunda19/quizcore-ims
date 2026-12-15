const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET || 'QUIZ_MASTER_SECURE_JWT_SECRET_2026';
const TOKEN_EXPIRY = '24h';

function generateToken(user) {
  return jwt.sign(
    {
      id: user.id,
      username: user.username,
      email: user.email,
      role: user.role,
      fullName: user.full_name
    },
    JWT_SECRET,
    { expiresIn: TOKEN_EXPIRY }
  );
}

function verifyToken(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Access denied: No token provided' });
  }

  const token = authHeader.split(' ')[1];
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded;
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Invalid or expired authentication token', details: err.message });
  }
}

/**
 * Role-Based Access Control (RBAC) Guard
 */
function requireRole(allowedRoles = []) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        error: `Forbidden: Access requires one of [${allowedRoles.join(', ')}]. Current role: '${req.user.role}'`,
        securityConcept: 'RBAC (Role-Based Access Control Enforcement)'
      });
    }

    next();
  };
}

module.exports = {
  generateToken,
  verifyToken,
  requireRole,
  JWT_SECRET
};
