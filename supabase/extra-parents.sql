-- A second (or third) parent login per swimmer, e.g. mum and dad each with their own login.
-- The main parent email stays on students.email. Extra parents are rows here.
-- Run in Supabase: Dashboard > SQL Editor > New query > paste > Run.
-- Safe to run again. Adds one table and one helper, and ADDS read rules.
-- It does not change or remove any existing rule or any existing row.

create table if not exists public.student_parents (
  student_id text not null references public.students(id) on delete cascade,
  email      text not null check (email = lower(btrim(email)) and email <> ''),
  added_on   date not null default current_date,
  primary key (student_id, email)
);

create index if not exists student_parents_email_idx on public.student_parents (email);

alter table public.student_parents enable row level security;

-- The coach can do everything; a parent can see only their own rows.
drop policy if exists "coach manages extra parents" on public.student_parents;
create policy "coach manages extra parents" on public.student_parents
  for all to authenticated
  using ((auth.jwt() ->> 'email') = 'muilincoln60@gmail.com')
  with check ((auth.jwt() ->> 'email') = 'muilincoln60@gmail.com');

drop policy if exists "parents read own extra parent rows" on public.student_parents;
create policy "parents read own extra parent rows" on public.student_parents
  for select to authenticated
  using (email = lower((select auth.jwt() ->> 'email')));

-- Swimmer ids the logged-in person is an extra parent of.
-- security definer so the rules below can use it without looping through each other.
create or replace function public.extra_parent_student_ids()
returns setof text
language sql
stable
security definer
set search_path = ''
as $$
  select sp.student_id
  from public.student_parents sp
  where sp.email = lower(coalesce(auth.jwt() ->> 'email', ''));
$$;

revoke all on function public.extra_parent_student_ids() from public;
grant execute on function public.extra_parent_student_ids() to authenticated;

-- Extra parents can read the same things the main parent can.
drop policy if exists "extra parents read students" on public.students;
create policy "extra parents read students" on public.students
  for select to authenticated
  using (id::text in (select public.extra_parent_student_ids()));

drop policy if exists "extra parents read attendance" on public.attendance;
create policy "extra parents read attendance" on public.attendance
  for select to authenticated
  using (student_id::text in (select public.extra_parent_student_ids()));

drop policy if exists "extra parents read skill ticks" on public.skill_ticks;
create policy "extra parents read skill ticks" on public.skill_ticks
  for select to authenticated
  using (student_id in (select public.extra_parent_student_ids()));

drop policy if exists "extra parents read lesson notes" on public.lesson_notes;
create policy "extra parents read lesson notes" on public.lesson_notes
  for select to authenticated
  using (student_id in (select public.extra_parent_student_ids()));

do $$
begin
  if to_regclass('public.skill_history') is not null then
    execute 'drop policy if exists "extra parents read skill history" on public.skill_history';
    execute 'create policy "extra parents read skill history" on public.skill_history
      for select to authenticated
      using (student_id in (select public.extra_parent_student_ids()))';
  end if;
end $$;
