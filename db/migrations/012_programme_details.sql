-- Everything people need to know, shown when a programme is opened on the site.
alter table public.programmes add column details text check (length(details) <= 3000);
