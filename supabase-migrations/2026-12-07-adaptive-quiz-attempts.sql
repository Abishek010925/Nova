-- Nova: persist the first answer submitted for each quiz question.
-- This is a separate table so existing quiz-attempt history and analytics remain untouched.
-- Safe to run more than once.

create table if not exists public.nova_quiz_submissions (
  id bigserial primary key,
  user_id text not null references public."user"(id) on delete cascade,
  course_id text not null,
  question_id text not null,
  correct boolean not null,
  selected_index integer not null check (selected_index >= 0),
  attempted_at timestamptz not null default now(),
  constraint nova_quiz_submissions_one_per_question
    unique (user_id, course_id, question_id)
);

create index if not exists nova_quiz_submissions_user_course_idx
  on public.nova_quiz_submissions (user_id, course_id, attempted_at desc);
