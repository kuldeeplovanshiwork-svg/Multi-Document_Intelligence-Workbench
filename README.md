# Multi-Document Intelligence Workbench

A local-first web application where users upload multiple documents (`.pdf`, `.docx`, `.txt`, `.md`, `.csv`, `.json`), enter an analysis instruction, and generate structured AI insights persisted in SQLite.

## Architecture Overview

```
multi-document-intelligence-workbench/
├── backend/
│   ├── prisma/
│   │   └── schema.prisma            # SQLite schema (Document & Analysis models)
│   ├── src/
│   │   ├── config/env.ts            # Environment validation & AI provider selection
│   │   ├── db/prisma.ts             # PrismaClient singleton
│   │   ├── middleware/errorHandler.ts
│   │   ├── routes/
│   │   │   ├── health.ts            # GET /api/health
│   │   │   ├── documents.ts         # GET/POST/DELETE /api/documents
│   │   │   └── analyses.ts          # GET/POST/DELETE /api/analyses
│   │   ├── services/
│   │   │   ├── documentProcessor.ts # File validation & text extraction (PDF/DOCX/text)
│   │   │   └── aiAnalyzer.ts        # Prompt builder + Gemini/OpenAI/Local Demo analyzer
│   │   ├── utils/errors.ts
│   │   ├── app.ts                   # Express app setup
│   │   └── server.ts                # HTTP server & graceful shutdown
│   ├── .env.example
│   ├── package.json
│   └── tsconfig.json
├── frontend/
│   ├── src/
│   │   ├── api/client.ts            # Typed REST API client
│   │   ├── components/
│   │   │   ├── DocumentUploader.tsx # Multi-file drag & drop uploader
│   │   │   ├── DocumentList.tsx     # Document selection, preview, delete
│   │   │   ├── AnalysisForm.tsx     # Instruction input & prompt presets
│   │   │   ├── AnalysisResult.tsx   # Output viewer & copy action
│   │   │   └── AnalysisHistory.tsx  # Saved analyses list
│   │   ├── types/index.ts
│   │   ├── App.tsx
│   │   ├── index.css
│   │   └── main.tsx
│   ├── .env.example
│   ├── package.json
│   ├── tsconfig.json
│   └── vite.config.ts               # Proxies /api to http://localhost:3001
└── .gitignore
```

## Quick Start (Local, No Docker)

### 1. Backend Setup

```bash
cd backend
npm install
npx prisma generate
npx prisma db push
npm run dev
```

The backend API runs at `http://localhost:3001`.

#### AI Provider Configuration (`backend/.env`)

- **Out-of-the-box demo mode:** Leave `GEMINI_API_KEY` and `OPENAI_API_KEY` blank (`AI_PROVIDER=auto`). The backend uses a deterministic local analyzer so you can test the full upload → SQLite → analysis flow immediately.
- **Live AI mode:** Set either `GEMINI_API_KEY` or `OPENAI_API_KEY` in `backend/.env` and restart the backend.

### 2. Frontend Setup

In a second terminal:

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173` in your browser.
