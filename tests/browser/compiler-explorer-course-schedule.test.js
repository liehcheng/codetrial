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

    const done = options.breakOnFinished ? new Set() : null;
    function visit(course, path) {
      if (done?.has(course)) return true;
      if (path.has(course)) return false;
      path.add(course);
      for (const next of after[course]) {
        if (done?.has(next)) break;
        if (!visit(next, path)) return false;
        if (options.firstOutgoingOnly) break;
      }
      done?.add(course);
      if (!options.keepFinished) path.delete(course);
      return true;
    }

    if (options.onlyZero) return visit(0, new Set());
    if (options.rootsOnly) {
      const dependent = new Set(requirements.map(([course]) => course));
      const roots = [...after.keys()].filter((c) => !dependent.has(c));
      return roots.length > 0 && roots.every((root) => visit(root, new Set()));
    }
    const starts = options.requirementBound
      ? after.slice(0, requirements.length)
      : after;
    return starts.every((_, course) => visit(course, new Set()));
  };

const inOrder = (_, requirements) =>
  requirements.every(([course, prerequisite]) => course > prerequisite);

const prerequisiteCounts = (moduleCount, requirements) => {
  const indegree = Array(moduleCount).fill(0);
  for (const [course] of requirements) indegree[course]++;
  return indegree;
};

const singlePass = (moduleCount, requirements) => {
  const indegree = prerequisiteCounts(moduleCount, requirements);
  for (const [course, prerequisite] of requirements) {
    if (indegree[prerequisite] === 0) indegree[course]--;
  }
  return indegree.every((count) => count === 0);
};

const kahn =
  (options = {}) =>
  (moduleCount, requirements) => {
    const indegree = prerequisiteCounts(moduleCount, requirements);
    const after = Array.from({ length: moduleCount }, () => []);
    for (const [course, prerequisite] of requirements) {
      after[prerequisite].push(course);
    }
    const firstRoot = indegree.indexOf(0);
    const ready = [...indegree.keys()].filter((c) => {
      if (indegree[c] === 0 && after[c].length === 0) return true;
      if (options.seedZero) return c === 0;
      if (options.firstRootOnly) return c === firstRoot;
      return indegree[c] === 0;
    });
    let completed = 0;
    while (ready.length) {
      const course = ready.pop();
      completed++;
      for (const next of after[course]) {
        indegree[next]--;
        if (indegree[next] === 0) ready.push(next);
      }
    }
    return options.allowOneUnfinished
      ? completed >= moduleCount - 1
      : completed === moduleCount;
  };

test("course-schedule accepts DFS from every module with a path set", () => {
  assertSolves(
    "course-schedule",
    solve(),
    (label) => `a DFS from every module must pass "${label}"`,
  );
});

test("course-schedule accepts Kahn traversal from all roots", () => {
  assertSolves(
    "course-schedule",
    kahn(),
    (label) => `Kahn traversal must pass "${label}"`,
  );
});

const separateCycle = "cycle in a separate group of modules";
const diamond = "paths converge without a cycle";
const zeroAfterOne = "module 0 follows module 1";
const chainAndCycle = "chain beside a two-module cycle";
const lastPairLoop = "loop between the last two modules";

for (const [name, solver, ...labels] of [
  [
    "DFS from module 0 alone",
    solve({ onlyZero: true }),
    separateCycle,
    chainAndCycle,
    lastPairLoop,
  ],
  [
    "DFS from roots only",
    solve({ rootsOnly: true }),
    chainAndCycle,
    lastPairLoop,
  ],
  [
    "DFS bounded by the number of requirements",
    solve({ requirementBound: true }),
    lastPairLoop,
  ],
  [
    "DFS that stops at a finished neighbor",
    solve({ breakOnFinished: true }),
    lastPairLoop,
  ],
  [
    "DFS that keeps finished modules on the path",
    solve({ keepFinished: true }),
    diamond,
  ],
  [
    "DFS that follows only the first outgoing edge",
    solve({ firstOutgoingOnly: true }),
    separateCycle,
    lastPairLoop,
  ],
  [
    "DFS that keeps only the last outgoing edge",
    solve({ lastOutgoingOnly: true }),
    separateCycle,
  ],
  [
    "DFS that keeps only the last prerequisite",
    solve({ lastPrerequisiteOnly: true }),
    separateCycle,
  ],
  [
    "assuming module numbers give a valid order",
    inOrder,
    diamond,
    zeroAfterOne,
  ],
  ["Kahn traversal that scans requirements only once", singlePass, diamond],
  [
    "Kahn traversal that allows one unfinished module",
    kahn({ allowOneUnfinished: true }),
    "module requires itself",
  ],
  [
    "Kahn traversal seeded with module 0 and isolated modules",
    kahn({ seedZero: true }),
    diamond,
    zeroAfterOne,
  ],
  [
    "Kahn traversal seeded with only the first root and isolated modules",
    kahn({ firstRootOnly: true }),
    diamond,
  ],
]) {
  test(`course-schedule rejects ${name}`, () => {
    assert.deepEqual(rejectingLabels("course-schedule", solver), labels);
  });
}
