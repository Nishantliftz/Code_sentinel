import { readFileSync, readdirSync } from "node:fs";
import { join, sep } from "node:path";
import test from "node:test";
import assert from "node:assert/strict";
import { defaults, initialRules } from "../src/analysis/architecture";
import { analyze } from "../src/analysis/rules";
import { scanner } from "../src/analysis/scanner";

test("backend source and tests respect the default MVC rules", () => {
  const scan = scanner();
  for (const dir of ["src", "test"]) {
    const root = join(__dirname, "..", dir);
    for (const name of readdirSync(root, { recursive: true, encoding: "utf8" })) {
      const path = ["backend", dir, ...name.split(sep)].join("/");
      if (scan.accepts(path))
        scan.add({ path, content: readFileSync(join(root, name), "utf8") });
    }
  }
  const rules = initialRules();
  assert.ok(rules.some((r) => r.ruleId === "CS003" && r.enabled));
  const result = analyze(scan.result(), defaults("MVC"), rules);
  assert.deepEqual(result.violations, []);
});
