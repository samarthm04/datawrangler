# DataWrangler — AI-Powered Data Wrangling System

**Student:** Samarth Madhivanan | 220907682 | ECE-C, Roll 35 | MIT Manipal
**Organisation:** KPMG Digital Lighthouse, Salarpuria Knowledge City, Hyderabad 500081
**Guides:** Dr. Shounak De (Internal) · Faizal Khan, Consultant KPMG (External)

---

## What is DataWrangler?

DataWrangler is a three-phase AI-assisted data cleaning and quality assurance system built for financial analysts at KPMG Digital Lighthouse.

| Phase | Description | Status |
|-------|-------------|--------|
| Phase 1 | Browser-based wrangling workbench (HTML/JS, client-side engine) | Complete |
| Phase 2 | Claude API integration + Python FastAPI backend for large datasets | Complete |
| Phase 3 | AI Audit Agent with QA certificates, semantic rule validation, audit trails | Designed (not built) |

This repository contains the complete Phase 1 + Phase 2 implementation.

---

## Architecture

```
Browser (index.html)
  ├── js/typeDetect.js   — INT→FLOAT→DATE→BOOL→STR cascade
  ├── js/ingest.js       — CSV/XLSX/JSON file loading
  ├── js/transforms.js   — 8 client-side transforms (<50k rows)
  ├── js/quality.js      — null%, dupe count, type error profiling
  ├── js/charts.js       — Chart.js auto-histograms
  ├── js/llm.js          — Claude API proxy + proposal card UX
  ├── js/log.js          — transform log + recipe/audit export
  └── js/app.js          — state management, UI wiring

FastAPI Backend (backend/)
  ├── POST /api/v1/transform    — execute Pandas transform, persist log
  ├── POST /api/v1/analyse      — Claude API proxy (schema only, no raw data)
  ├── POST /api/v1/session      — create wrangling session
  ├── GET  /api/v1/session/{id} — retrieve session + full log
  └── GET  /api/v1/export/{id}  — wrangling_recipe.json + audit_trail.json

illustrator.html — standalone Engine Illustrator (all 8 transforms animated)
```

**Privacy guarantee:** Raw dataset cell values NEVER leave the browser. Only a schema summary (column names, types, null%) is sent to the Claude API.

---

## Prerequisites

- Python 3.11+
- pip
- A modern browser (Chrome, Firefox, Safari)
- An Anthropic API key ([console.anthropic.com](https://console.anthropic.com))

---

## Setup & Run

### 1. Clone & enter the project

```bash
git clone <repo-url>
cd datawrangler
```

### 2. Configure environment

```bash
cp backend/.env.example backend/.env
# Edit backend/.env and fill in:
#   ANTHROPIC_API_KEY=sk-ant-...
#   DATABASE_URL=sqlite+aiosqlite:///./dev.db   (default — no extra setup)
```

### 3. Install Python dependencies

```bash
cd backend
pip install -r requirements.txt
```

### 4. Start the backend

```bash
uvicorn backend.main:app --reload
# OR, if you are already inside the backend/ directory:
uvicorn main:app --reload
```

The API will be available at `http://localhost:8000`.
Interactive docs: `http://localhost:8000/docs`

### 5. Open the frontend

No build step. Open directly in your browser:

```
frontend/index.html        — main workbench
frontend/illustrator.html  — engine illustrator
```

Or serve with any static file server:

```bash
cd frontend
python3 -m http.server 3000
# then open http://localhost:3000
```

---

## Environment Variables

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `ANTHROPIC_API_KEY` | Yes | — | Your Anthropic API key |
| `DATABASE_URL` | No | `sqlite+aiosqlite:///./dev.db` | SQLAlchemy async database URL |
| `CORS_ORIGIN` | No | `*` | Comma-separated allowed origins |

---

## The 8 Transforms

| Name | Description |
|------|-------------|
| `fillNulls` | Fill missing values (mean / median / mode / constant) |
| `dropNullRows` | Remove rows where a column is null |
| `deduplicate` | Drop duplicate rows (retain first occurrence) |
| `filterRows` | Keep rows matching a predicate (equals, contains, >, <, ≠) |
| `renameColumn` | Rename a column |
| `trimWhitespace` | Strip leading/trailing whitespace from string columns |
| `normaliseCase` | Convert case (lower / upper / title) |
| `typeCast` | Cast column to int / float / bool / str |

---

## Type Detection Cascade

For every column, DataWrangler runs: **INT → FLOAT → DATE → BOOL → STR**

The first type that all non-null values pass wins.

---

## LLM Integration (Phase 2)

1. Analyst types a natural-language instruction
2. Mode is auto-detected: **Chat** (question) vs **Command** (cleaning instruction)
3. In Command mode, a JSON action object is returned:
   ```json
   { "transform": "fillNulls", "column": "salary",
     "parameters": { "method": "median" }, "rationale": "..." }
   ```
4. A **Proposal Card** is shown — analyst must approve before the engine executes
5. If dataset > 50,000 rows, execution is offloaded to the FastAPI backend (Pandas)
6. The log entry records `source: "llm"` with `llmModel`, `llmRationale`, `llmPrompt`

---

## Export Formats

| File | Contents |
|------|----------|
| `dataset_clean.csv` | Cleaned dataset at any point |
| `wrangling_recipe.json` | Replayable ordered list of action objects |
| `audit_trail.json` | Full log with timestamps, row counts, duration, LLM metadata |
| `bundle.json` | All of the above in one file |

---

## Phase 3 Roadmap

Phase 3 will add an **AI Audit Agent** with three layers:

- **Requirements Layer** — ingest engagement-specific rules in plain English + KPMG universal templates
- **Wrangling Engine + LLM Interface** — Phase 1+2 engine with full audit log (already built)
- **AI Audit Agent** — semantic business rule validation, statistical distribution checks, structured verdicts (PASS / FLAG / REMEDIATE), closed-loop feedback to the engine

The Phase 3 extension points are already baked into Phase 2:
- The `sessions` and `log_entries` DB tables include nullable `verdict`, `flaggedRules`, `auditScore` columns
- The `ActionObject` Pydantic model has those same nullable fields for inheritance
- All FastAPI routes are versioned under `/api/v1/` — Phase 3 adds `/api/v2/` without breaking anything
- `wrangling_recipe.json` is already a replayable sequence of action objects, ready for the audit agent to replay and validate

---

## Project Structure

```
datawrangler/
├── frontend/
│   ├── index.html              Phase 1+2 workbench UI
│   ├── illustrator.html        Engine Illustrator (all 8 transforms, animRunId pattern)
│   └── js/
│       ├── app.js              Main app logic, state, UI routing
│       ├── ingest.js           File ingestion (PapaParse, SheetJS, JSON)
│       ├── typeDetect.js       Type detection cascade
│       ├── transforms.js       Client-side transform engine (all 8)
│       ├── quality.js          Quality dashboard renderer
│       ├── charts.js           Chart.js auto-chart generator
│       ├── llm.js              Claude API fetch wrapper, proposal card UX
│       ├── log.js              Transform log renderer and export
│       └── illustrator.js      Engine Illustrator animation logic
├── backend/
│   ├── main.py                 FastAPI app, CORS, route registration
│   ├── routes/
│   │   ├── transform.py        POST /api/v1/transform
│   │   ├── analyse.py          POST /api/v1/analyse
│   │   ├── session.py          GET/POST /api/v1/session/{id}
│   │   └── export.py           GET /api/v1/export/{session_id}
│   ├── core/
│   │   ├── transforms.py       All 8 Pandas transform functions
│   │   ├── llm.py              Claude API client, prompt builder, parser
│   │   ├── type_detect.py      Server-side type detection
│   │   └── quality.py          Server-side quality profiling
│   ├── models/
│   │   ├── action.py           ActionObject base class (Phase 3 extensible)
│   │   ├── session.py          Session and LogEntry schemas
│   │   └── transform.py        TransformRequest/Response schemas
│   ├── db/
│   │   ├── database.py         SQLAlchemy async engine, session factory
│   │   └── models.py           ORM models with Phase 3 nullable fields
│   ├── requirements.txt
│   └── .env.example
├── .gitignore
└── README.md
```
