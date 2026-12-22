# Bethel MYF

The website and management app of Bethel Methodist Youth Fellowship: public pages, a member area and an executive area.

Built with Next.js and Supabase (database and sign-in), to run on Vercel.

## Run it on your computer

You need Node 22 and Docker.

```bash
npm install
npm run db:start
cp .env.example .env.local   # fill in the URL and publishable key that db:start printed
npm run dev
```

Open http://localhost:3000. Sample sign-ins are listed in `supabase/seed.sql`. Emails sent locally appear at http://localhost:54324.

## Check it

```bash
npm run typecheck && npm run lint
npm run db:reset && npm test
```

`npm test` signs in as each kind of person and checks what the database lets them do. Run it after any change to `supabase/migrations`.

## Who can see what

The rules live in the database (`supabase/migrations`), not only in the pages. Money access is a separate permission given by name. Finance entries are voided, never edited or deleted.

## Going live

1. In Vercel, add Supabase from the project's Storage tab. It fills in the environment variables. Then redeploy: an existing deployment does not pick them up.
2. Apply the database: `npx supabase link`, then `npx supabase db push`. This does not load the sample data.
3. In Supabase, under Authentication: set the site URL, copy in the two emails from `supabase/templates`, connect an SMTP service, and keep email confirmation on with 8-character passwords.
4. The first super admin joins through the site, then run this once in the Supabase SQL editor, with their email:

```sql
with u as (select id from auth.users where email = 'their@email'),
     m as (update public.members set status = 'active', joined_on = current_date
           where user_id = (select id from u))
insert into public.user_roles select id, 'super_admin' from u
on conflict (user_id) do update set role = 'super_admin';
```

They can approve and appoint everyone else from the Roles and access page. Appoint a second super admin straight away.
