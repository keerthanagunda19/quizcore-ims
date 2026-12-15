const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const { db } = require('../db/relational');
const { noSqlDB } = require('../db/nosql');

const INTEGRITY_SECRET = process.env.INTEGRITY_SECRET || 'HMAC_SUBMISSION_INTEGRITY_SECRET_KEY_2026';

class SecurityService {
  /**
   * Generates HMAC-SHA256 signature for answer payloads to prevent in-transit tampering
   */
  generatePayloadSignature(payload) {
    const serialized = typeof payload === 'string' ? payload : JSON.stringify(payload);
    return crypto.createHmac('sha256', INTEGRITY_SECRET).update(serialized).digest('hex');
  }

  /**
   * Verifies submission integrity
   */
  verifyPayloadIntegrity(payload, providedSignature) {
    const expected = this.generatePayloadSignature(payload);
    return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(providedSignature));
  }

  /**
   * Logs security & telemetry events to NoSQL audit store
   */
  logSecurityEvent({ userId, eventType, severity = 'INFO', details = {} }) {
    return noSqlDB.insertOne('audit_telemetry', {
      user_id: userId,
      event_type: eventType,
      severity,
      details,
      timestamp: new Date().toISOString()
    });
  }

  /**
   * Security Demonstration Sandbox (for course evaluators)
   */
  demonstrateSqlInjection({ inputEmail, inputPassword }) {
    const vulnerableQuery = `SELECT id, username, email, role FROM users WHERE email = '${inputEmail}' AND password_hash = '${inputPassword}'`;

    let vulnerableResult = null;
    let vulnerableError = null;

    try {
      // Execute naive query to demonstrate vulnerability
      vulnerableResult = db.prepare(vulnerableQuery).all();
    } catch (err) {
      vulnerableError = err.message;
    }

    // Now demonstrate the secure parameterized query (defense)
    const secureQuery = `SELECT id, username, email, role FROM users WHERE email = ?`;
    const secureResult = db.prepare(secureQuery).all(inputEmail);

    return {
      concept: 'SQL Injection Defense via Parameterized Prepared Statements',
      inputReceived: { inputEmail, inputPassword },
      vulnerableApproach: {
        rawSqlConstructed: vulnerableQuery,
        resultCount: vulnerableResult ? vulnerableResult.length : 0,
        resultSample: vulnerableResult,
        error: vulnerableError,
        verdict: vulnerableResult && vulnerableResult.length > 0 ? 'VULNERABLE: Malicious input bypassed authentication!' : 'No match or query syntax error'
      },
      secureApproach: {
        parameterizedQuery: secureQuery,
        parametersBound: [inputEmail],
        resultCount: secureResult.length,
        resultSample: secureResult,
        verdict: 'DEFENDED: User input is treated strictly as literal data, preventing query restructuring.'
      }
    };
  }

  /**
   * Security Demonstration for Tamper-Evident Signatures
   */
  demonstrateTamperDetection({ originalPayload, tamperedPayload }) {
    const originalSig = this.generatePayloadSignature(originalPayload);
    const tamperedSig = this.generatePayloadSignature(tamperedPayload);

    const isMatch = originalSig === tamperedSig;

    return {
      concept: 'Data Integrity & Anti-Tampering via Cryptographic HMAC-SHA256',
      original: {
        payload: originalPayload,
        signature: originalSig
      },
      tampered: {
        payload: tamperedPayload,
        signature: tamperedSig
      },
      signaturesMatch: isMatch,
      status: isMatch ? 'VERIFIED' : 'TAMPER_DETECTED_REJECTED',
      explanation: isMatch
        ? 'Payload intact.'
        : 'HMAC signature mismatch detected! Even a single altered answer option or score changes the cryptographic hash completely.'
    };
  }

  /**
   * Security Demonstration for Password Hashing (bcrypt with salt)
   */
  demonstratePasswordHashing(rawPassword) {
    const saltRounds = 10;
    const salt = bcrypt.genSaltSync(saltRounds);
    const hash = bcrypt.hashSync(rawPassword, salt);

    // Compare demonstration
    const correctCheck = bcrypt.compareSync(rawPassword, hash);
    const wrongCheck = bcrypt.compareSync(rawPassword + '_wrong', hash);

    return {
      concept: 'Adaptive Key-Stretching Password Hashing (bcrypt + per-user salt)',
      rawPassword,
      saltGenerated: salt,
      bcryptHash: hash,
      workFactor: 2 ** saltRounds,
      verificationTest: {
        correctPasswordPassed: correctCheck,
        wrongPasswordPassed: wrongCheck
      },
      securityBenefits: [
        'Rainbow tables are rendered useless due to unique 128-bit cryptographic salt.',
        'Configurable work factor slows down offline GPU-assisted brute-forcing.'
      ]
    };
  }
}

const securityService = new SecurityService();

module.exports = {
  securityService
};
