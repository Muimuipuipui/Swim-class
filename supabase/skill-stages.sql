-- Skill steps: 1 Introduced, 2 Practising, 3 Nearly there, 4 Done.
-- Skills already saved keep counting as Done. Safe to run again.
alter table public.skill_ticks
  add column if not exists stage smallint not null default 4
  check (stage between 1 and 4);
