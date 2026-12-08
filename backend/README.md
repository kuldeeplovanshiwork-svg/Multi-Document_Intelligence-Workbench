# Multi-Document Intelligence Workbench — Backend

Express + TypeScript + SQLite (Prisma ORM) REST API for uploading and extracting multi-document content, running AI-powered cross-document analysis, and persisting structured analysis history.

## Folder Structure

```
backend/
├── prisma/
│   └── schema.prisma                 # Document, Analysis, and AnalysisDocument models
├── src/
│   ├── config/
│   │   └── env.ts                    # Zod-validated environment configuration
│   ├── controllers/
│   │   ├── analysisController.ts     # HTTP handlers for analyses
│   │   ├── documentController.ts     # HTTP handlers for document upload & retrieval
│   │   └── healthController.ts       # Health check handler
│   ├── db/
│   │   └── prisma.ts                 # PrismaClient singleton
│   ├── middleware/
│   │   ├── errorHandler.ts           # Centralized error handling & asyncHandler
│   │   ├── uploadMiddleware.ts       # Multer upload rules & MIME/extension filtering
│   │   └── validateRequest.ts        # Generic Zod validation middleware
│   ├── routes/
│   │   ├── analysisRoutes.ts         # /api/analyses
│   │   ├── documentRoutes.ts         # /api/documents
│   │   └── healthRoutes.ts           # /api/health
│   ├── services/
│   │   ├── analysis/
│   │   │   ├── llmClient.ts               # Structured JSON LLM transport (Gemini/OpenAI)
│   │   │   ├── schemas.ts                 # Zod schemas for Stage 1, Stage 2 & final output
│   │   │   ├── stage1IndividualAnalyzer.ts # Stage 1: per-document grounded extraction
│   │   │   └── stage2CrossComparator.ts    # Stage 2: cross-document comparison engine
│   │   ├── extractors/
│   │   │   ├── csvExtractor.ts       # Row/column CSV parsing via csv-parse
│   │   │   ├── docxExtractor.ts      # DOCX text extraction via mammoth
│   │   │   ├── pdfExtractor.ts       # PDF text extraction via pdf-parse
│   │   │   └── textExtractor.ts      # UTF-8/BOM-safe TXT, MD, JSON extraction
│   │   ├── aiAnalyzer.ts             # Gemini / OpenAI / Local Content Analyzer
│   │   ├── analysisService.ts        # Analysis persistence & retrieval
│   │   ├── documentProcessor.ts      # Per-format extractor orchestration
│   │   └── documentService.ts        # Resilient batch upload, status tracking, cleanup
│   ├── utils/
│   │   ├── errors.ts                 # AppError HTTP error class
│   │   └── fileSafety.ts             # Filename sanitization, UUID safe naming, MIME validation
│   ├── validators/
│   │   ├── analysisValidator.ts      # Zod schemas for analysis endpoints
│   │   └── documentValidator.ts      # Zod schemas for document endpoints
│   ├── app.ts                        # Express app wiring
│   └── server.ts                     # Server bootstrap & graceful shutdown
├── .env.example
├── package.json
└── tsconfig.json
```

## Database Models (Prisma + SQLite)

- **`Document`**: `id`, `originalFilename`, `safeFilename` (UUID-generated), `mimeType`, `sizeBytes`, `extractedContent`, `charCount`, `wordCount`, `processingStatus` (`PENDING` | `PROCESSED` | `FAILED`), `errorMessage`, `uploadedAt`
- **`Analysis`**: `id`, `instruction`, `summary`, `structuredResult` (JSON), `provider`, `model`, `createdAt`
- **`AnalysisDocument`**: Explicit many-to-many join model linking `Analysis` and `Document` (`@@id([analysisId, documentId])`, cascading deletes)

## Local Setup & Run

1. **Navigate to the backend folder:**
   ```bash
   cd backend
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Configure environment variables:**
   ```bash
   cp .env.example .env
   ```
   *(On Windows PowerShell: `Copy-Item .env.example .env`)*

   By default (`AI_PROVIDER=groq`), paste your `GROQ_API_KEY` and `GROQ_MODEL` (e.g. `llama-3.3-70b-versatile`) in `backend/.env` and restart the server. If `GROQ_API_KEY` is left blank, the backend automatically falls back to the local two-stage content analyzer (`mock`) so every endpoint still works out of the box. You can also switch `AI_PROVIDER` to `gemini`, `openai`, `auto`, or `mock`.

4. **Initialize SQLite & Prisma Client:**
   ```bash
   npx prisma generate
   npx prisma db push
   ```

5. **Start the development server:**
   ```bash
   npm run dev
   ```
   The API listens at `http://localhost:3001`.

## API Endpoints

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/health` | Check server, SQLite connectivity, and active AI provider |
| `POST` | `/api/documents/upload` | Upload & process multiple files (`files` multipart field) |
| `GET` | `/api/documents` | Retrieve uploaded documents (optional `?status=PROCESSED&limit=50`) |
| `GET` | `/api/documents/:id` | Retrieve a specific document by ID |
| `DELETE` | `/api/documents/:id` | Delete a document by ID |
| `POST` | `/api/analyses` | Start an analysis (`{ instruction, documentIds }`) |
| `GET` | `/api/analyses` | Fetch previous analyses (optional `?limit=50`) |
| `GET` | `/api/analyses/:id` | Fetch a specific analysis by ID |
| `DELETE` | `/api/analyses/:id` | Delete an analysis by ID |

## Available Scripts

- `npm run dev` — Run with `tsx watch src/server.ts`
- `npm run typecheck` — Run `tsc --noEmit`
- `npm run build` — Compile TypeScript to `dist/`
- `npm start` — Run compiled `dist/server.js`
- `npm run prisma:generate` — Regenerate Prisma Client
- `npm run prisma:push` — Sync Prisma schema to SQLite (`dev.db`)
