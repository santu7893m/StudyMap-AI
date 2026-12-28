import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const dashboard = readFileSync(
  "src/routes/_authenticated/dashboard.tsx",
  "utf8",
);

assert.doesNotMatch(dashboard, /<DropdownMenuItem>\s*<User[\s\S]*?Profile/);
assert.doesNotMatch(dashboard, /<DropdownMenuItem>\s*<SettingsIcon[\s\S]*?Settings/);
assert.match(dashboard, /onClick={signOut}/);
assert.match(dashboard, /Delete account/);
assert.match(dashboard, /isError: roadmapsError/);
assert.match(dashboard, /refetch: refetchRoadmaps/);
assert.match(dashboard, /Your plans have not been deleted/);
assert.match(dashboard, /!roadmapsError && roadmaps.length === 0/);

console.log("Dashboard actions and roadmap loading/error states passed");
