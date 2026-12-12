-- "Stop lessons": a swimmer who stopped keeps every lesson, skill and note, but is
-- hidden from Today, Students and Attendance. Null = still having lessons.
-- Safe to run more than once. Adds one column; no existing data changes.
alter table public.students add column if not exists stopped_on date;
