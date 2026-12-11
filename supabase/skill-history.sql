-- Dated history of skill steps: one row per skill per lesson day.
-- Lets the coach see when each step was reached and what was taught each lesson.
-- Safe to run again.
create table if not exists public.skill_history (
  student_id text not null,
  skill_id   text not null,
  on_date    date not null,
  stage      smallint not null check (stage between 0 and 4),
  primary key (student_id, skill_id, on_date)
);

alter table public.skill_history enable row level security;

drop policy if exists "coach manages skill history" on public.skill_history;
create policy "coach manages skill history" on public.skill_history
  for all using ((auth.jwt() ->> 'email') = 'muilincoln60@gmail.com')
  with check ((auth.jwt() ->> 'email') = 'muilincoln60@gmail.com');

drop policy if exists "parents read own skill history" on public.skill_history;
create policy "parents read own skill history" on public.skill_history
  for select using (exists (
    select 1 from public.students s
    where s.id::text = skill_history.student_id
      and s.email = (auth.jwt() ->> 'email')
  ));

-- Start the history from what is already saved (latest step and its date).
insert into public.skill_history (student_id, skill_id, on_date, stage)
select student_id, skill_id, achieved_on, stage from public.skill_ticks
on conflict do nothing;
