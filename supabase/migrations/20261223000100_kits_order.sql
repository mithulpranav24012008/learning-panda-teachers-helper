-- Insertion order for kits saved in the same second (SQLite used its hidden rowid for this).
alter table public.kits add column seq bigint generated always as identity;
drop index if exists public.kits_teacher;
create index kits_teacher on public.kits (teacher_id, created_at desc, seq desc);
