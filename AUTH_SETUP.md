# Nova authentication setup (Supabase PostgreSQL + Better Auth)

This change adds email/password accounts, server-side sessions, student/admin roles, login/signup screens, route guards, and API authorization. It does **not** yet move courses, enrollments, progress, or tutor conversations from browser storage into PostgreSQL. Learning state is temporarily namespaced by Better Auth user ID in localStorage so accounts on the same browser do not share it. A later database migration is needed for cross-device sync and shared admin-created courses.

## 1. Create a Supabase PostgreSQL database

1. Create a Supabase project.
2. Open **Connect** and copy the PostgreSQL connection string. For a persistent Node server, use the direct connection when available or the **Session pooler** if your network requires IPv4. Avoid transaction-pooler mode for this long-lived `pg.Pool` setup.
3. Replace the password placeholder. If the password contains reserved URL characters, URL-encode them.

## 2. Install dependencies

Use the package manager already used by this project (Bun):

```bash
bun install
```

The auth implementation uses Better Auth's built-in PostgreSQL/Kysely adapter through `pg.Pool`. Drizzle is not required for the authentication tables in this first phase; we can add Drizzle when we migrate Nova's course and learning tables.

## 3. Configure secrets

Copy `.env.example` to `.env` and fill in: `DATABASE_URL`, `BETTER_AUTH_SECRET`, and `BETTER_AUTH_URL`. Generate the secret with:

```bash
openssl rand -base64 32
```

For local development, `BETTER_AUTH_URL` must match the actual local origin, normally `http://localhost:5173` for Vite; if Vite prints a different port, use that exact origin. Do not commit `.env`; it is ignored by Git. On the production host, configure the same values as encrypted environment variables and set `BETTER_AUTH_URL` to the deployed HTTPS origin.

## 4. Create Better Auth tables

```bash
bunx auth migrate --config ./src/lib/auth.ts
```

This creates Better Auth's user, session, account, verification, and admin-plugin schema in PostgreSQL. Run it after configuring `.env`.

## 5. Create the first administrator

Do not register an admin through the public signup form. Public signups are assigned the `student` role. Create the initial administrator from your trusted terminal:

```bash
bunx auth create-admin --config ./src/lib/auth.ts --email you@example.com --name "Nova Admin" --role admin
```

The CLI will prompt for a password if one is not supplied. Do not put a real password into shell history; use the prompt.

## 6. Start Nova

```bash
bun run dev
```

Open the local URL printed by Vite. Visit `/signup` to create a student account, or `/login` to sign in. Sign in with the administrator account to see the admin studio.

## 7. Verify the implementation

- A new signup receives the `student` role. There is no role selector on signup.
- `/admin`, `/admin/ingest`, and `/admin/courses/:courseId` redirect non-admin users.
- `/api/course-gen` returns HTTP 401 when signed out and 403 for a student.
- `/api/tutor` returns HTTP 401 when signed out.
- Sign out ends the Better Auth session.
- User learning state uses a per-user localStorage key (`nova-state-v2:<userId>`).

Run the project's checks after dependencies are installed:

```bash
bun run lint
bun run build
bunx auth check --config ./src/lib/auth.ts
```

## Important production follow-ups

1. Configure email verification and password reset email delivery before public production launch.
2. Add rate limiting/abuse monitoring appropriate to your deployment and configure allowed origins.
3. Move courses, enrollments, quiz attempts, and tutor sessions into PostgreSQL with `user_id` ownership and server-side authorization. The current localStorage data is not cloud-synced.
4. Add automated auth tests (signup, login, logout, student denial, admin success, expired session).
5. Set up database backups and a migration workflow before real users depend on the data.
