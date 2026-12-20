let app;
let loadError = null;

try {
  app = require('../server/index.js');
} catch (err) {
  loadError = err;
  console.error('Failed to load Express server:', err);
}

module.exports = (req, res) => {
  if (loadError) {
    return res.status(500).json({
      error: 'Server module initialization failed',
      message: loadError.message
    });
  }

  // Restore full /api/* path when Vercel rewrites /api/(.*) -> /api/index.js?__path=$1
  if (req.url) {
    const parsed = new URL(req.url, 'http://localhost');
    const subpath = parsed.searchParams.get('__path');
    if (subpath !== null) {
      parsed.searchParams.delete('__path');
      const qs = parsed.searchParams.toString();
      req.url = `/api/${subpath}${qs ? `?${qs}` : ''}`;
    }
  }

  return app(req, res);
};
