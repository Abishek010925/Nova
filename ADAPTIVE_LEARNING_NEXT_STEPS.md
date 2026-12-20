# Nova adaptive learning implementation notes

This update is the first implementation milestone. It preserves the existing React 19, TanStack Start, Groq, Better Auth, and Supabase PostgreSQL architecture.

## Included in this milestone

- Quiz submissions are restored from an authenticated PostgreSQL API when the student opens the app.
- The first answer for a student/course/question is stored in `public.nova_quiz_submissions`.
- A unique database constraint prevents the same question from being submitted again by the same student, even after refresh or on another device.
- The selected option and correctness are retained so the quiz can display the student's original choice and feedback after refresh.
- Existing local browser state remains as a fallback/cache.
- Existing `nova_quiz_attempts` data, if present, is not modified by this migration.

## Apply the database migration

1. Open the Supabase SQL Editor for the Nova project.
2. Open `supabase-migrations/2026-12-07-adaptive-quiz-attempts.sql` from this project.
3. Paste the complete SQL into the SQL Editor and run it.
4. Restart the Nova development server after replacing the project files.

The migration creates a new table and index. It does not delete or rewrite existing learning records.

## Important current boundary

This milestone persists and locks the first submission. It does not yet implement the full adaptive remediation loop. The next milestone should add:

1. An AI remediation request after an incorrect answer.
2. Student-selectable explanation modes (simple, step-by-step, analogy, diagram, formula, or code).
3. AI-generated fresh practice questions with new stable question IDs, so the student can practise the same concept without resubmitting the original question.
4. Concept-level mastery tracking and teacher/admin reporting.

The API currently accepts the correctness value from the authenticated browser. This is suitable for the learning-feedback workflow, but should not be treated as tamper-proof grading for high-stakes assessments until question definitions and answer validation are also performed server-side.

## Validation status

The source changes were syntax-checked with the installed TypeScript compiler's transpilation API. A full application build and live PostgreSQL test were not run in this environment because the uploaded ZIP does not include `node_modules`, Bun, or database credentials. Run `bun run build` locally after applying the migration, then test with a student account.
