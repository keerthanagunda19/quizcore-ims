const express = require('express');
const router = express.Router();
const path = require('path');
const fs = require('fs');
const { cloudStorageService, CERTIFICATES_DIR } = require('../services/cloudStorage');
const { verifyToken } = require('../middleware/auth');

// GET /api/cloud/stats
router.get('/stats', (req, res) => {
  return res.json(cloudStorageService.getCloudStats());
});

// POST /api/cloud/backup
router.post('/backup', (req, res) => {
  try {
    const backupManifest = cloudStorageService.createCloudBackup();
    return res.status(201).json({
      message: 'Cloud backup snapshot generated and synced to cloud bucket',
      backup: backupManifest
    });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to create cloud backup', details: err.message });
  }
});

// GET /api/cloud/backups
router.get('/backups', (req, res) => {
  const backups = cloudStorageService.listCloudBackups();
  return res.json({ backups });
});

// POST /api/cloud/generate-cert (Generate SVG certificate for passed attempt)
router.post('/generate-cert', verifyToken, (req, res) => {
  try {
    const { attemptId, studentName, quizTitle, percentage, completedAt } = req.body;
    if (!attemptId || !studentName || !quizTitle) {
      return res.status(400).json({ error: 'Missing certificate parameters' });
    }

    const certData = cloudStorageService.generateCertificate({
      attemptId,
      studentName,
      quizTitle,
      percentage: percentage || 100,
      completedAt: completedAt || new Date().toISOString()
    });

    return res.json(certData);
  } catch (err) {
    return res.status(500).json({ error: 'Failed to generate certificate', details: err.message });
  }
});

// GET /api/cloud/certificates/:certId (Serve SVG certificate)
router.get('/certificates/:certId', (req, res) => {
  const { certId } = req.params;
  const filePath = path.join(CERTIFICATES_DIR, `${certId}.svg`);

  if (!fs.existsSync(filePath)) {
    return res.status(404).send('Certificate not found');
  }

  res.setHeader('Content-Type', 'image/svg+xml');
  return fs.createReadStream(filePath).pipe(res);
});

module.exports = router;
