import assert from "node:assert/strict";
import fs from "node:fs";

const migration = fs.readFileSync(
  "supabase/migrations/20261225050000_permanent_roadmap_content.sql",
  "utf8",
);
const usageMigration = fs.readFileSync(
  "supabase/migrations/20261226080000_generation_job_usage.sql",
  "utf8",
);
const documents = fs.readFileSync("src/lib/topic-documents.functions.ts", "utf8");
const gateway = fs.readFileSync("src/lib/ai-gateway.server.ts", "utf8");
const roadmaps = fs.readFileSync("src/lib/roadmaps.functions.ts", "utf8");
const readings = fs.readFileSync("src/components/app/Readings.tsx", "utf8");
const resourceHook = fs.readFileSync("src/hooks/use-resource-fetch.ts", "utf8");

assert.match(migration, /CREATE TABLE public\.roadmap_documents/);
assert.match(migration, /CREATE TABLE public\.roadmap_resources/);
assert.match(migration, /CREATE TABLE public\.generation_jobs/);
assert.match(migration, /generation_jobs_active_unique[\s\S]*WHERE status IN \('queued', 'running'\)/);
assert.match(migration, /CREATE POLICY "Owners manage roadmap documents"/);
assert.match(migration, /CREATE POLICY "Owners manage roadmap resources"/);
assert.match(migration, /VALUES \('roadmap-pdfs', 'roadmap-pdfs', false/);
assert.match(migration, /claim_roadmap_generation_job/);
assert.match(usageMigration, /ADD COLUMN provider TEXT/);
assert.match(usageMigration, /ADD COLUMN model TEXT/);
assert.match(usageMigration, /ADD COLUMN input_tokens INTEGER CHECK \(input_tokens IS NULL OR input_tokens >= 0\)/);
assert.match(usageMigration, /ADD COLUMN output_tokens INTEGER CHECK \(output_tokens IS NULL OR output_tokens >= 0\)/);

const generateStart = documents.indexOf("export const generateTopicDocument");
const generationCode = documents.slice(generateStart);
assert.ok(generationCode.indexOf("loadOwnedDocument") < generationCode.indexOf("generateTextWithFallback"));
assert.match(generationCode, /if \(!claimed\)/);
assert.match(generationCode, /document_content: content/);
assert.match(generationCode, /provider: result\.used\.provider/);
assert.match(generationCode, /input_tokens: result\.usage\.inputTokens \?\? null/);
assert.match(gateway, /inputTokens: usage\?\.inputTokens/);
assert.match(gateway, /outputTokens: usage\?\.outputTokens/);
assert.match(documents, /createSignedUrl\(document\.pdf_storage_path/);
assert.match(documents, /p_generation_type: "document"/);

const getRoadmap = roadmaps.slice(
  roadmaps.indexOf("export const getRoadmap"),
  roadmaps.indexOf("export const updateProgress"),
);
assert.match(getRoadmap, /Promise\.all/);
assert.match(getRoadmap, /from\("roadmap_resources"\)/);
assert.match(getRoadmap, /from\("roadmap_documents"\)/);
assert.match(readings, /loadSavedDocument\(\{ data: \{ roadmapId, topicId \} \}\)/);
assert.match(readings, /from\("roadmap-pdfs"\)\s*\.upload/);
assert.match(readings, /No saved video\. Find one when you are ready\./);
assert.match(resourceHook, /deferUntilRequested/);
assert.match(resourceHook, /roadmapId: roadmapId \?\? undefined/);
assert.match(roadmaps, /if\(plan\.generation==="rules"\)return/);
assert.doesNotMatch(roadmaps, /plan\.generation==="ai"\)return/);

console.log("Permanent storage, idempotent jobs, and deferred roadmap resource search checks passed");
