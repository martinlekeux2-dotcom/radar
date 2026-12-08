create table if not exists public.live_questions (
  id uuid primary key default gen_random_uuid(),
  question text not null,
  answer text,
  status text not null default 'pending'
    check (status in ('pending', 'answered')),
  created_at timestamptz not null default now(),
  answered_at timestamptz,
  constraint live_questions_question_length
    check (char_length(btrim(question)) between 1 and 2000),
  constraint live_questions_answer_state
    check (
      (status = 'pending' and answer is null and answered_at is null)
      or (
        status = 'answered'
        and answer is not null
        and char_length(btrim(answer)) between 1 and 5000
        and answered_at is not null
      )
    )
);

create index if not exists live_questions_answered_at_idx
  on public.live_questions (answered_at desc)
  where status = 'answered';

alter table public.live_questions enable row level security;

revoke all on table public.live_questions from anon, authenticated;
grant select on table public.live_questions to anon, authenticated;
grant insert (question) on table public.live_questions to anon, authenticated;

drop policy if exists "Public can submit live questions" on public.live_questions;
create policy "Public can submit live questions"
  on public.live_questions for insert to anon, authenticated
  with check (status = 'pending' and answer is null and answered_at is null);

drop policy if exists "Public can read answered live questions" on public.live_questions;
create policy "Public can read answered live questions"
  on public.live_questions for select to anon, authenticated
  using (status = 'answered');
