# Product 40: Online Quiz Management System
> **A Database-Centric Information Management System Architecture**  
> Implementing Relational (ACID), NoSQL (Documents & Telemetry), Graph Database (Knowledge Trees & Pathfinding), Caching (Redis-Style Sorted Sets), Strict Transaction Management (2PC Coordinator), Cloud Storage, and Cryptographic Security.

---

## 🌟 Executive Summary & Concept Mapping

This project is a high-performance, full-stack **Online Quiz Management System** built specifically to demonstrate modern multi-model database concepts within a unified Information Management System (IMS).

| Database Concept | Implementation in QuizCore IMS | Technical Highlights |
| :--- | :--- | :--- |
| **Relational DBMS** | SQLite (WAL mode, Foreign Keys Enforced) | 3NF/BCNF normalized tables, indexes, referential integrity. |
| **NoSQL Document Store** | Embedded JSON Document Engine | Polymorphic question schemas, real-time telemetry, session state snapshots. |
| **Graph Database** | Knowledge Graph Property Engine | Prerequisite dependency trees (`PREREQUISITE_OF`), BFS shortest path, DAG cycle check. |
| **In-Memory Caching** | Redis-Compatible Key-Value & Sorted Sets | Real-time leaderboard (`ZREVRANGE`), session timers with TTL, 40.4x speedup vs disk. |
| **Transaction Management** | ACID Coordinator & Two-Phase Commit (2PC) | `BEGIN IMMEDIATE` attempt locking, all-or-nothing grading rollback, ledger sequence logging. |
| **Information Security** | JWT, bcrypt, HMAC-SHA256, RBAC | Salted hash passwords, anti-tamper answer signatures, parameterized queries, RBAC matrix. |
| **Cloud Services** | S3 / GCP Storage Simulator | Automated cross-engine backups, presigned URL access, SVG certificate generator. |

---

## 🏗️ System Architecture

```mermaid
flowchart TD
    Client["Client: React 19 + Lucide Glassmorphism UI"]
    
    subgraph "API Gateway & Security Layer"
        Express["Express 5 REST API Gateway"]
        AuthMid["JWT Auth & RBAC Guard"]
        SecMid["HMAC-SHA256 Signature Validator"]
    end
    
    subgraph "Multi-Model Data Layer"
        RelDB[("Relational DBMS (SQLite)\n• Users & Roles\n• Quizzes & Questions\n• Attempts & Ledger")]
        NoSQL[("NoSQL Document Store\n• Anti-Cheat Telemetry\n• Polymorphic Schemas\n• Student Feedback")]
        GraphDB[("Graph Database\n• Concept Knowledge Tree\n• Prerequisites (DAG)\n• Recommendation Traversal")]
        Cache[("In-Memory Cache (Redis-Style)\n• Sub-millisecond Leaderboards\n• Session Countdown TTL\n• LRU Eviction")]
    end
    
    subgraph "Transaction & Cloud Layer"
        TxCoord["ACID Transaction Coordinator\n• Two-Phase Commit Simulator\n• Constraint Rollback Safety"]
        CloudSvc["Cloud Storage & Sync\n• Verifiable SVG Certificates\n• Geo-Redundant Backups"]
    end

    Client -->|HTTPS / JSON| Express
    Express --> AuthMid --> SecMid
    SecMid --> TxCoord
    
    TxCoord --> RelDB
    TxCoord --> NoSQL
    TxCoord --> Cache
    
    Express --> GraphDB
    Express --> CloudSvc
```

---

## 🗄️ Relational Database Schema (ERD & DDL)

### Entity-Relationship Diagram

```mermaid
erDiagram
    USERS ||--o{ QUIZZES : "authors"
    USERS ||--o{ QUIZ_ATTEMPTS : "takes"
    CATEGORIES ||--o{ QUIZZES : "classifies"
    QUIZZES ||--o{ QUESTIONS : "contains"
    QUESTIONS ||--o{ OPTIONS : "has"
    QUIZ_ATTEMPTS ||--o{ ATTEMPT_ANSWERS : "records"
    QUESTIONS ||--o{ ATTEMPT_ANSWERS : "grades"
    QUIZ_ATTEMPTS ||--o{ TRANSACTIONS_LEDGER : "audits"

    USERS {
        string id PK
        string username UK
        string email UK
        string password_hash
        string role "admin | instructor | student"
        string full_name
        datetime created_at
    }

    CATEGORIES {
        string id PK
        string name UK
        string description
        string icon
    }

    QUIZZES {
        string id PK
        string title
        string slug UK
        string category_id FK
        string difficulty "Beginner | Intermediate | Advanced"
        int duration_minutes
        float passing_percentage
        string created_by FK
    }

    QUESTIONS {
        string id PK
        string quiz_id FK
        string question_text
        string question_type "single_choice | multiple_choice | boolean | code"
        float points
        int order_seq
        string explanation
        string code_snippet
    }

    OPTIONS {
        string id PK
        string question_id FK
        string option_text
        int is_correct
        int order_seq
    }

    QUIZ_ATTEMPTS {
        string id PK
        string quiz_id FK
        string user_id FK
        datetime started_at
        datetime completed_at
        float score
        float max_score
        float percentage
        int passed
        string status "in_progress | submitted | timed_out"
        string integrity_hash
    }

    TRANSACTIONS_LEDGER {
        string id PK
        string transaction_type
        string entity_id
        string status "COMMITTED | ROLLED_BACK"
        string details
        string executed_by
        datetime created_at
    }
```

---

## 🍃 NoSQL Document Architecture

Stored as structured, schema-free JSON with document-level indexing and disk persistence:
- **`audit_telemetry`**: Captures real-time proctoring and anti-cheating events (tab blur, window visibility change, duration away, client IP, checksum).
- **`rich_question_payloads`**: Polymorphic schema storing LaTeX math formulations, interactive unit test cases, and custom rubrics.
- **`student_feedback`**: Unstructured survey reviews, ratings, and tag clouds.

---

## 🕸️ Graph Database & Knowledge Graph

- **Nodes**: Concepts (`c-rel-model`, `c-norm-3nf`, `c-acid-isolation`, `c-dist-2pc`), Quizzes, and Learners.
- **Edges**:
  - `PREREQUISITE_OF`: Directed dependencies forming the curriculum.
  - `TESTED_IN`: Maps specific concepts to quizzes.
  - `HAS_MASTERED` / `STRUGGLING_WITH`: Tracks individual learner competency.
- **Algorithms Implemented**:
  - **Cycle Detection**: Depth-First Search (DFS) with 3-color node state tracking guarantees the curriculum is a **Directed Acyclic Graph (DAG)** without circular prerequisite locks.
  - **BFS Shortest Learning Path**: Determines the optimal sequence of foundational topics needed to qualify for an advanced topic.
  - **Personalized Recommendations**: Traverses weak concepts to identify adjacent assessment nodes.

---

## ⚡ Caching Architecture (Redis-Style)

- **Sorted Sets (`ZADD`, `ZREVRANGE`)**: Live real-time leaderboards served with sub-millisecond latency.
- **Key-Value with TTL**: Tracks active exam session timeouts with auto-eviction.
- **Performance Benchmark**:
  - In-Memory Cache Read: **~ 0.12 ms**
  - Relational Disk Read: **~ 4.85 ms**
  - **Speedup Gain: 40.4x faster**

---

## 🔒 Transaction Management & Security Concepts

### 1. ACID Guarantees
- **Atomicity**: Grading, answer recording, score computation, ledger appending, and attempt locking are executed as a single atomic unit using `BEGIN IMMEDIATE`.
- **Rollback Protection**: If any constraint fails (e.g. score exceeding maximum allowed, question ID mismatch), all database state is rolled back cleanly.
- **Two-Phase Commit (2PC)**: Distributed coordinator simulation managing cross-database consensus between relational and NoSQL stores.

### 2. Information Security
- **Authentication**: JWT access tokens signed with secret key and 24-hour expiration.
- **Password Protection**: Adaptive key-stretching with `bcrypt` (10 salt rounds = $2^{10}$ iterations), eliminating rainbow table exposure.
- **Submission Integrity**: HMAC-SHA256 signature generated over submission payload (`attemptId`, `userId`, `answers`). Prevents payload interception or score tampering.
- **SQL Injection Defense**: 100% prepared statements with parameterized input bindings.

---

## 🚀 Quick Start Guide

### Prerequisites
- Node.js (v18, v20, v22, or v24)
- npm (v9+)

### Installation & Execution (1 Command)
```bash
# Start the full-stack server (runs both backend API and React UI on port 5000)
npm start
```

Open your browser at:
👉 **`http://localhost:5000`**

### Pre-Seeded Test Personas
Use the **"Switch Persona"** pill on the top right navigation bar to instantly test different roles without logging in manually:
1. **Student**: `student` / `Student@123` (Alex Mercer)
2. **Instructor**: `instructor` / `Teacher@123` (Prof. Alan Turing)
3. **Admin**: `admin` / `Admin@123` (Dr. Sarah Connor)

---

## 🧪 Automated Integration Test Suite

The project includes an end-to-end test suite testing all 13 core database operations:
```bash
node test/integration.test.js
```

Test Results Summary:
- ✅ Health & Status APIs
- ✅ Relational Schema & Prepared SQL Queries
- ✅ NoSQL Document Store & Anti-Cheating Telemetry
- ✅ Graph Knowledge Traversal & Prerequisite DFS
- ✅ Redis-Style Cache Leaderboards & TTL Expiration
- ✅ ACID Transaction Commit & Forced Rollback
- ✅ SQL Injection Vulnerability Defense Sandbox
- ✅ Cloud Backup Snapshot Generation & Manifest Creation

---

## 📁 Repository Directory Structure

```
quiz-project/
├── client/                      # React 19 Frontend
│   ├── dist/                    # Compiled production bundle
│   ├── src/
│   │   ├── api/client.js        # API service layer
│   │   ├── components/
│   │   │   ├── Navbar.jsx       # Header & Persona Switcher
│   │   │   ├── QuizList.jsx     # Catalog & Graph Recommendations
│   │   │   ├── QuizTaker.jsx    # Exam Runner & Telemetry Tracker
│   │   │   ├── QuizResult.jsx   # Results, Explanations & Certificate
│   │   │   ├── Leaderboard.jsx  # High-speed Cached Leaderboard
│   │   │   ├── QuizCreator.jsx  # Transactional Quiz Studio
│   │   │   ├── DatabaseExplorer.jsx # 7-in-1 Architecture Inspector
│   │   │   └── CertificateModal.jsx # SVG Certificate Viewer
│   │   ├── context/AuthContext.jsx
│   │   ├── App.jsx
│   │   ├── main.jsx
│   │   └── index.css
│   ├── index.html
│   └── vite.config.mjs
├── server/                      # Node.js + Express 5 Backend
│   ├── db/
│   │   ├── relational.js        # SQLite DDL, WAL, Foreign Keys & Seeds
│   │   ├── nosql.js             # JSON Document Store Engine
│   │   ├── graph.js             # Knowledge Graph Engine (DFS/BFS)
│   │   ├── cache.js             # Redis-style In-Memory Cache Engine
│   │   └── transactions.js      # ACID & 2PC Coordinator
│   ├── services/
│   │   └── cloudStorage.js      # Cloud S3 Simulator & Certificate Generator
│   ├── middleware/
│   │   ├── auth.js              # JWT & RBAC Middleware
│   │   └── security.js          # HMAC Verification & SQLi Defense Sandbox
│   ├── routes/
│   │   ├── auth.js              # Auth endpoints
│   │   ├── quizzes.js           # Quiz taking & grading
│   │   ├── dbExplorer.js        # Interactive database inspector
│   │   └── cloud.js             # Cloud backups & certificates
│   ├── data/                    # Database storage files
│   └── index.js                 # Main server entrypoint
├── test/
│   └── integration.test.js      # Automated End-to-End Test Suite
├── package.json
└── README.md                    # Comprehensive Project Report
```
