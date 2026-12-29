-- We meet on Sundays, not most Sundays.
update public.societies set meets = replace(meets, 'Most Sundays', 'Sundays') where meets like '%Most Sundays%';
