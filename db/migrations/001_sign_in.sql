-- Sign-in tables, used by the Better Auth library through lib/auth.ts.
-- Only the owner connection can read them: no access is granted to anyone.
create table public.auth_users (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null unique,
  "emailVerified" boolean not null default false,
  image text,
  "createdAt" timestamptz not null default now(),
  "updatedAt" timestamptz not null default now()
);

create table public.auth_sessions (
  id uuid primary key default gen_random_uuid(),
  "expiresAt" timestamptz not null,
  token text not null unique,
  "createdAt" timestamptz not null default now(),
  "updatedAt" timestamptz not null default now(),
  "ipAddress" text,
  "userAgent" text,
  "userId" uuid not null references public.auth_users (id) on delete cascade
);
create index on public.auth_sessions ("userId");

create table public.auth_accounts (
  id uuid primary key default gen_random_uuid(),
  "accountId" text not null,
  "providerId" text not null,
  "userId" uuid not null references public.auth_users (id) on delete cascade,
  "accessToken" text,
  "refreshToken" text,
  "idToken" text,
  "accessTokenExpiresAt" timestamptz,
  "refreshTokenExpiresAt" timestamptz,
  scope text,
  password text,
  "createdAt" timestamptz not null default now(),
  "updatedAt" timestamptz not null default now()
);
create index on public.auth_accounts ("userId");

create table public.auth_codes (
  id uuid primary key default gen_random_uuid(),
  identifier text not null,
  value text not null,
  "expiresAt" timestamptz not null,
  "createdAt" timestamptz not null default now(),
  "updatedAt" timestamptz not null default now()
);
create index on public.auth_codes (identifier);

-- Slows down password guessing and stops anyone flooding a mailbox.
create table public.auth_attempts (
  key text primary key,
  count int not null default 1,
  resets_at timestamptz not null
);

-- True while this key is still within its limit.
create function public.within_limit(k text, most int, seconds int) returns boolean
language sql set search_path = '' as $$
  insert into public.auth_attempts as a (key, resets_at)
  values (k, now() + make_interval(secs => seconds))
  on conflict (key) do update set
    count = case when a.resets_at < now() then 1 else a.count + 1 end,
    resets_at = case when a.resets_at < now() then excluded.resets_at else a.resets_at end
  returning count <= most
$$;
