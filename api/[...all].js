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
  return app(req, res);
};
