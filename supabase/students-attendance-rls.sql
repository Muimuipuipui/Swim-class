-- Row level security for swimmers and attendance, plus indexes and a note length check.
-- Run in Supabase: Dashboard > SQL Editor > New query > paste > Run.
-- Safe to run again. Does not change supabase/skills-and-notes.sql or the other scripts.
--
-- Coach email below must match the app's coach login (NEXT_PUBLIC_OWNER_EMAIL,
-- or muilincoln60@gmail.com when that variable is unset). Comparison is case-insensitive.
--
-- This adds policies. It does not drop policies created elsewhere. If an older
-- policy still allows every row, remove that policy in the dashboard after this runs.

create or replace function public.is_swim_coach()
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select lower(coalesce(auth.jwt() ->> 'email', '')) = lower('muilincoln60@gmail.com');
$$;

alter table public.students enable row level security;
alter table public.attendance enable row level security;

drop policy if exists "coach full access to students" on public.students;
create policy "coach full access to students"
  on public.students
  for all
  to authenticated
  using ((select public.is_swim_coach()))
  with check ((select public.is_swim_coach()));

drop policy if exists "parents read own students" on public.students;
create policy "parents read own students"
  on public.students
  for select
  to authenticated
  using (
    email is not null
    and lower(email) = lower((select auth.jwt() ->> 'email'))
  );

drop policy if exists "coach full access to attendance" on public.attendance;
create policy "coach full access to attendance"
  on public.attendance
  for all
  to authenticated
  using ((select public.is_swim_coach()))
  with check ((select public.is_swim_coach()));

drop policy if exists "parents read own attendance" on public.attendance;
create policy "parents read own attendance"
  on public.attendance
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.students s
      where s.id::text = attendance.student_id
        and s.email is not null
        and lower(s.email) = lower((select auth.jwt() ->> 'email'))
    )
  );

-- Parent lookups are by email. Attendance and history screens filter by student and date.
create index if not exists students_email_lower_idx
  on public.students (lower(email))
  where email is not null;

create index if not exists attendance_student_id_date_idx
  on public.attendance (student_id, date);

create index if not exists attendance_date_idx
  on public.attendance (date);

do $$
begin
  if to_regclass('public.skill_history') is not null
     and not exists (
       select 1 from pg_indexes
       where schemaname = 'public' and indexname = 'skill_history_student_id_on_date_idx'
     ) then
    create index skill_history_student_id_on_date_idx
      on public.skill_history (student_id, on_date);
  end if;

  if to_regclass('public.skill_history') is not null
     and not exists (
       select 1 from pg_indexes
       where schemaname = 'public' and indexname = 'skill_history_on_date_idx'
     ) then
    create index skill_history_on_date_idx
      on public.skill_history (on_date);
  end if;

  if to_regclass('public.lesson_notes') is not null
     and not exists (
       select 1 from pg_indexes
       where schemaname = 'public' and indexname = 'lesson_notes_date_idx'
     ) then
    create index lesson_notes_date_idx
      on public.lesson_notes (date);
  end if;

  -- New and updated notes are limited. NOT VALID skips rows already stored,
  -- so a long existing note does not stop this script. After shortening any
  -- older notes, you can run:
  --   alter table public.lesson_notes validate constraint lesson_notes_note_length;
  if to_regclass('public.lesson_notes') is not null
     and not exists (
       select 1 from pg_constraint
       where conname = 'lesson_notes_note_length'
         and conrelid = 'public.lesson_notes'::regclass
     ) then
    alter table public.lesson_notes
      add constraint lesson_notes_note_length
      check (char_length(note) <= 2000)
      not valid;
  end if;
end $$;
