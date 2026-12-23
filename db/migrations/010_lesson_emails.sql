-- Emails about lessons: to executives when one is waiting, and to its writer
-- once it is reviewed. Each person can turn theirs off.
alter table public.members add column lesson_emails boolean not null default true;
