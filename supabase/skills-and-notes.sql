-- Skill tracking and lesson notes for the swim school portal.
-- Run once in Supabase: Dashboard > SQL Editor > New query > paste > Run.
-- Safe to run again.

create table if not exists public.skill_ticks (
  student_id  text not null,
  skill_id    text not null,
  achieved_on date not null default current_date,
  primary key (student_id, skill_id)
);

create table if not exists public.lesson_notes (
  student_id text not null,
  date       date not null,
  note       text not null default '',
  primary key (student_id, date)
);

-- When a swimmer moved to their current level (used to count lessons at this level).
alter table public.students add column if not exists level_started_on date;

alter table public.skill_ticks  enable row level security;
alter table public.lesson_notes enable row level security;

-- The coach can do everything.
drop policy if exists "coach manages skill ticks" on public.skill_ticks;
create policy "coach manages skill ticks" on public.skill_ticks
  for all using ((auth.jwt() ->> 'email') = 'muilincoln60@gmail.com')
  with check ((auth.jwt() ->> 'email') = 'muilincoln60@gmail.com');

drop policy if exists "coach manages lesson notes" on public.lesson_notes;
create policy "coach manages lesson notes" on public.lesson_notes
  for all using ((auth.jwt() ->> 'email') = 'muilincoln60@gmail.com')
  with check ((auth.jwt() ->> 'email') = 'muilincoln60@gmail.com');

drop policy if exists "coach updates students" on public.students;
create policy "coach updates students" on public.students
  for update using ((auth.jwt() ->> 'email') = 'muilincoln60@gmail.com')
  with check ((auth.jwt() ->> 'email') = 'muilincoln60@gmail.com');

-- Parents can read their own child's skills and notes.
drop policy if exists "parents read own skill ticks" on public.skill_ticks;
create policy "parents read own skill ticks" on public.skill_ticks
  for select using (exists (
    select 1 from public.students s
    where s.id::text = skill_ticks.student_id
      and s.email = (auth.jwt() ->> 'email')
  ));

drop policy if exists "parents read own lesson notes" on public.lesson_notes;
create policy "parents read own lesson notes" on public.lesson_notes
  for select using (exists (
    select 1 from public.students s
    where s.id::text = lesson_notes.student_id
      and s.email = (auth.jwt() ->> 'email')
  ));
