const crypto = require('crypto');

// In-memory store for CSRF tokens (in production, use Redis or database)
const csrfTokens = new Map();

// Generate CSRF token
const generateCSRFToken = () => {
  return crypto.randomBytes(32).toString('hex');
};

// CSRF protection middleware
const csrfProtection = (req, res, next) => {
  // Skip CSRF for GET, HEAD, OPTIONS requests
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
    // Generate and set CSRF token for safe methods
    const token = generateCSRFToken();
    const sessionId = req.sessionID || req.ip;
    csrfTokens.set(sessionId, token);
    res.setHeader('X-CSRF-Token', token);
    return next();
  }

  // For state-changing methods, verify CSRF token
  const token = req.headers['x-csrf-token'] || req.body._csrf;
  const sessionId = req.sessionID || req.ip;
  const storedToken = csrfTokens.get(sessionId);

  if (!token || !storedToken || token !== storedToken) {
    return res.status(403).json({
      success: false,
      message: 'CSRF token validation failed'
    });
  }

  // Token is valid, remove it (single-use token)
  csrfTokens.delete(sessionId);
  next();
};

// Clean up old tokens periodically (call this from a cron job)
const cleanupCSRFTokens = () => {
  // In production, implement token expiration
  // For MVP, we'll keep tokens in memory
};

module.exports = {
  csrfProtection,
  generateCSRFToken,
  cleanupCSRFTokens
};
