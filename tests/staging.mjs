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
create table auth.users(id uuid primary key);
insert into auth.users values ('${a}'),('${b}');
create table public.roadmaps(id uuid primary key,user_id uuid references auth.users(id) on delete cascade);
insert into public.roadmaps values ('${id}','${a}');
grant select on public.roadmaps to authenticated;
create function public.touch_updated_at() returns trigger language plpgsql as 'begin new.updated_at=now();return new;end';
create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
create table storage.objects(bucket_id text,name text);
create function storage.foldername(text) returns text[] language sql as 'select string_to_array($1,''/'')';
alter table storage.objects enable row level security;
grant all on storage.objects to authenticated;
create table public.xp_events(user_id uuid,kind text,meta jsonb);
create table public.study_sessions(id uuid,user_id uuid,duration_seconds int,created_at timestamptz default now());create table public.daily_tasks(id uuid,user_id uuid,status text);
create function public.award_xp(_user_id uuid,_kind text,_amount int,_meta jsonb) returns void language sql as 'insert into xp_events values($1,$2,$4)';
`);
for (const f of fs.readdirSync("supabase/migrations").filter(f=>f>="20261225050000").sort()) {
  try {
    await sql(fs.readFileSync("supabase/migrations/" + f, "utf8"));
  } catch (e) {
    console.error(f, e.message);
    process.exit(1);
  }
}
const as = (uid) =>
  sql(`reset role;set role authenticated; set app.uid='${uid}'`);
const count = async (table) =>
  (await db.query("select count(*)::int n from " + table)).rows[0].n;
await as(a);
await sql(`insert into study_items(roadmap_id,kind,topic,payload) values('${id}','card','Topic','{}');
insert into storage.objects values('roadmap-pdfs','${a}/${id}/a.pdf');
insert into roadmap_documents(user_id,roadmap_id,topic_id,title,document_content) values('${a}','${id}','a','Test','example');
insert into roadmap_resources(user_id,roadmap_id,topic_id,resource_type,title,url) values('${a}','${id}','a','reading','Test','https://example.org/topic');
select claim_roadmap_generation_job('${a}','${id}','a','document');`);
const tables = [
  "study_items",
  "roadmap_documents",
  "roadmap_resources",
  "generation_jobs",
  "storage.objects",
];
for (const t of tables) assert.equal(await count(t), 1);
await as(b);
for (const t of tables) {
  assert.equal(await count(t), 0);
  if (t === "generation_jobs") await assert.rejects(sql("delete from " + t));
  else await sql("delete from " + t);
}
await assert.rejects(
  sql(
    `insert into study_items(roadmap_id,kind,topic,payload) values('${id}','note','X','{}')`,
  ),
);
await assert.rejects(
  sql(`insert into storage.objects values('roadmap-pdfs','${a}/${id}/a.pdf')`),
);
await assert.rejects(sql(`select credit_completed_task('${a}','${id}')`));
await as(a);
for (const t of tables) assert.equal(await count(t), 1);
await sql(
  `reset role;insert into daily_tasks values('${id}','${a}','done');select credit_completed_task('${a}','${id}');select credit_completed_task('${a}','${id}');`,
);
assert.equal(await count("xp_events"), 1);
await sql("delete from public.roadmaps");
for (const t of tables.slice(0, -1)) assert.equal(await count(t), 0);
const credit = async()=> (await db.query("select credit_study_time($1,60,'{}') as n",[a])).rows[0].n
assert.equal(await credit(),1)
assert.equal(await credit(),0)
await sql("insert into public.study_sessions(id,user_id,duration_seconds) values('"+id+"','"+b+"',60)")
const claim=async()=> (await db.query("select claim_study_credit($1,false) as n",[id])).rows[0].n
await as(a);assert.equal(await claim(),0)
await as(b);assert.equal(await claim(),1);assert.equal(await claim(),0)
await db.close();
console.log(
  "Local PostgreSQL migrations, two simulated owners, PDF object policies, XP deduplication and cascades passed",
);
