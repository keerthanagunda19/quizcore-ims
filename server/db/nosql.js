const fs = require('fs');
const path = require('path');
const { randomUUID: uuidv4 } = require('crypto');

const IS_SERVERLESS = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);
const DATA_DIR = IS_SERVERLESS ? '/tmp/quiz-data' : path.join(__dirname, '..', 'data');
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}
const STORE_PATH = path.join(DATA_DIR, 'nosql_store.json');

class NoSQLDatabase {
  constructor() {
    this.collections = {
      audit_telemetry: [],        // Anti-cheating & security telemetry logs
      rich_question_payloads: [], // Polymorphic questions (LaTeX, test cases, rubrics)
      student_feedback: [],       // Survey responses, reviews
      quiz_drafts: [],            // Unstructured instructor drafts
      session_snapshots: []       // In-progress quiz state snapshots
    };
    this.loadFromDisk();
    this.seedDefaults();
  }

  loadFromDisk() {
    try {
      if (fs.existsSync(STORE_PATH)) {
        const raw = fs.readFileSync(STORE_PATH, 'utf-8');
        const parsed = JSON.parse(raw);
        this.collections = { ...this.collections, ...parsed };
      }
    } catch (err) {
      console.error('Error loading NoSQL store:', err.message);
    }
  }

  saveToDisk() {
    try {
      fs.writeFileSync(STORE_PATH, JSON.stringify(this.collections, null, 2), 'utf-8');
    } catch (err) {
      console.error('Error saving NoSQL store:', err.message);
    }
  }

  ensureCollection(collName) {
    if (!this.collections[collName]) {
      this.collections[collName] = [];
    }
    return this.collections[collName];
  }

  insertOne(collName, doc) {
    const coll = this.ensureCollection(collName);
    const newDoc = {
      _id: doc._id || `doc_${uuidv4().substring(0, 12)}`,
      ...doc,
      _createdAt: new Date().toISOString(),
      _updatedAt: new Date().toISOString()
    };
    coll.push(newDoc);
    this.saveToDisk();
    return newDoc;
  }

  insertMany(collName, docs) {
    return docs.map(d => this.insertOne(collName, d));
  }

  find(collName, filter = {}, options = {}) {
    const coll = this.ensureCollection(collName);
    let results = coll.filter(doc => this.matchFilter(doc, filter));

    if (options.sort) {
      const [field, direction] = Object.entries(options.sort)[0] || [];
      if (field) {
        results.sort((a, b) => {
          if (a[field] < b[field]) return direction === -1 ? 1 : -1;
          if (a[field] > b[field]) return direction === -1 ? -1 : 1;
          return 0;
        });
      }
    }

    if (options.skip) {
      results = results.slice(options.skip);
    }
    if (options.limit) {
      results = results.slice(0, options.limit);
    }

    return results;
  }

  findOne(collName, filter = {}) {
    const docs = this.find(collName, filter, { limit: 1 });
    return docs.length > 0 ? docs[0] : null;
  }

  updateOne(collName, filter, updateData) {
    const coll = this.ensureCollection(collName);
    const index = coll.findIndex(doc => this.matchFilter(doc, filter));
    if (index === -1) return null;

    const existing = coll[index];
    const updated = {
      ...existing,
      ...updateData,
      _updatedAt: new Date().toISOString()
    };
    coll[index] = updated;
    this.saveToDisk();
    return updated;
  }

  deleteOne(collName, filter) {
    const coll = this.ensureCollection(collName);
    const index = coll.findIndex(doc => this.matchFilter(doc, filter));
    if (index === -1) return false;

    coll.splice(index, 1);
    this.saveToDisk();
    return true;
  }

  count(collName, filter = {}) {
    return this.find(collName, filter).length;
  }

  matchFilter(doc, filter) {
    for (const [key, value] of Object.entries(filter)) {
      if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
        // Support MongoDB-style operators
        if (value.$eq !== undefined && doc[key] !== value.$eq) return false;
        if (value.$ne !== undefined && doc[key] === value.$ne) return false;
        if (value.$gt !== undefined && doc[key] <= value.$gt) return false;
        if (value.$gte !== undefined && doc[key] < value.$gte) return false;
        if (value.$lt !== undefined && doc[key] >= value.$lt) return false;
        if (value.$lte !== undefined && doc[key] > value.$lte) return false;
        if (value.$in !== undefined && !value.$in.includes(doc[key])) return false;
        if (value.$regex !== undefined && !new RegExp(value.$regex, 'i').test(doc[key])) return false;
      } else {
        if (doc[key] !== value) return false;
      }
    }
    return true;
  }

  getStats() {
    const stats = {};
    let totalDocs = 0;
    for (const [name, docs] of Object.entries(this.collections)) {
      stats[name] = docs.length;
      totalDocs += docs.length;
    }
    return {
      collectionsCount: Object.keys(this.collections).length,
      totalDocuments: totalDocs,
      details: stats,
      storageFile: STORE_PATH
    };
  }

  seedDefaults() {
    if (this.collections.audit_telemetry.length > 0) return;

    console.log('Seeding NoSQL Document Store with initial telemetry, rich payloads, and feedback...');

    // 1. Seed anti-cheating & security telemetry logs
    this.insertMany('audit_telemetry', [
      {
        attempt_id: 'att-seed-01',
        user_id: 'u-stud-01',
        quiz_id: 'quiz-dbms-101',
        event_type: 'TAB_FOCUS_CHANGE',
        severity: 'LOW',
        metadata: {
          action: 'blur',
          durationAwayMs: 1200,
          userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
          screenResolution: '1920x1080'
        },
        timestamp: new Date(Date.now() - 3600000).toISOString()
      },
      {
        attempt_id: 'att-seed-01',
        user_id: 'u-stud-01',
        quiz_id: 'quiz-dbms-101',
        event_type: 'SUBMISSION_VERIFIED',
        severity: 'INFO',
        metadata: {
          hmac_verified: true,
          clientIP: '192.168.1.45',
          checksum: 'sha256:7f83b1657ff1fc53b92dc18148a1d65dfc2d4b1fa3d677284addd200126d9069'
        },
        timestamp: new Date(Date.now() - 3500000).toISOString()
      }
    ]);

    // 2. Seed polymorphic rich question payloads (LaTeX formulas, unit tests, custom rubrics)
    this.insertMany('rich_question_payloads', [
      {
        question_id: 'q-101-1',
        schema_version: 'v2.1',
        latex_formula: '\\text{Lossless Join}: R_1 \\cap R_2 \\rightarrow R_1 \\quad \\text{or} \\quad R_1 \\cap R_2 \\rightarrow R_2',
        rubric: {
          clarity: 'Explains transitive dependency elimination',
          partial_credit_rules: ['Award 50% if candidate mentions 2NF']
        },
        interactive_hints: [
          'Recall Armstrong\'s Axioms and functional dependencies X -> Y -> Z',
          'A relation is in 3NF if for every functional dependency X -> A, either X is a superkey or A is prime.'
        ]
      },
      {
        question_id: 'q-101-2',
        schema_version: 'v2.1',
        code_runner_spec: {
          language: 'javascript',
          sandbox_timeout_ms: 1000,
          test_cases: [
            { input: "email: 'test@example.com', pass: 'secret'", expected: 'SUCCESS' },
            { input: "email: \"' OR 1=1 --\", pass: 'any'", expected: 'BLOCKED_BY_PARAMETERIZATION' }
          ]
        }
      }
    ]);

    // 3. Seed student feedback
    this.insertMany('student_feedback', [
      {
        quiz_id: 'quiz-dbms-101',
        user_id: 'u-stud-01',
        rating: 5,
        review: 'Excellent questions on 3NF and SQL injection prepared statements! Really reinforced why direct concatenation is dangerous.',
        tags: ['challenging', 'practical', 'dbms']
      }
    ]);

    console.log('NoSQL Document Database seeded successfully.');
  }
}

const noSqlDB = new NoSQLDatabase();

module.exports = {
  noSqlDB
};
