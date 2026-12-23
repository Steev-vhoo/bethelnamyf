# Bethel MYF

The website and management app of Bethel Methodist Youth Fellowship: public pages, a member area and an executive area.

Built with Next.js, a Neon Postgres database, and Better Auth for sign-in, to run on Vercel.

## Run it on your computer

You need Node 22 and Docker.

```bash
npm install
cp .env.example .env.local
npm run db:start
npm run db:reset             # builds the local database and adds made-up sample data
npm run dev
```

Open http://localhost:3000. Sample sign-ins are listed in `db/seed.sql`. Emails sent locally appear at http://localhost:54324.

## Check it

```bash
npm run typecheck && npm run lint
npm run db:reset && npm test
```

`npm test` acts as each kind of person and checks what the database lets them do. Run it after any change to `db/migrations`.

## Who can see what

The rules live in the database (`db/migrations`), not only in the pages. Money access is a separate permission given by name. Finance entries are voided, never edited or deleted. The site connects as the database owner, so `lib/run-as.ts` steps down to a limited role before every query. Always use `rows` from `lib/db.ts`.

To change the database, add a new numbered file to `db/migrations`. Never edit one that has already run on the live site.

## The yearly calendar

Executives add a whole year at once: Executive area, Programmes, Import a calendar. It takes the calendar Sheet saved as CSV. Real names and notes belong in the database, never in this repository.

## Going live

1. In Vercel, add Neon from the project's Storage tab, connected to Production, with no custom prefix.
2. In the project's Settings, under Environment Variables, add:
   - `SMTP_USER`: the Gmail address that sends sign-in codes
   - `SMTP_PASS`: an app password for it, made in that Google account's security settings
   - `FIRST_SUPER_ADMIN_EMAIL`: the first super admin's email
   - `BETTER_AUTH_SECRET`: recommended, any long random text
3. Redeploy. The build creates the tables. Later changes in `db/migrations` are applied the same way.
4. The first super admin joins through the site with that email, and gets in without approval. This works only while there is no super admin.

They can approve and appoint everyone else from the Roles and access page. Appoint a second super admin straight away.

For another email service, also set `SMTP_HOST`, `SMTP_PORT` and `EMAIL_FROM`. For Google sign-in, set `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`, and allow `https://<the site>/api/auth/callback/google` in the Google Cloud console.
