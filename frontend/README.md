# EchoShield — AI-Powered Digital Crime Evidence Management & Investigation Platform

EchoShield is a modern, security-focused web platform designed for incident response teams, cyber-forensic examiners, and security administrators to collect, organize, analyze, preserve, and verify digital crime evidence.

---

## 🛡️ Key Features

- **Secure Authentication & Role-Based Access Control**:
  - Roles: `USER`, `INVESTIGATOR`, `ADMIN`
  - Persistent Supabase session lifecycle with secure protected route guards.
- **Incident & Case Management (`/cases`)**:
  - Full case lifecycle (`OPEN`, `IN_PROGRESS`, `ON_HOLD`, `CLOSED`, `ARCHIVED`).
  - Priority levels (`LOW`, `MEDIUM`, `HIGH`, `CRITICAL`).
  - Search, multi-attribute filtering, and incident chronology.
- **Cryptographic Evidence Integrity (`/evidence/:evidenceId`)**:
  - Automatic **SHA-256** checksum generation using native Web Crypto API.
  - Interactive hash verification tool for re-authenticating local files.
  - Multi-format artifact support (documents, packet captures, logs, memory dumps, media).
- **Comprehensive Case Hub (`/cases/:caseId`)**:
  - **Overview**: Executive synopsis and incident metrics.
  - **Evidence Vault**: Artifact listing, hash fingerprints, download.
  - **Timeline**: Chronological incident progression & manual milestone logging.
  - **Notes**: Investigator observation logs with confidential clearance flags.
  - **AI Analysis Pipeline**: Advisory text extraction, entity recognition, and entropy scanning.
  - **Dossier Reports**: Automated investigation report builder with JSON/print export.
  - **Chain of Custody**: Filtered audit ledger recording every access and modification.
- **Global Forensic Search (`/search`)**:
  - Cross-entity search across cases, evidence files, and cryptographic hashes.
- **Administrator Console (`/admin`)**:
  - System directory management, role clearance assignments, and global audit log streaming.

---

## 📂 Project Architecture

```
EchoShield/
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── components/
│   │   │   └── layout/
│   │   │       └── AppLayout.jsx         # Command center sidebar & topbar
│   │   ├── context/
│   │   │   ├── AuthContext.jsx           # Supabase Auth session & state
│   │   │   └── ToastContext.jsx          # Security toast notification provider
│   │   ├── lib/
│   │   │   └── supabase.js               # Supabase client instantiation
│   │   ├── pages/
│   │   │   ├── admin/                    # Admin dashboard, users, audit logs
│   │   │   ├── auth/                     # Login, Register, Unauthorized
│   │   │   ├── cases/                    # CasesList, CaseDetails (7 tabs)
│   │   │   ├── dashboard/                # User/Investigator Dashboard
│   │   │   ├── evidence/                 # EvidenceDetails & Integrity inspector
│   │   │   ├── profile/                  # User credentials & clearance badge
│   │   │   ├── search/                   # Global forensic search engine
│   │   │   └── settings/                 # Security policies & preferences
│   │   ├── routes/
│   │   │   └── ProtectedRoute.jsx        # RBAC route guard
│   │   ├── services/
│   │   │   ├── analysisService.js        # AI analysis pipeline & queue
│   │   │   ├── auditService.js           # Tamper-evident audit logging
│   │   │   ├── authService.js            # Auth wrapper
│   │   │   ├── caseService.js            # Case management CRUD & stats
│   │   │   ├── evidenceService.js        # Evidence management & verification
│   │   │   ├── noteService.js            # Case investigator notes
│   │   │   ├── notificationService.js    # In-app alerts & notifications
│   │   │   ├── profileService.js         # User profile & badge data
│   │   │   ├── reportService.js          # Investigation dossier generator
│   │   │   └── timelineService.js        # Chronological event tracking
│   │   ├── utils/
│   │   │   └── crypto.js                 # SHA-256 Web Crypto hashing & formatting
│   │   ├── App.jsx                       # Full application routing table
│   │   ├── index.css                     # EchoShield Cyber-Forensics Design System
│   │   └── main.jsx
│   ├── .env.example
│   └── package.json
```

---

## 🗄️ Supabase PostgreSQL Database Schema (Reference DDL)

To mirror the application tables in your remote Supabase instance, execute the following SQL:

```sql
-- 1. Profiles Table
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID REFERENCES auth.users(id) ON DELETE CASCADE PRIMARY KEY,
  email TEXT NOT NULL,
  full_name TEXT,
  phone TEXT,
  role TEXT DEFAULT 'USER',
  department TEXT DEFAULT 'Cyber Incident Response Team (CIRT)',
  avatar_url TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Cases Table
CREATE TABLE IF NOT EXISTS public.cases (
  id TEXT PRIMARY KEY,
  case_number TEXT UNIQUE NOT NULL,
  title TEXT NOT NULL,
  description TEXT,
  category TEXT DEFAULT 'Digital Forensics',
  priority TEXT DEFAULT 'MEDIUM',
  status TEXT DEFAULT 'OPEN',
  incident_date TEXT,
  location TEXT,
  created_by TEXT,
  creator_email TEXT,
  assigned_to TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  closed_at TIMESTAMPTZ
);

-- 3. Evidence Table
CREATE TABLE IF NOT EXISTS public.evidence (
  id TEXT PRIMARY KEY,
  case_id TEXT REFERENCES public.cases(id) ON DELETE CASCADE,
  file_name TEXT NOT NULL,
  file_type TEXT,
  file_size BIGINT,
  file_url TEXT,
  hash TEXT NOT NULL,
  hash_algorithm TEXT DEFAULT 'SHA-256',
  description TEXT,
  category TEXT,
  source TEXT,
  status TEXT DEFAULT 'SECURED',
  integrity_status TEXT DEFAULT 'VERIFIED',
  uploaded_by TEXT,
  uploader_email TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 4. Timeline Events Table
CREATE TABLE IF NOT EXISTS public.timeline_events (
  id TEXT PRIMARY KEY,
  case_id TEXT REFERENCES public.cases(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  event_type TEXT,
  event_time TIMESTAMPTZ DEFAULT NOW(),
  created_by TEXT,
  creator_email TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 5. Notes Table
CREATE TABLE IF NOT EXISTS public.notes (
  id TEXT PRIMARY KEY,
  case_id TEXT REFERENCES public.cases(id) ON DELETE CASCADE,
  title TEXT,
  content TEXT NOT NULL,
  is_confidential BOOLEAN DEFAULT FALSE,
  author_id TEXT,
  author_email TEXT,
  author_name TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 6. AI Analysis Table
CREATE TABLE IF NOT EXISTS public.ai_analysis (
  id TEXT PRIMARY KEY,
  case_id TEXT REFERENCES public.cases(id) ON DELETE CASCADE,
  evidence_id TEXT,
  evidence_file_name TEXT,
  analysis_type TEXT,
  status TEXT DEFAULT 'COMPLETED',
  result JSONB,
  confidence NUMERIC,
  model TEXT,
  requested_by TEXT,
  requested_by_email TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  completed_at TIMESTAMPTZ DEFAULT NOW()
);

-- 7. Audit Logs Table
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id TEXT PRIMARY KEY,
  case_id TEXT,
  evidence_id TEXT,
  user_id TEXT,
  user_email TEXT,
  user_role TEXT,
  action TEXT NOT NULL,
  description TEXT,
  metadata JSONB,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable Row Level Security (RLS)
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cases ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.evidence ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.timeline_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_analysis ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
```

---

## 🚀 Getting Started

1. Navigate to the frontend directory:
   ```bash
   cd frontend
   ```
2. Copy environment template and configure Supabase keys:
   ```bash
   cp .env.example .env
   ```
3. Start the development server:
   ```bash
   npm run dev
   ```
4. Access the EchoShield Terminal at `http://localhost:5173`.
