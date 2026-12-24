-- P003_next_trip: mark a country (or any list item) as part of the next trip.
-- Run after P002_notes.sql. Safe to run again. Changes no existing ticks.
-- It sits beside been/want, so somewhere I've been can also be on the next trip.

alter table marks add column if not exists next_trip boolean not null default false;
