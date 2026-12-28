import { PGlite } from "@electric-sql/pglite";
import assert from "node:assert/strict";
import fs from "node:fs";
const db = new PGlite();
const sql = (s) => db.exec(s);
const a = crypto.randomUUID(),
  b = crypto.randomUUID(),
  id = crypto.randomUUID();
await sql(`create role anon; create role authenticated; create role service_role bypassrls;
create schema auth; create schema storage;
create function auth.uid() returns uuid language sql as 'select current_setting(''app.uid'',true)::uuid';
grant usage on schema auth,storage to authenticated;
create table auth.users(id uuid primary key,email text, raw_user_meta_data jsonb);
create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
create table storage.objects(bucket_id text,name text);
create function storage.foldername(text) returns text[] language sql as 'select string_to_array($1,''/'')';
alter table storage.objects enable row level security;
grant all on storage.objects to authenticated;
`);
for (const f of fs.readdirSync("supabase/migrations").sort()) {
  try {
    await sql(fs.readFileSync("supabase/migrations/" + f, "utf8"));
  } catch (e) {
    console.error(f, e.message);
    process.exit(1);
  }
}
await db.close();
