import { createFileRoute } from "@tanstack/react-router";

import { auth, pool } from "@/lib/auth";

export const Route = createFileRoute("/api/quiz-attempts")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const session = await auth.api.getSession({ headers: request.headers });
        if (!session) return Response.json({ error: "Authentication required" }, { status: 401 });

        try {
          const result = await pool.query(
            `select course_id as "courseId", question_id as "questionId", correct,
                    selected_index as "selectedIndex",
                    (extract(epoch from attempted_at) * 1000)::float8 as at
             from public.nova_quiz_submissions
             where user_id = $1
             order by attempted_at asc`,
            [session.user.id],
          );
          return Response.json({ attempts: result.rows });
        } catch (error) {
          console.error("[api/quiz-attempts] GET failed:", error);
          return Response.json({ error: "Could not load quiz attempts. Apply the Nova adaptive quiz migration." }, { status: 500 });
        }
      },
      POST: async ({ request }) => {
        const session = await auth.api.getSession({ headers: request.headers });
        if (!session) return Response.json({ error: "Authentication required" }, { status: 401 });

        let body: unknown;
        try { body = await request.json(); } catch {
          return Response.json({ error: "Invalid JSON" }, { status: 400 });
        }
        if (!body || typeof body !== "object") return Response.json({ error: "Invalid request" }, { status: 400 });
        const input = body as Record<string, unknown>;
        const { courseId, questionId, correct, selectedIndex, at } = input;
        if (
          typeof courseId !== "string" || !courseId.trim() || courseId.length > 200 ||
          typeof questionId !== "string" || !questionId.trim() || questionId.length > 200 ||
          typeof correct !== "boolean" || !Number.isInteger(selectedIndex) ||
          (selectedIndex as number) < 0 || (selectedIndex as number) > 100 ||
          typeof at !== "number" || !Number.isFinite(at)
        ) return Response.json({ error: "Invalid quiz attempt" }, { status: 400 });

        try {
          // The unique user/course/question key makes the first submitted answer authoritative.
          await pool.query(
            `insert into public.nova_quiz_submissions
              (user_id, course_id, question_id, correct, selected_index, attempted_at)
             values ($1, $2, $3, $4, $5, to_timestamp($6 / 1000.0))
             on conflict (user_id, course_id, question_id) do nothing`,
            [session.user.id, courseId, questionId, correct, selectedIndex, at],
          );
          const saved = await pool.query(
            `select course_id as "courseId", question_id as "questionId", correct,
                    selected_index as "selectedIndex", (extract(epoch from attempted_at) * 1000)::float8 as at
             from public.nova_quiz_submissions
             where user_id = $1 and course_id = $2 and question_id = $3`,
            [session.user.id, courseId, questionId],
          );
          return Response.json({ attempt: saved.rows[0] }, { status: 200 });
        } catch (error) {
          console.error("[api/quiz-attempts] POST failed:", error);
          return Response.json({ error: "Could not save quiz attempt. Apply the Nova adaptive quiz migration." }, { status: 500 });
        }
      },
    },
  },
});
