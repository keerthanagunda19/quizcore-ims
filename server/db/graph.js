const fs = require('fs');
const path = require('path');

const IS_SERVERLESS = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);
const DATA_DIR = IS_SERVERLESS ? '/tmp/quiz-data' : path.join(__dirname, '..', 'data');
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}
const GRAPH_PATH = path.join(DATA_DIR, 'graph_store.json');

class GraphDatabase {
  constructor() {
    this.nodes = new Map(); // id -> { id, label, properties }
    this.edges = [];        // [{ id, source, target, relationship, properties }]
    this.loadFromDisk();
    this.seedDefaults();
  }

  loadFromDisk() {
    try {
      if (fs.existsSync(GRAPH_PATH)) {
        const raw = fs.readFileSync(GRAPH_PATH, 'utf-8');
        const parsed = JSON.parse(raw);
        if (parsed.nodes && parsed.edges) {
          this.nodes = new Map(parsed.nodes.map(n => [n.id, n]));
          this.edges = parsed.edges;
        }
      }
    } catch (err) {
      console.error('Error loading Graph DB store:', err.message);
    }
  }

  saveToDisk() {
    try {
      const data = {
        nodes: Array.from(this.nodes.values()),
        edges: this.edges
      };
      fs.writeFileSync(GRAPH_PATH, JSON.stringify(data, null, 2), 'utf-8');
    } catch (err) {
      console.error('Error saving Graph DB store:', err.message);
    }
  }

  addNode(id, label, properties = {}) {
    const node = { id, label, properties };
    this.nodes.set(id, node);
    this.saveToDisk();
    return node;
  }

  getNode(id) {
    return this.nodes.get(id) || null;
  }

  addEdge(source, target, relationship, properties = {}) {
    const id = `${source}_${relationship}_${target}`;
    // Check if edge already exists
    const existingIdx = this.edges.findIndex(e => e.id === id);
    const edge = { id, source, target, relationship, properties };
    if (existingIdx >= 0) {
      this.edges[existingIdx] = edge;
    } else {
      this.edges.push(edge);
    }
    this.saveToDisk();
    return edge;
  }

  removeEdge(id) {
    this.edges = this.edges.filter(e => e.id !== id);
    this.saveToDisk();
  }

  getNeighbors(nodeId, direction = 'out') {
    if (direction === 'out') {
      return this.edges.filter(e => e.source === nodeId);
    } else if (direction === 'in') {
      return this.edges.filter(e => e.target === nodeId);
    } else {
      return this.edges.filter(e => e.source === nodeId || e.target === nodeId);
    }
  }

  /**
   * Find all upstream prerequisites using recursive DFS
   */
  getPrerequisites(targetId, visited = new Set()) {
    if (visited.has(targetId)) return [];
    visited.add(targetId);

    const inEdges = this.edges.filter(e => e.target === targetId && e.relationship === 'PREREQUISITE_OF');
    let prereqs = [];
    for (const edge of inEdges) {
      const sourceNode = this.getNode(edge.source);
      if (sourceNode) {
        prereqs.push(sourceNode);
        prereqs = prereqs.concat(this.getPrerequisites(edge.source, visited));
      }
    }
    return prereqs;
  }

  /**
   * Cycle detection using Kahn's algorithm or DFS color tracking
   */
  detectCycles() {
    const visited = new Map(); // 0 = unvisited, 1 = visiting, 2 = visited
    for (const [id] of this.nodes) {
      visited.set(id, 0);
    }

    const hasCycleDFS = (u, path = []) => {
      visited.set(u, 1);
      path.push(u);

      const outEdges = this.edges.filter(e => e.source === u && e.relationship === 'PREREQUISITE_OF');
      for (const edge of outEdges) {
        const v = edge.target;
        if (visited.get(v) === 1) {
          return { hasCycle: true, cyclePath: [...path, v] };
        }
        if (visited.get(v) === 0) {
          const res = hasCycleDFS(v, path);
          if (res.hasCycle) return res;
        }
      }

      visited.set(u, 2);
      path.pop();
      return { hasCycle: false };
    };

    for (const [id] of this.nodes) {
      if (visited.get(id) === 0) {
        const res = hasCycleDFS(id);
        if (res.hasCycle) return res;
      }
    }
    return { hasCycle: false, cyclePath: [] };
  }

  /**
   * Shortest learning path from concept A to concept B using BFS
   */
  shortestPath(startId, endId) {
    if (!this.nodes.has(startId) || !this.nodes.has(endId)) return null;
    if (startId === endId) return [startId];

    const queue = [[startId]];
    const visited = new Set([startId]);

    while (queue.length > 0) {
      const path = queue.shift();
      const current = path[path.length - 1];

      const outEdges = this.edges.filter(e => e.source === current);
      for (const edge of outEdges) {
        const next = edge.target;
        if (!visited.has(next)) {
          visited.add(next);
          const newPath = [...path, next];
          if (next === endId) return newPath;
          queue.push(newPath);
        }
      }
    }
    return null; // no path found
  }

  /**
   * Graph-Based Quiz Recommendation Engine:
   * Traverses concepts the student struggled with or hasn't mastered yet,
   * finds adjacent knowledge nodes, and returns recommended quizzes.
   */
  getRecommendationsForLearner(learnerId) {
    const learnerNode = this.getNode(learnerId);
    if (!learnerNode) {
      // Default general recommendations
      return [
        {
          quizId: 'quiz-dbms-101',
          title: 'Mastering Relational Databases & Normalization',
          reason: 'Foundational curriculum concept in relational database design'
        },
        {
          quizId: 'quiz-nosql-graph',
          title: 'NoSQL, Key-Value Caching & Graph Databases',
          reason: 'Next in learning graph path after Relational basics'
        }
      ];
    }

    const strugglingEdges = this.edges.filter(
      e => e.source === learnerId && e.relationship === 'STRUGGLING_WITH'
    );

    const recommendedQuizzes = [];
    const seenQuizzes = new Set();

    for (const edge of strugglingEdges) {
      const weakConceptId = edge.target;
      // Find quizzes testing this concept or its prerequisites
      const quizEdges = this.edges.filter(
        e => (e.source === weakConceptId || e.target === weakConceptId) && e.relationship === 'TESTED_IN'
      );

      for (const qe of quizEdges) {
        const quizNode = this.getNode(qe.target) || this.getNode(qe.source);
        if (quizNode && quizNode.label === 'Quiz' && !seenQuizzes.has(quizNode.id)) {
          seenQuizzes.add(quizNode.id);
          recommendedQuizzes.push({
            quizId: quizNode.id,
            title: quizNode.properties.title,
            reason: `Reinforce your understanding of ${weakConceptId.replace('c-', '')} (Graph traversal detected knowledge gap)`
          });
        }
      }
    }

    if (recommendedQuizzes.length === 0) {
      recommendedQuizzes.push({
        quizId: 'quiz-acid-trans',
        title: 'ACID Transactions & Two-Phase Commit (2PC)',
        reason: 'Recommended next step: you have mastered Relational fundamentals!'
      });
    }

    return recommendedQuizzes;
  }

  exportGraphData() {
    return {
      nodes: Array.from(this.nodes.values()),
      edges: this.edges,
      stats: {
        totalNodes: this.nodes.size,
        totalEdges: this.edges.length,
        hasCycle: this.detectCycles().hasCycle
      }
    };
  }

  seedDefaults() {
    if (this.nodes.size > 0) return;

    console.log('Seeding Graph Database knowledge graph, prerequisites, and relationships...');

    // 1. Concept Nodes
    this.addNode('c-rel-model', 'Concept', { name: 'Relational Model', difficulty: 'Beginner' });
    this.addNode('c-norm-1nf', 'Concept', { name: '1st Normal Form (1NF)', difficulty: 'Beginner' });
    this.addNode('c-norm-2nf', 'Concept', { name: '2nd Normal Form (2NF)', difficulty: 'Intermediate' });
    this.addNode('c-norm-3nf', 'Concept', { name: '3rd Normal Form (3NF)', difficulty: 'Intermediate' });
    this.addNode('c-indexing', 'Concept', { name: 'B-Tree Indexing', difficulty: 'Intermediate' });
    this.addNode('c-acid-atomicity', 'Concept', { name: 'ACID Atomicity', difficulty: 'Intermediate' });
    this.addNode('c-acid-isolation', 'Concept', { name: 'Isolation Levels (Dirty/Phantom Reads)', difficulty: 'Advanced' });
    this.addNode('c-dist-2pc', 'Concept', { name: 'Two-Phase Commit (2PC)', difficulty: 'Advanced' });
    this.addNode('c-nosql-doc', 'Concept', { name: 'Document Stores & Schema Flexibility', difficulty: 'Intermediate' });
    this.addNode('c-cache-redis', 'Concept', { name: 'In-Memory Caching & TTL', difficulty: 'Intermediate' });
    this.addNode('c-sec-sql-inj', 'Concept', { name: 'Parameterized Queries & Injection Defense', difficulty: 'Beginner' });
    this.addNode('c-sec-hmac', 'Concept', { name: 'HMAC Cryptographic Signatures', difficulty: 'Intermediate' });

    // 2. Quiz Nodes
    this.addNode('quiz-dbms-101', 'Quiz', { title: 'Mastering Relational Databases & Normalization' });
    this.addNode('quiz-nosql-graph', 'Quiz', { title: 'NoSQL, Key-Value Caching & Graph Databases' });
    this.addNode('quiz-acid-trans', 'Quiz', { title: 'ACID Transactions & Two-Phase Commit (2PC)' });
    this.addNode('quiz-app-sec', 'Quiz', { title: 'Application Security, RBAC & Data Integrity' });

    // 3. Learner Nodes
    this.addNode('u-stud-01', 'Learner', { name: 'Alex Mercer' });
    this.addNode('u-stud-02', 'Learner', { name: 'Keerthi S' });

    // 4. PREREQUISITE_OF Edges (Directed graph forming the syllabus hierarchy)
    this.addEdge('c-rel-model', 'c-norm-1nf', 'PREREQUISITE_OF', { weight: 1 });
    this.addEdge('c-norm-1nf', 'c-norm-2nf', 'PREREQUISITE_OF', { weight: 1 });
    this.addEdge('c-norm-2nf', 'c-norm-3nf', 'PREREQUISITE_OF', { weight: 1 });
    this.addEdge('c-rel-model', 'c-indexing', 'PREREQUISITE_OF', { weight: 1 });
    this.addEdge('c-rel-model', 'c-acid-atomicity', 'PREREQUISITE_OF', { weight: 1 });
    this.addEdge('c-acid-atomicity', 'c-acid-isolation', 'PREREQUISITE_OF', { weight: 2 });
    this.addEdge('c-acid-isolation', 'c-dist-2pc', 'PREREQUISITE_OF', { weight: 3 });
    this.addEdge('c-rel-model', 'c-nosql-doc', 'PREREQUISITE_OF', { weight: 1 });
    this.addEdge('c-nosql-doc', 'c-cache-redis', 'PREREQUISITE_OF', { weight: 1 });
    this.addEdge('c-sec-sql-inj', 'c-sec-hmac', 'PREREQUISITE_OF', { weight: 2 });

    // 5. TESTED_IN Edges (Connect concepts to quizzes)
    this.addEdge('c-norm-3nf', 'quiz-dbms-101', 'TESTED_IN');
    this.addEdge('c-indexing', 'quiz-dbms-101', 'TESTED_IN');
    this.addEdge('c-sec-sql-inj', 'quiz-dbms-101', 'TESTED_IN');
    this.addEdge('c-nosql-doc', 'quiz-nosql-graph', 'TESTED_IN');
    this.addEdge('c-cache-redis', 'quiz-nosql-graph', 'TESTED_IN');
    this.addEdge('c-acid-atomicity', 'quiz-acid-trans', 'TESTED_IN');
    this.addEdge('c-acid-isolation', 'quiz-acid-trans', 'TESTED_IN');
    this.addEdge('c-dist-2pc', 'quiz-acid-trans', 'TESTED_IN');
    this.addEdge('c-sec-sql-inj', 'quiz-app-sec', 'TESTED_IN');
    this.addEdge('c-sec-hmac', 'quiz-app-sec', 'TESTED_IN');

    // 6. Student Mastery / Weakness Edges
    this.addEdge('u-stud-01', 'c-rel-model', 'HAS_MASTERED', { score: 95 });
    this.addEdge('u-stud-01', 'c-norm-3nf', 'HAS_MASTERED', { score: 90 });
    this.addEdge('u-stud-01', 'c-dist-2pc', 'STRUGGLING_WITH', { score: 45, attempts: 2 });
    this.addEdge('u-stud-02', 'c-sec-sql-inj', 'HAS_MASTERED', { score: 100 });

    console.log('Graph Database seeded successfully.');
  }
}

const graphDB = new GraphDatabase();

module.exports = {
  graphDB
};
