-- P004_unable: mark a country as somewhere I can't go for now.
-- Run after P003_next_trip.sql. Safe to run again. Changes no existing ticks.
-- It sits beside been/want, so somewhere I've been can also be off limits today.
-- 'none' is for a country that is only marked unable: not been, not on my list.

alter table marks add column if not exists unable boolean not null default false;
alter table marks drop constraint if exists marks_state_check;
alter table marks add constraint marks_state_check check (state in ('been', 'want', 'none'));
