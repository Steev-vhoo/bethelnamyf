-- A map link for each society, shown as "Get directions".
alter table public.societies add column map_url text check (map_url ~ '^https://' and length(map_url) <= 500);
update public.societies set map_url = 'https://share.google/SoyQx9R6V86KymGEE' where slug = 'bethel';
