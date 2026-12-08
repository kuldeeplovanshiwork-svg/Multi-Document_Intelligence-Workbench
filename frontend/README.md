# Multi-Document Intelligence Workbench — Frontend

Modern React + TypeScript + Vite + Tailwind CSS dashboard connected to the Express + Prisma + SQLite backend API.

## Tech Stack

- **React 19** + **TypeScript**
- **Vite 6** (proxies `/api/*` requests to `http://localhost:3001`)
- **Tailwind CSS v4** (`@tailwindcss/vite`)
- **Lucide React** icons

## Project Structure

```
frontend/
├── src/
│   ├── api/
│   │   └── client.ts              # Typed REST client for all backend /api endpoints
│   ├── components/
│   │   ├── NavbarHeader.tsx       # Top bar, live API health badge, New Analysis action
│   │   ├── UploadDropzone.tsx     # Multi-file upload, selection, preview, delete
│   │   ├── InstructionPanel.tsx   # Prompt textarea, example prompts, Analyze CTA
│   │   ├── ComparisonTable.tsx    # Responsive document comparison matrix
│   │   ├── AnalysisResults.tsx    # 6-section two-stage intelligence report + Copy Result
│   │   ├── AnalysisHistory.tsx    # Saved analyses list from SQLite
│   │   ├── SectionCard.tsx        # Reusable enterprise card container
│   │   └── SourceBadge.tsx        # Reusable source document attribution badge
│   ├── data/
│   │   └── prompts.ts             # Starter prompts, sample upload files & Markdown export
│   ├── types/
│   │   └── index.ts               # TypeScript contracts matching backend API responses
│   ├── App.tsx                    # Responsive 2-column dashboard wired to backend APIs
│   ├── index.css                  # Tailwind CSS entry & base typography
│   └── main.tsx
├── .env.example
├── index.html
├── package.json
├── tsconfig.json
└── vite.config.ts
```

## Local Setup & Run

1. **Ensure the backend is running on `http://localhost:3001`** (see `../backend/README.md`).

2. **Navigate to the frontend folder and install dependencies:**
   ```bash
   cd frontend
   npm install
   ```

3. **Configure environment variables (optional):**
   ```bash
   cp .env.example .env
   ```
   *(On Windows PowerShell: `Copy-Item .env.example .env`)*

4. **Start the development server:**
   ```bash
   npm run dev
   ```
   Open [http://localhost:5173](http://localhost:5173) in your browser.

## Available Scripts

- `npm run dev` — Start Vite local dev server (`http://localhost:5173`)
- `npm run typecheck` — Run TypeScript type checking (`tsc -b --noEmit`)
- `npm run build` — Typecheck and build production bundle to `dist/`
- `npm run preview` — Preview the production build locally
