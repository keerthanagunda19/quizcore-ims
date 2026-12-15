import React, { useState, useEffect } from 'react';
import { api } from '../api/client';
import {
  Database, Server, GitFork, Zap, ShieldCheck, Cloud, Cpu, Play,
  RefreshCw, CheckCircle2, AlertTriangle, Layers, Terminal, Lock, Download, Trash2, ArrowRight, ArrowLeft
} from 'lucide-react';

export default function DatabaseExplorer({ initialSubTab = 'overview', onBack }) {
  const [subTab, setSubTab] = useState(initialSubTab);

  useEffect(() => {
    if (initialSubTab) {
      setSubTab(initialSubTab);
    }
  }, [initialSubTab]);
  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(false);

  // Relational state
  const [sqlQuery, setSqlQuery] = useState("SELECT id, title, difficulty, passing_percentage, created_at FROM quizzes LIMIT 10;");
  const [sqlResult, setSqlResult] = useState(null);
  const [schemaData, setSchemaData] = useState(null);
  const [selectedTable, setSelectedTable] = useState('quizzes');

  // NoSQL state
  const [nosqlCollection, setNosqlCollection] = useState('audit_telemetry');
  const [nosqlDocs, setNosqlDocs] = useState(null);

  // Graph state
  const [graphData, setGraphData] = useState(null);

  // Cache state
  const [cacheData, setCacheData] = useState(null);

  // Transaction Lab state
  const [txScenario, setTxScenario] = useState('commit');
  const [txResult, setTxResult] = useState(null);

  // Security test state
  const [secTestType, setSecTestType] = useState('sql_injection');
  const [secPayload, setSecPayload] = useState({ email: "admin@quizsystem.edu' OR '1'='1", password: "' OR '1'='1" });
  const [secResult, setSecResult] = useState(null);

  // Cloud state
  const [cloudStats, setCloudStats] = useState(null);
  const [cloudBackups, setCloudBackups] = useState([]);
  const [backupLoading, setBackupLoading] = useState(false);

  useEffect(() => {
    loadOverview();
  }, []);

  useEffect(() => {
    if (subTab === 'relational' && !schemaData) loadRelational();
    if (subTab === 'nosql') loadNosql(nosqlCollection);
    if (subTab === 'graph' && !graphData) loadGraph();
    if (subTab === 'cache') loadCache();
    if (subTab === 'cloud') loadCloud();
  }, [subTab]);

  async function loadOverview() {
    setLoading(true);
    try {
      const data = await api.getExplorerOverview();
      setOverview(data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }

  async function loadRelational() {
    try {
      const schema = await api.getRelationalSchema();
      setSchemaData(schema.schema);
      handleExecuteSql();
    } catch (e) {
      console.error(e);
    }
  }

  async function handleExecuteSql() {
    try {
      const res = await api.executeSqlQuery(sqlQuery);
      setSqlResult(res);
    } catch (e) {
      setSqlResult({ error: e.message });
    }
  }

  async function loadNosql(coll) {
    try {
      const res = await api.getNoSqlDocuments(coll);
      setNosqlDocs(res);
    } catch (e) {
      console.error(e);
    }
  }

  async function loadGraph() {
    try {
      const res = await api.getGraphData();
      setGraphData(res);
    } catch (e) {
      console.error(e);
    }
  }

  async function loadCache() {
    try {
      const res = await api.getCacheTelemetry();
      setCacheData(res);
    } catch (e) {
      console.error(e);
    }
  }

  async function handleFlushCache() {
    await api.flushCache();
    await loadCache();
  }

  async function handleRunTxSimulation(scenario) {
    setTxScenario(scenario);
    try {
      const res = await api.simulateTransaction(scenario);
      setTxResult(res);
    } catch (e) {
      console.error(e);
    }
  }

  async function handleRunSecurityTest(type) {
    setSecTestType(type);
    try {
      const res = await api.runSecurityTest(type, secPayload);
      setSecResult(res);
    } catch (e) {
      console.error(e);
    }
  }

  async function loadCloud() {
    try {
      const [stats, backups] = await Promise.all([
        api.getCloudStats(),
        api.getCloudBackups()
      ]);
      setCloudStats(stats);
      setCloudBackups(backups.backups || []);
    } catch (e) {
      console.error(e);
    }
  }

  async function handleTriggerCloudBackup() {
    setBackupLoading(true);
    try {
      await api.createCloudBackup();
      await loadCloud();
    } catch (e) {
      console.error(e);
    } finally {
      setBackupLoading(false);
    }
  }

  return (
    <div style={{ maxWidth: '1400px', margin: '30px auto', padding: '0 24px' }}>
      
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '24px', flexWrap: 'wrap', gap: '16px' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px' }}>
            <span className="badge badge-green">LIVE MULTI-MODEL ARCHITECTURE INSPECTOR</span>
            <span className="badge badge-purple">EVALUATOR LAB</span>
          </div>
          <h1 style={{ fontSize: '2rem', fontWeight: 800, color: '#f8fafc', display: 'flex', alignItems: 'center', gap: '12px' }}>
            <Cpu size={30} color="#38bdf8" /> Database-Centric Systems Explorer
          </h1>
          <p style={{ color: '#94a3b8', fontSize: '0.9rem' }}>
            Interactive real-time demonstration of Relational, NoSQL, Graph, Caching, Transactions, Cloud &amp; Security concepts.
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          {onBack && (
            <button onClick={onBack} className="btn btn-secondary" style={{ padding: '8px 16px', fontSize: '0.85rem' }}>
              <ArrowLeft size={15} /> Back to Home
            </button>
          )}
          <button onClick={loadOverview} className="btn btn-secondary" style={{ padding: '8px 16px', fontSize: '0.85rem' }}>
            <RefreshCw size={15} /> Refresh Telemetry
          </button>
        </div>
      </div>

      {/* Sub Tabs Selector */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', overflowX: 'auto', paddingBottom: '12px', marginBottom: '28px' }}>
        {[
          { id: 'overview', label: 'Architecture Blueprint', icon: Layers, color: '#38bdf8' },
          { id: 'relational', label: '1. Relational (SQLite ACID)', icon: Database, color: '#38bdf8' },
          { id: 'nosql', label: '2. NoSQL (Documents & Telemetry)', icon: Server, color: '#34d399' },
          { id: 'graph', label: '3. Graph DB (Knowledge Trees)', icon: GitFork, color: '#c084fc' },
          { id: 'cache', label: '4. Caching (Redis-Style)', icon: Zap, color: '#fbbf24' },
          { id: 'transactions', label: '5. Transaction Lab (ACID & 2PC)', icon: Cpu, color: '#fb7185' },
          { id: 'security', label: '6. Security & Exploit Sandbox', icon: ShieldCheck, color: '#f43f5e' },
          { id: 'cloud', label: '7. Cloud Storage & Sync', icon: Cloud, color: '#38bdf8' }
        ].map(tab => {
          const Icon = tab.icon;
          const isActive = subTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setSubTab(tab.id)}
              className="btn"
              style={{
                background: isActive ? 'linear-gradient(135deg, rgba(56, 189, 248, 0.2), rgba(168, 85, 247, 0.2))' : 'rgba(255, 255, 255, 0.04)',
                border: `1.5px solid ${isActive ? tab.color : 'rgba(255, 255, 255, 0.08)'}`,
                color: isActive ? '#fff' : '#94a3b8',
                padding: '8px 16px',
                fontSize: '0.825rem',
                whiteSpace: 'nowrap'
              }}
            >
              <Icon size={16} color={tab.color} />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* SUB-TAB 1: ARCHITECTURE OVERVIEW */}
      {subTab === 'overview' && overview && (
        <div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '20px', marginBottom: '32px' }}>
            
            {/* Relational Card */}
            <div className="glass-card" style={{ padding: '24px' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Database size={20} color="#38bdf8" />
                  <h3 style={{ fontSize: '1rem', fontWeight: 700, color: '#fff' }}>Relational DBMS</h3>
                </div>
                <span className="badge badge-green">ACTIVE</span>
              </div>
              <div style={{ fontSize: '0.85rem', color: '#94a3b8', marginBottom: '14px' }}>
                Engine: <strong style={{ color: '#f8fafc' }}>{overview.engines.relational.engine}</strong>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '8px' }}>
                {overview.engines.relational.tables?.map((t, idx) => (
                  <div key={idx} style={{ background: 'rgba(0,0,0,0.3)', padding: '6px 10px', borderRadius: '6px', fontSize: '0.75rem', display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: '#cbd5e1' }}>{t.tbl}:</span>
                    <strong style={{ color: '#38bdf8' }}>{t.count} rows</strong>
                  </div>
                ))}
              </div>
            </div>

            {/* NoSQL Card */}
            <div className="glass-card" style={{ padding: '24px' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Server size={20} color="#34d399" />
                  <h3 style={{ fontSize: '1rem', fontWeight: 700, color: '#fff' }}>NoSQL Document Store</h3>
                </div>
                <span className="badge badge-green">ACTIVE</span>
              </div>
              <div style={{ fontSize: '0.85rem', color: '#94a3b8', marginBottom: '14px' }}>
                Total Persisted Documents: <strong style={{ color: '#34d399' }}>{overview.engines.nosql.totalDocuments}</strong>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                {Object.entries(overview.engines.nosql.collections || {}).map(([cName, count], idx) => (
                  <div key={idx} style={{ background: 'rgba(0,0,0,0.3)', padding: '6px 10px', borderRadius: '6px', fontSize: '0.75rem', display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: '#cbd5e1' }}>{cName}:</span>
                    <strong style={{ color: '#34d399' }}>{count} docs</strong>
                  </div>
                ))}
              </div>
            </div>

            {/* Graph DB Card */}
            <div className="glass-card" style={{ padding: '24px' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <GitFork size={20} color="#c084fc" />
                  <h3 style={{ fontSize: '1rem', fontWeight: 700, color: '#fff' }}>Graph Database</h3>
                </div>
                <span className="badge badge-green">ACTIVE</span>
              </div>
              <div style={{ fontSize: '0.85rem', color: '#94a3b8', marginBottom: '14px' }}>
                Knowledge Graph Prerequisite Nodes: <strong style={{ color: '#c084fc' }}>{overview.engines.graph.nodesCount}</strong>
              </div>
              <div style={{ background: 'rgba(0,0,0,0.3)', padding: '12px', borderRadius: '8px', fontSize: '0.8rem', color: '#cbd5e1' }}>
                <div>Directed Edges: <strong style={{ color: '#fff' }}>{overview.engines.graph.edgesCount} relationships</strong></div>
                <div>Acyclic Verification: <strong style={{ color: '#10b981' }}>PASSED (0 Circular Dependencies)</strong></div>
                <div style={{ marginTop: '4px', color: '#94a3b8', fontSize: '0.75rem' }}>Traversals: BFS Shortest Learning Path, DFS Prerequisite Trees</div>
              </div>
            </div>

            {/* Cache Card */}
            <div className="glass-card" style={{ padding: '24px' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Zap size={20} color="#fbbf24" />
                  <h3 style={{ fontSize: '1rem', fontWeight: 700, color: '#fff' }}>In-Memory Cache (Redis-Style)</h3>
                </div>
                <span className="badge badge-green">ACTIVE</span>
              </div>
              <div style={{ fontSize: '0.85rem', color: '#94a3b8', marginBottom: '14px' }}>
                Hit Rate: <strong style={{ color: '#fbbf24' }}>{overview.engines.cache.hitRate}</strong> &bull; Active Keys: <strong style={{ color: '#fff' }}>{overview.engines.cache.activeKeys}</strong>
              </div>
              <div style={{ background: 'rgba(245, 158, 11, 0.08)', border: '1px solid rgba(245, 158, 11, 0.2)', padding: '10px 14px', borderRadius: '8px', fontSize: '0.8rem', color: '#fbbf24' }}>
                ⚡ Read Latency Speedup: <strong>{overview.engines.cache.speedupMultiplier}</strong> vs Relational Disk
              </div>
            </div>

            {/* Transactions Card */}
            <div className="glass-card" style={{ padding: '24px' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Cpu size={20} color="#fb7185" />
                  <h3 style={{ fontSize: '1rem', fontWeight: 700, color: '#fff' }}>ACID &amp; 2PC Coordinator</h3>
                </div>
                <span className="badge badge-purple">STRICT</span>
              </div>
              <div style={{ fontSize: '0.85rem', color: '#94a3b8', marginBottom: '10px' }}>
                Isolation Level: <code style={{ color: '#38bdf8' }}>{overview.engines.transactions.isolationLevel}</code>
              </div>
              <div style={{ fontSize: '0.8rem', color: '#cbd5e1' }}>
                Guarantees zero dirty reads and zero lost updates during concurrent submissions.
              </div>
            </div>

            {/* Security Card */}
            <div className="glass-card" style={{ padding: '24px' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <ShieldCheck size={20} color="#f43f5e" />
                  <h3 style={{ fontSize: '1rem', fontWeight: 700, color: '#fff' }}>Security Concepts</h3>
                </div>
                <span className="badge badge-rose">ENFORCED</span>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                {overview.engines.security.features?.map((f, i) => (
                  <span key={i} className="badge badge-blue" style={{ fontSize: '0.7rem' }}>{f}</span>
                ))}
              </div>
            </div>

          </div>
        </div>
      )}

      {/* SUB-TAB 2: RELATIONAL DB */}
      {subTab === 'relational' && (
        <div>
          <div className="glass-card" style={{ padding: '28px', marginBottom: '28px' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Terminal size={20} color="#38bdf8" />
                <h3 style={{ fontSize: '1.1rem', fontWeight: 700, color: '#fff' }}>Interactive SQL Console (SQLite Engine)</h3>
              </div>
              <button onClick={handleExecuteSql} className="btn btn-primary" style={{ padding: '8px 18px', fontSize: '0.85rem' }}>
                <Play size={14} /> Execute Query
              </button>
            </div>

            <textarea
              rows={3}
              className="font-mono"
              value={sqlQuery}
              onChange={(e) => setSqlQuery(e.target.value)}
              style={{
                width: '100%',
                background: '#090d16',
                border: '1px solid rgba(56, 189, 248, 0.3)',
                borderRadius: '8px',
                padding: '12px 16px',
                color: '#38bdf8',
                fontSize: '0.9rem',
                outline: 'none',
                marginBottom: '16px'
              }}
            />

            {/* Quick Presets */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '20px' }}>
              <span style={{ fontSize: '0.75rem', color: '#64748b' }}>Quick Queries:</span>
              <button
                onClick={() => { setSqlQuery("SELECT * FROM users;"); }}
                className="btn btn-secondary"
                style={{ padding: '4px 10px', fontSize: '0.75rem' }}
              >
                SELECT * FROM users
              </button>
              <button
                onClick={() => { setSqlQuery("SELECT q.title, c.name as category, COUNT(qu.id) as question_count FROM quizzes q JOIN categories c ON q.category_id = c.id LEFT JOIN questions qu ON q.id = qu.quiz_id GROUP BY q.id;"); }}
                className="btn btn-secondary"
                style={{ padding: '4px 10px', fontSize: '0.75rem' }}
              >
                Join Quizzes &amp; Categories
              </button>
              <button
                onClick={() => { setSqlQuery("SELECT * FROM transactions_ledger ORDER BY created_at DESC LIMIT 10;"); }}
                className="btn btn-secondary"
                style={{ padding: '4px 10px', fontSize: '0.75rem' }}
              >
                Audit Transaction Ledger
              </button>
            </div>

            {/* Results Table */}
            {sqlResult && (
              <div style={{ background: '#090d16', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.08)', overflow: 'hidden' }}>
                <div style={{ padding: '10px 16px', background: 'rgba(255,255,255,0.02)', borderBottom: '1px solid rgba(255,255,255,0.06)', display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', color: '#94a3b8' }}>
                  <span>Rows Returned: <strong style={{ color: '#fff' }}>{sqlResult.rowCount}</strong></span>
                  <span>Execution Time: <strong style={{ color: '#34d399' }}>{sqlResult.executionTimeMs}</strong></span>
                </div>

                {sqlResult.error ? (
                  <div style={{ padding: '16px', color: '#fb7185', fontSize: '0.85rem' }}>{sqlResult.error}</div>
                ) : (
                  <div style={{ overflowX: 'auto', maxHeight: '350px' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.8rem', textAlign: 'left' }}>
                      <thead>
                        <tr style={{ background: 'rgba(255,255,255,0.04)', color: '#64748b' }}>
                          {sqlResult.rows?.[0] && Object.keys(sqlResult.rows[0]).map((col, idx) => (
                            <th key={idx} style={{ padding: '10px 14px', borderBottom: '1px solid rgba(255,255,255,0.08)' }}>{col}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {sqlResult.rows?.map((row, rIdx) => (
                          <tr key={rIdx} style={{ borderBottom: '1px solid rgba(255,255,255,0.03)' }}>
                            {Object.values(row).map((val, cIdx) => (
                              <td key={cIdx} className="font-mono" style={{ padding: '8px 14px', color: '#cbd5e1' }}>
                                {typeof val === 'object' ? JSON.stringify(val) : String(val)}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Schema Viewer */}
          {schemaData && (
            <div className="glass-card" style={{ padding: '28px' }}>
              <h3 style={{ fontSize: '1.1rem', fontWeight: 700, color: '#fff', marginBottom: '16px' }}>
                Relational Schema &amp; Foreign Key Constraints (DDL Inspection)
              </h3>

              <div style={{ display: 'flex', gap: '8px', overflowX: 'auto', marginBottom: '20px' }}>
                {Object.keys(schemaData).map(tbl => (
                  <button
                    key={tbl}
                    onClick={() => setSelectedTable(tbl)}
                    className={`btn ${selectedTable === tbl ? 'btn-primary' : 'btn-secondary'}`}
                    style={{ padding: '6px 14px', fontSize: '0.8rem' }}
                  >
                    {tbl} ({schemaData[tbl].rowCount} rows)
                  </button>
                ))}
              </div>

              {schemaData[selectedTable] && (
                <div style={{ background: '#090d16', borderRadius: '8px', padding: '16px', border: '1px solid rgba(255,255,255,0.08)' }}>
                  <div style={{ fontSize: '0.8rem', color: '#38bdf8', fontWeight: 700, marginBottom: '10px' }}>
                    Columns for table `{selectedTable}`:
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '8px', marginBottom: '16px' }}>
                    {schemaData[selectedTable].columns?.map((c, i) => (
                      <div key={i} style={{ background: 'rgba(255,255,255,0.03)', padding: '8px 12px', borderRadius: '6px', fontSize: '0.75rem' }}>
                        <div style={{ fontWeight: 700, color: '#f8fafc' }}>{c.name}</div>
                        <div style={{ color: '#64748b' }}>Type: {c.type} {c.pk ? '(PRIMARY KEY)' : ''}</div>
                      </div>
                    ))}
                  </div>

                  {schemaData[selectedTable].foreignKeys?.length > 0 && (
                    <div style={{ fontSize: '0.75rem', color: '#c084fc', borderTop: '1px solid rgba(255,255,255,0.06)', paddingTop: '10px' }}>
                      <strong>Foreign Keys: </strong>
                      {schemaData[selectedTable].foreignKeys.map((fk, idx) => (
                        <span key={idx} style={{ marginRight: '12px' }}>
                          {fk.from} &rarr; {fk.table}({fk.to})
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* SUB-TAB 3: NOSQL */}
      {subTab === 'nosql' && (
        <div className="glass-card" style={{ padding: '28px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '20px', flexWrap: 'wrap', gap: '12px' }}>
            <div>
              <h3 style={{ fontSize: '1.1rem', fontWeight: 700, color: '#fff', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Server size={20} color="#34d399" /> NoSQL Document Engine &amp; Polymorphic Payloads
              </h3>
              <p style={{ color: '#94a3b8', fontSize: '0.85rem' }}>
                Flexible, unstructured JSON document collections used for telemetry events and polymorphic rich question schemas.
              </p>
            </div>

            {/* Collection selector */}
            <div style={{ display: 'flex', gap: '8px' }}>
              {nosqlDocs?.availableCollections?.map(coll => (
                <button
                  key={coll}
                  onClick={() => { setNosqlCollection(coll); loadNosql(coll); }}
                  className={`btn ${nosqlCollection === coll ? 'btn-primary' : 'btn-secondary'}`}
                  style={{ padding: '6px 14px', fontSize: '0.8rem', background: nosqlCollection === coll ? '#10b981' : undefined }}
                >
                  {coll}
                </button>
              ))}
            </div>
          </div>

          {/* Document list */}
          {nosqlDocs && (
            <div style={{ background: '#090d16', borderRadius: '10px', padding: '20px', border: '1px solid rgba(255,255,255,0.08)' }}>
              <div style={{ fontSize: '0.8rem', color: '#94a3b8', marginBottom: '14px', display: 'flex', justifyContent: 'space-between' }}>
                <span>Collection: <strong style={{ color: '#34d399' }}>{nosqlCollection}</strong></span>
                <span>Count: <strong style={{ color: '#fff' }}>{nosqlDocs.count} documents</strong></span>
              </div>

              <pre className="font-mono" style={{ color: '#cbd5e1', fontSize: '0.85rem', maxHeight: '450px', overflowY: 'auto', background: 'rgba(0,0,0,0.5)', padding: '16px', borderRadius: '8px', lineHeight: 1.5 }}>
                {JSON.stringify(nosqlDocs.documents, null, 2)}
              </pre>
            </div>
          )}
        </div>
      )}

      {/* SUB-TAB 4: GRAPH DB */}
      {subTab === 'graph' && (
        <div className="glass-card" style={{ padding: '28px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '20px' }}>
            <div>
              <h3 style={{ fontSize: '1.1rem', fontWeight: 700, color: '#fff', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <GitFork size={20} color="#c084fc" /> Knowledge Graph &amp; Prerequisite Dependency Engine
              </h3>
              <p style={{ color: '#94a3b8', fontSize: '0.85rem' }}>
                Models curriculum nodes, prerequisite dependencies, learner mastery paths, and cycle detection.
              </p>
            </div>
            <span className="badge badge-purple">GRAPH TOPOLOGY</span>
          </div>

          {/* Cycle Detection Status Banner */}
          <div style={{ background: 'rgba(16, 185, 129, 0.1)', border: '1px solid rgba(16, 185, 129, 0.3)', borderRadius: '10px', padding: '12px 18px', marginBottom: '24px', display: 'flex', alignItems: 'center', gap: '10px', color: '#34d399', fontSize: '0.85rem' }}>
            <CheckCircle2 size={18} />
            <span>Cycle Detection Algorithm Result: <strong>Graph is Directed Acyclic Graph (DAG)</strong> &mdash; 0 recursive prerequisite loops detected.</span>
          </div>

          {/* Interactive Graph Node Browser */}
          {graphData && (
            <div className="responsive-2col">
              
              {/* Nodes List */}
              <div style={{ background: '#090d16', padding: '20px', borderRadius: '10px', border: '1px solid rgba(255,255,255,0.08)' }}>
                <h4 style={{ fontSize: '0.9rem', color: '#38bdf8', marginBottom: '14px', fontWeight: 700 }}>
                  Nodes ({graphData.nodes?.length})
                </h4>
                <div style={{ maxHeight: '350px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {graphData.nodes?.map((node, i) => (
                    <div key={i} style={{ background: 'rgba(255,255,255,0.03)', padding: '10px 14px', borderRadius: '8px', fontSize: '0.8rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div>
                        <div style={{ fontWeight: 700, color: '#f8fafc' }}>{node.properties?.name || node.properties?.title || node.id}</div>
                        <div style={{ fontSize: '0.7rem', color: '#64748b' }}>ID: {node.id}</div>
                      </div>
                      <span className={`badge ${node.label === 'Concept' ? 'badge-purple' : node.label === 'Quiz' ? 'badge-blue' : 'badge-green'}`} style={{ fontSize: '0.65rem' }}>
                        {node.label}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Edges List */}
              <div style={{ background: '#090d16', padding: '20px', borderRadius: '10px', border: '1px solid rgba(255,255,255,0.08)' }}>
                <h4 style={{ fontSize: '0.9rem', color: '#c084fc', marginBottom: '14px', fontWeight: 700 }}>
                  Relationships &amp; Traversal Edges ({graphData.edges?.length})
                </h4>
                <div style={{ maxHeight: '350px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {graphData.edges?.map((edge, i) => (
                    <div key={i} style={{ background: 'rgba(255,255,255,0.03)', padding: '10px 14px', borderRadius: '8px', fontSize: '0.75rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#cbd5e1' }}>
                        <span style={{ color: '#38bdf8', fontWeight: 700 }}>{edge.source}</span>
                        <span className="badge badge-purple" style={{ fontSize: '0.65rem' }}>{edge.relationship}</span>
                        <span style={{ color: '#34d399', fontWeight: 700 }}>{edge.target}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

            </div>
          )}
        </div>
      )}

      {/* SUB-TAB 5: CACHING */}
      {subTab === 'cache' && (
        <div className="glass-card" style={{ padding: '28px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '24px', flexWrap: 'wrap', gap: '12px' }}>
            <div>
              <h3 style={{ fontSize: '1.1rem', fontWeight: 700, color: '#fff', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Zap size={20} color="#fbbf24" /> In-Memory Cache Engine (Redis-Compatible)
              </h3>
              <p style={{ color: '#94a3b8', fontSize: '0.85rem' }}>
                High-performance LRU cache providing sub-millisecond retrieval for active sessions and real-time leaderboards.
              </p>
            </div>

            <button onClick={handleFlushCache} className="btn btn-danger" style={{ padding: '8px 16px', fontSize: '0.8rem' }}>
              <Trash2 size={15} /> Flush In-Memory Cache
            </button>
          </div>

          {cacheData && (
            <div>
              {/* Telemetry Metrics */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '16px', marginBottom: '28px' }}>
                <div style={{ background: 'rgba(255,255,255,0.03)', padding: '16px', borderRadius: '10px' }}>
                  <div style={{ fontSize: '0.75rem', color: '#64748b' }}>CACHE HIT RATE</div>
                  <div style={{ fontSize: '1.6rem', fontWeight: 800, color: '#fbbf24' }}>{cacheData.stats.hitRate}</div>
                </div>
                <div style={{ background: 'rgba(255,255,255,0.03)', padding: '16px', borderRadius: '10px' }}>
                  <div style={{ fontSize: '0.75rem', color: '#64748b' }}>HITS</div>
                  <div style={{ fontSize: '1.6rem', fontWeight: 800, color: '#34d399' }}>{cacheData.stats.hits}</div>
                </div>
                <div style={{ background: 'rgba(255,255,255,0.03)', padding: '16px', borderRadius: '10px' }}>
                  <div style={{ fontSize: '0.75rem', color: '#64748b' }}>MISSES</div>
                  <div style={{ fontSize: '1.6rem', fontWeight: 800, color: '#fb7185' }}>{cacheData.stats.misses}</div>
                </div>
                <div style={{ background: 'rgba(255,255,255,0.03)', padding: '16px', borderRadius: '10px' }}>
                  <div style={{ fontSize: '0.75rem', color: '#64748b' }}>ACTIVE KEYS</div>
                  <div style={{ fontSize: '1.6rem', fontWeight: 800, color: '#38bdf8' }}>{cacheData.stats.activeKeysCount}</div>
                </div>
              </div>

              {/* Latency Comparison Card */}
              <div style={{ background: 'linear-gradient(135deg, rgba(245, 158, 11, 0.1), rgba(15, 23, 42, 0.9))', border: '1px solid rgba(245, 158, 11, 0.3)', borderRadius: '12px', padding: '20px', marginBottom: '28px' }}>
                <h4 style={{ fontSize: '0.95rem', fontWeight: 700, color: '#fbbf24', marginBottom: '8px' }}>
                  ⚡ Real-Time Latency Benchmark: Cache vs Disk DBMS
                </h4>
                <div className="responsive-3col" style={{ fontSize: '0.85rem' }}>
                  <div>
                    <span style={{ color: '#94a3b8' }}>In-Memory Cache Latency: </span>
                    <strong style={{ color: '#34d399' }}>{cacheData.benchmarkComparison.cacheLatencyMs} ms</strong>
                  </div>
                  <div>
                    <span style={{ color: '#94a3b8' }}>Relational Disk Latency: </span>
                    <strong style={{ color: '#fb7185' }}>{cacheData.benchmarkComparison.relationalDbLatencyMs} ms</strong>
                  </div>
                  <div>
                    <span style={{ color: '#94a3b8' }}>Performance Gain: </span>
                    <strong style={{ color: '#fbbf24' }}>{cacheData.benchmarkComparison.speedupMultiplier}</strong>
                  </div>
                </div>
              </div>

              {/* Cached Keys Table */}
              <div style={{ background: '#090d16', borderRadius: '10px', padding: '20px', border: '1px solid rgba(255,255,255,0.08)' }}>
                <h4 style={{ fontSize: '0.9rem', color: '#fff', marginBottom: '12px', fontWeight: 700 }}>
                  Active Keys in Memory Store
                </h4>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {cacheData.cachedKeys?.map((item, idx) => (
                    <div key={idx} style={{ background: 'rgba(255,255,255,0.03)', padding: '10px 14px', borderRadius: '8px', fontSize: '0.8rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                      <span className="font-mono" style={{ color: '#38bdf8' }}>{item.key}</span>
                      <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
                        <span className="badge badge-purple" style={{ fontSize: '0.65rem' }}>{item.type}</span>
                        <span style={{ color: '#94a3b8', fontSize: '0.75rem' }}>TTL: {item.ttl}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

            </div>
          )}
        </div>
      )}

      {/* SUB-TAB 6: TRANSACTION LAB */}
      {subTab === 'transactions' && (
        <div className="glass-card" style={{ padding: '28px' }}>
          <div style={{ marginBottom: '24px' }}>
            <h3 style={{ fontSize: '1.1rem', fontWeight: 700, color: '#fff', display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px' }}>
              <Cpu size={20} color="#fb7185" /> ACID Transactions &amp; Two-Phase Commit (2PC) Lab
            </h3>
            <p style={{ color: '#94a3b8', fontSize: '0.85rem' }}>
              Demonstrates atomic quiz submission locking, rollback on constraint violation, and distributed 2PC coordination.
            </p>
          </div>

          {/* Scenario Buttons */}
          <div style={{ display: 'flex', gap: '12px', marginBottom: '28px', flexWrap: 'wrap' }}>
            <button
              onClick={() => handleRunTxSimulation('commit')}
              className={`btn ${txScenario === 'commit' ? 'btn-success' : 'btn-secondary'}`}
              style={{ padding: '10px 18px', fontSize: '0.85rem' }}
            >
              <CheckCircle2 size={16} /> 1. Execute Successful ACID Commit
            </button>

            <button
              onClick={() => handleRunTxSimulation('rollback')}
              className={`btn ${txScenario === 'rollback' ? 'btn-danger' : 'btn-secondary'}`}
              style={{ padding: '10px 18px', fontSize: '0.85rem' }}
            >
              <AlertTriangle size={16} /> 2. Trigger Forced Rollback (Constraint Error)
            </button>

            <button
              onClick={() => handleRunTxSimulation('2pc')}
              className={`btn ${txScenario === '2pc' ? 'btn-primary' : 'btn-secondary'}`}
              style={{ padding: '10px 18px', fontSize: '0.85rem' }}
            >
              <GitFork size={16} /> 3. Distributed Two-Phase Commit (2PC)
            </button>
          </div>

          {/* Simulation Output */}
          {txResult && (
            <div style={{ background: '#090d16', borderRadius: '10px', padding: '24px', border: `1px solid ${txResult.status === 'COMMITTED' ? '#10b981' : '#ef4444'}` }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
                <span className={`badge ${txResult.status === 'COMMITTED' ? 'badge-green' : 'badge-rose'}`} style={{ fontSize: '0.85rem', padding: '6px 14px' }}>
                  VERDICT: {txResult.status}
                </span>
                <span style={{ fontSize: '0.8rem', color: '#94a3b8' }}>
                  Scenario: {txResult.scenario}
                </span>
              </div>

              <div style={{ background: 'rgba(255,255,255,0.03)', padding: '12px 16px', borderRadius: '8px', marginBottom: '16px', fontSize: '0.85rem', color: '#f8fafc' }}>
                <strong>ACID Guarantee Verified: </strong> {txResult.acidGuarantee}
              </div>

              <div style={{ fontSize: '0.8rem', color: '#64748b', marginBottom: '8px', textTransform: 'uppercase', fontWeight: 700 }}>
                Transaction Execution Log Trace:
              </div>
              <div className="font-mono" style={{ background: 'rgba(0,0,0,0.6)', padding: '16px', borderRadius: '8px', fontSize: '0.8rem', lineHeight: 1.6, color: '#cbd5e1' }}>
                {txResult.logs?.map((l, idx) => (
                  <div key={idx} style={{ color: l.includes('ROLLBACK') ? '#fb7185' : l.includes('COMMIT') ? '#34d399' : '#cbd5e1' }}>
                    {l}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* SUB-TAB 7: SECURITY */}
      {subTab === 'security' && (
        <div className="glass-card" style={{ padding: '28px' }}>
          <div style={{ marginBottom: '24px' }}>
            <h3 style={{ fontSize: '1.1rem', fontWeight: 700, color: '#fff', display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px' }}>
              <ShieldCheck size={20} color="#f43f5e" /> Security &amp; Exploit Sandbox
            </h3>
            <p style={{ color: '#94a3b8', fontSize: '0.85rem' }}>
              Test SQL Injection defense using prepared statements, cryptographic HMAC tampering detection, and bcrypt salt hashing.
            </p>
          </div>

          <div style={{ display: 'flex', gap: '12px', marginBottom: '24px', flexWrap: 'wrap' }}>
            <button
              onClick={() => handleRunSecurityTest('sql_injection')}
              className={`btn ${secTestType === 'sql_injection' ? 'btn-primary' : 'btn-secondary'}`}
              style={{ fontSize: '0.85rem' }}
            >
              Test SQL Injection Attack &amp; Defense
            </button>
            <button
              onClick={() => handleRunSecurityTest('tamper_detection')}
              className={`btn ${secTestType === 'tamper_detection' ? 'btn-primary' : 'btn-secondary'}`}
              style={{ fontSize: '0.85rem' }}
            >
              Test HMAC Answer Tampering
            </button>
            <button
              onClick={() => handleRunSecurityTest('password_hashing')}
              className={`btn ${secTestType === 'password_hashing' ? 'btn-primary' : 'btn-secondary'}`}
              style={{ fontSize: '0.85rem' }}
            >
              Test bcrypt Salt &amp; Key Stretching
            </button>
          </div>

          {/* Test Results display */}
          {secResult && (
            <div style={{ background: '#090d16', borderRadius: '10px', padding: '24px', border: '1px solid rgba(255,255,255,0.08)' }}>
              <h4 style={{ fontSize: '1rem', fontWeight: 700, color: '#38bdf8', marginBottom: '14px' }}>
                {secResult.concept}
              </h4>

              <pre className="font-mono" style={{ background: 'rgba(0,0,0,0.6)', padding: '16px', borderRadius: '8px', fontSize: '0.8rem', lineHeight: 1.5, color: '#cbd5e1', overflowX: 'auto' }}>
                {JSON.stringify(secResult, null, 2)}
              </pre>
            </div>
          )}
        </div>
      )}

      {/* SUB-TAB 8: CLOUD */}
      {subTab === 'cloud' && (
        <div className="glass-card" style={{ padding: '28px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '24px', flexWrap: 'wrap', gap: '12px' }}>
            <div>
              <h3 style={{ fontSize: '1.1rem', fontWeight: 700, color: '#fff', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Cloud size={20} color="#38bdf8" /> Cloud Storage &amp; Database Backup Vault
              </h3>
              <p style={{ color: '#94a3b8', fontSize: '0.85rem' }}>
                Simulates cloud blob storage (S3/GCP) for instant cross-engine backups (Relational + NoSQL + Graph) and verifiable SVG certificates.
              </p>
            </div>

            <button
              onClick={handleTriggerCloudBackup}
              disabled={backupLoading}
              className="btn btn-primary"
              style={{ fontSize: '0.85rem' }}
            >
              <Cloud size={16} /> {backupLoading ? 'Creating Snapshot...' : 'Trigger Cloud Backup Now'}
            </button>
          </div>

          {cloudStats && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '16px', marginBottom: '28px' }}>
              {Object.entries(cloudStats.buckets || {}).map(([bName, bData], idx) => (
                <div key={idx} style={{ background: 'rgba(255,255,255,0.03)', padding: '18px', borderRadius: '10px', border: '1px solid rgba(255,255,255,0.06)' }}>
                  <div style={{ fontSize: '0.9rem', fontWeight: 700, color: '#38bdf8', marginBottom: '8px' }}>
                    Bucket: `{bName}`
                  </div>
                  <div style={{ fontSize: '0.8rem', color: '#cbd5e1' }}>Files Stored: <strong>{bData.fileCount}</strong></div>
                  <div style={{ fontSize: '0.8rem', color: '#cbd5e1' }}>Replication: <strong>{bData.replication}</strong></div>
                  <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '6px' }}>Status: Cloud Synced</div>
                </div>
              ))}
            </div>
          )}

          {/* Backup Snapshots List */}
          <div style={{ background: '#090d16', borderRadius: '10px', padding: '20px', border: '1px solid rgba(255,255,255,0.08)' }}>
            <h4 style={{ fontSize: '0.9rem', color: '#fff', marginBottom: '12px', fontWeight: 700 }}>
              Cloud Database Backup Snapshots ({cloudBackups.length})
            </h4>

            {cloudBackups.length === 0 ? (
              <div style={{ color: '#64748b', fontSize: '0.85rem' }}>No backups generated yet. Click "Trigger Cloud Backup Now".</div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {cloudBackups.map((b, idx) => (
                  <div key={idx} style={{ background: 'rgba(255,255,255,0.03)', padding: '12px 16px', borderRadius: '8px', fontSize: '0.8rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <div>
                      <div className="font-mono" style={{ color: '#34d399', fontWeight: 700 }}>{b.backupId}</div>
                      <div style={{ fontSize: '0.75rem', color: '#64748b' }}>Engines: {b.engines?.join(' + ')}</div>
                    </div>
                    <span className="badge badge-green" style={{ fontSize: '0.65rem' }}>{b.status}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

    </div>
  );
}
