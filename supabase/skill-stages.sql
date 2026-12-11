-- Skill steps: 1 With help, 2 On own, 3 Three in a row, 4 Test standard.
-- Skills already saved keep counting as Done. Safe to run again.
alter table public.skill_ticks
  add column if not exists stage smallint not null default 4
  check (stage between 1 and 4);
