import assert from "node:assert/strict";
import { test } from "node:test";
import { assertSolves, rejectingLabels } from "./compiler-explorer-fixture.js";

// Follow each prerequisite to the modules it unlocks. Each shortcut
// changes one rule of the same DFS.
const solve =
  (options = {}) =>
  (moduleCount, requirements) => {
    const after = Array.from({ length: moduleCount }, () => []);
    const edges = options.lastPrerequisiteOnly
      ? new Map(requirements)
      : requirements;
    for (const [course, prerequisite] of edges) {
      if (options.lastOutgoingOnly) after[prerequisite] = [];
      after[prerequisite].push(course);
    }

    function visit(course, path) {
      if (path.has(course)) return false;
      path.add(course);
      for (const next of after[course]) {
        if (!visit(next, path)) return false;
        if (options.firstOutgoingOnly) break;
      }
      if (!options.keepFinished) path.delete(course);
      return true;
    }

    if (options.onlyZero) return visit(0, new Set());
    return after.every((_, course) => visit(course, new Set()));
  };

test("course-schedule accepts DFS from every module with a path set", () => {
  assertSolves(
    "course-schedule",
    solve(),
    (label) => `a DFS from every module must pass "${label}"`,
  );
});

for (const [name, solver, ...labels] of [
  [
    "DFS from module 0 alone",
    solve({ onlyZero: true }),
    "cycle in a separate group of modules",
  ],
  [
    "DFS that keeps finished modules on the path",
    solve({ keepFinished: true }),
    "paths converge without a cycle",
  ],
  [
    "DFS that follows only the first outgoing edge",
    solve({ firstOutgoingOnly: true }),
    "cycle in a separate group of modules",
  ],
  [
    "DFS that keeps only the last outgoing edge",
    solve({ lastOutgoingOnly: true }),
    "cycle in a separate group of modules",
  ],
  [
    "DFS that keeps only the last prerequisite",
    solve({ lastPrerequisiteOnly: true }),
    "cycle in a separate group of modules",
  ],
]) {
  test(`course-schedule rejects ${name}`, () => {
    assert.deepEqual(rejectingLabels("course-schedule", solver), labels);
  });
}
