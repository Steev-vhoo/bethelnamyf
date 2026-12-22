-- Local only. Same kind of owner as on Neon: it can create roles, but it is
-- not a superuser, so a migration that works here should work there.
create role neondb_owner login password 'local-only' createdb createrole bypassrls;
create database neondb owner neondb_owner;
