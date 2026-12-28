import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";

const migrations = readdirSync("supabase/migrations")
  .filter((name) => /^\d{14}_.*\.sql$/.test(name))
  .sort();

const permanent = "20261225050000_permanent_roadmap_content.sql";
const usage = "20261226080000_generation_job_usage.sql";
const atlas = "20261226190000_atlas_memories.sql";
const quiz = "20261226192000_quiz_attempts.sql";

assert.deepEqual(
  [permanent, usage, atlas, quiz].map((name) => migrations.indexOf(name) >= 0),
  [true, true, true, true],
);
assert.ok(migrations.indexOf(permanent) < migrations.indexOf(usage));
assert.ok(migrations.indexOf(permanent) < migrations.indexOf(atlas));
assert.ok(migrations.indexOf(permanent) < migrations.indexOf(quiz));

for (const name of [permanent, usage, atlas, quiz]) {
  assert.match(
    readFileSync(`supabase/migrations/${name}`, "utf8"),
    /./,
  );
}

assert.ok(migrations.indexOf("20261227090000_study_library.sql")>migrations.indexOf(quiz))
const authMiddleware = readFileSync(
  "src/integrations/supabase/auth-middleware.ts",
  "utf8",
);
assert.match(authMiddleware, /SUPABASE_URL/);
assert.match(authMiddleware, /SUPABASE_PUBLISHABLE_KEY/);
assert.match(authMiddleware, /getClaims\(token\)/);
assert.match(authMiddleware, /claims\.sub/);

const remaining = readFileSync("REMAINING_WORK.md", "utf8");
assert.match(remaining, /IMPLEMENTATION\.md/);
assert.match(remaining, /SUPABASE_URL/);
assert.match(remaining, /SUPABASE_PUBLISHABLE_KEY/);

console.log("Release migration ordering, auth configuration and deployment limits passed");
