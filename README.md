# Sarathi AI Tutor

Build "Sarathi AI Tutor", an interactive full-stack AI-tutored course platform.

Key Deliverables for the initial build:
1. Authentication & Role-Based Access:
   - Email/password signup and login backed by Better Auth and PostgreSQL.
   - Public signups receive the student role; administrators are provisioned from a trusted CLI.
   - Student and admin routes and sensitive AI API endpoints enforce authorization on the server.
2. Seed Data / Sample Courses:
   - Seed at least 2 structured, rich demo courses:
     a) "Distributed Systems & Microservices" (Modules: Architecture & Message Queues, Consensus & Raft, Caching & Data Consistency)
     b) "Python & Algorithmic Problem Solving"
   - Each course should have modules, lessons, learning objectives, key concepts, suggested code examples, and pre-configured teaching styles (pacing: balanced, tone: encouraging & intuitive, enforce_quizzes: true).
3. Student Interactive Tutor Workspace (Core Vertical Slice):
   - Interactive split/chat view for lessons:
     - Left/Main pane: AI Tutor conversation stream with typed rich blocks:
       * Explanatory text & intuition breakdowns (Markdown)
       * Code snippets with syntax highlighting and copy button
       * Interactive dynamic Mermaid.js diagrams (flowcharts, sequence diagrams) rendered inline
       * Interactive Checkpoint Quiz widgets (multiple choice or code prediction) with instant submit, grading feedback, and score tracking
     - Right/Sidebar pane: Lesson objectives checklist, mastered concepts progress bar, lesson navigation (next/prev lesson), and course outline.
     - Simulated/Integrated streaming AI tutor engine supporting Groq API configuration (with fallback simulated intelligent responses so the app works immediately out of the box).
   - "Ask a free-form question" vs "Continue lesson" controls.
4. Admin Studio & Course Builder:
   - Admin dashboard with courses list (draft, published, archived), student enrollments, and completion metrics.
   - Course outline builder (add modules, lessons, objectives, key concepts, teaching style options: depth, tone, pacing).
   - Raw content ingestion simulator / prompt generator: paste raw text/notes or upload file to generate a structured module outline.
5. Student Dashboard & Catalog:
   - Course catalog with enrollment, difficulty badges, and progress tracking.
   - Student dashboard showing active courses, progress %, quiz average, and "Resume Lesson" shortcuts.
6. Design: Clean, modern, distraction-free educational UI (dark/light friendly, polished typography, intuitive learning flow).

This project was developed by Abishek Chaudhari.
Github: https://github.com/abishek-c367
LinkedIn: https://www.linkedin.com/in/abishek-chaudhari

**Live app**: https://nova-pka8.onrender.com/

## Built with Copilot and Claude

Continue developing this project as per your imagination.

- **Stay in sync**: ask for creating a branch to upload every changes made by you 
- **Full ownership**: this code is yours. Clone it and change as per your desire.
## Development

Prefer working locally? This repository includes a Bun lockfile. Install Node.js 22+ and Bun, then run:

```sh
git clone https://github.com/abishek-c367/Nova.git
cd Nova
bun install
cp .env.example .env
# Fill in DATABASE_URL, BETTER_AUTH_SECRET, and BETTER_AUTH_URL
bunx auth migrate --config ./src/lib/auth.ts
bun run dev
```

See [AUTH_SETUP.md](./AUTH_SETUP.md) for the Supabase PostgreSQL setup, first admin account, and verification steps.

## Documents → courses

Admins can upload a PDF / .txt / .md (research paper, book, article, magazine, notes) at
`/admin/ingest`. Text is extracted in the browser (pdf.js), then `/api/course-gen` plans the
outline and finishes each lesson using `GROQ_API_KEY` (model: `GROQ_MODEL`, default
`openai/gpt-oss-120b`). Without a key it falls back to a structure-based outline. Scanned
(image-only) PDFs need OCR first. Students pick Easy (Class 10) / Normal (Undergrad) / Pro
(Graduate) in the chat bar; maths renders through KaTeX.

Tutor conversations are saved in the current browser's IndexedDB per account, course, and lesson,
so separate accounts on the same browser do not share chat history. Archived chat is shown in the UI
but is not sent back to the AI; tutor requests use the lesson's saved objectives, concepts, and source
excerpt as course notes. Conversations are not synced across browsers or devices yet.

## Authentication status

Authentication accounts and sessions are stored in PostgreSQL. For this first authentication milestone,
courses, enrollments, and learning progress are still stored in account-scoped browser localStorage.
They are not yet synced across devices or shared between an admin's and students' browsers. Moving
those records into PostgreSQL is the next data-persistence milestone.
