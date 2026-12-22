-- SAMPLE DATA for local development only. Every name and number is made up.
-- `supabase db push` does not run this file, so it never reaches the live site.
-- Every account here uses the password: sample-password

do $$
declare
  p record; uid uuid;
begin
  for p in select * from (values
    ('super@example.com',   'Ama',   'Mensah',  'super_admin', 3, 12, 'Wesley'),
    ('super2@example.com',  'Yaw',   'Darko',   'super_admin', 22, 12, 'Wesley'),
    ('admin@example.com',   'Efua',  'Owusu',   'admin',       17, 12, 'Asbury'),
    ('finance@example.com', 'Kwesi', 'Appiah',  'executive',   9, 12, 'Asbury'),
    ('exec@example.com',    'Kofi',  'Annor',   'executive',   4, 1,  'Wesley'),
    ('member@example.com',  'Abena', 'Sarpong', 'member',      28, 12, 'Asbury')
  ) as v(email, first, last, role, d, m, team)
  loop
    uid := gen_random_uuid();
    insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, recovery_token, email_change, email_change_token_new)
    values ('00000000-0000-0000-0000-000000000000', uid, 'authenticated', 'authenticated', p.email,
      extensions.crypt('sample-password', extensions.gen_salt('bf')), now(),
      '{"provider":"email","providers":["email"]}', '{}', now(), now(), '', '', '', '');
    insert into auth.identities (id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at)
    values (gen_random_uuid(), uid, uid::text, 'email',
      jsonb_build_object('sub', uid::text, 'email', p.email), now(), now(), now());
    insert into public.members (user_id, first_name, last_name, phone, birth_day, birth_month, team,
      status, adult_confirmed, feature_birthday, joined_on)
    values (uid, p.first, p.last, '024 555 01' || lpad(p.d::text, 2, '0'), p.d, p.m, p.team,
      'active', true, p.role <> 'executive', '2026-02-01');
    insert into public.user_roles values (uid, p.role::public.app_role);
  end loop;
  insert into public.user_permissions (user_id, permission)
    select id, 'fellowship_finances' from auth.users where email = 'finance@example.com';
end $$;

-- Imported from the old records: no login yet.
insert into public.members (first_name, last_name, phone, birth_day, birth_month, team, status, joined_on) values
  ('Esi', 'Boateng', '024 555 0140', 11, 5, 'Wesley', 'active', '2024-03-10'),
  ('Kojo', 'Asante', '024 555 0141', 30, 8, 'Asbury', 'away', '2023-09-01');

insert into public.programmes (title, summary, kind, held_on, starts_at, time_note, venue, published) values
  ('Carols and testimonies', 'Songs, readings and thanks for the year', 'programme', '2026-12-13', '17:00', null, 'Makaria Dadzie Hall', true),
  ('Soul Food 1', 'How to study the Bible', 'programme', '2027-01-24', '17:00', null, 'Makaria Dadzie Hall', true),
  ('Under the Coconut Tree', 'Bring and share picnic', 'social', '2027-04-04', null, 'Right after church', 'Multipurpose Court', true),
  ('Faith, stress and asking for help', 'A safe talk about mental health', 'programme', '2027-06-06', '17:00', null, 'Makaria Dadzie Hall', true),
  ('Leaders’ planning day', 'Draft, not on the public site', 'programme', '2027-02-13', '10:00', null, null, false);

insert into public.programme_parts (programme_id, starts_at, title, member_id, reply)
select p.id, v.t::time, v.title, m.id, v.reply::public.part_reply
from (values ('17:00', 'Opening prayer', 'Ama', 'confirmed'), ('17:05', 'Praise', 'Kwesi', 'confirmed'),
  ('17:30', 'Bible study: how to read a passage', 'Yaw', 'confirmed'), ('18:15', 'Questions and sharing', 'Abena', 'asked'),
  ('18:45', 'Closing prayer', null, 'asked')) as v(t, title, who, reply)
join public.programmes p on p.title = 'Soul Food 1'
left join public.members m on m.first_name = v.who;

insert into public.attendance (programme_id, member_id)
select p.id, m.id from public.programmes p, public.members m
where p.title = 'Carols and testimonies' and m.status = 'active';

insert into public.dues_rates values (2026, 12000), (2027, 12000);

insert into public.finance_entries (entry_date, description, kind, amount_pesewas, dues_member_id, dues_year, recorded_by)
select v.d::date, v.what, v.kind::public.entry_kind, v.amt, m.id, case when m.id is not null then 2026 end, u.id
from (values ('2026-11-30', 'Balance from the old records', 'income', 215000, null),
  ('2026-12-06', 'Dues: Abena Sarpong', 'income', 10000, 'Abena'),
  ('2026-12-13', 'Printing', 'expense', 8500, null),
  ('2026-12-13', 'Offering', 'income', 41000, null),
  ('2026-12-18', 'Outreach transport', 'expense', 24000, null)) as v(d, what, kind, amt, who)
join auth.users u on u.email = 'finance@example.com'
left join public.members m on m.first_name = v.who;

insert into public.site_links values
  ('facebook', 'https://www.facebook.com/', false),
  ('tiktok', 'https://www.tiktok.com/', false),
  ('whatsapp', 'https://chat.whatsapp.com/', true);
