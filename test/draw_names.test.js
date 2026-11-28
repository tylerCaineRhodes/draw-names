import { test } from "node:test";
import assert from "node:assert/strict";
import NameDrawer from "../lib/draw_names.js";

const names = ["dan", "tyler", "steve", "karen", "jeff", "richard"];
const notPermitted = {
  steve: ["karen"],
  karen: ["steve"],
  richard: ["jeff"],
  jeff: ["richard"],
};

test("everyone gives one gift and receives one gift, never to themselves", () => {
  for (let run = 0; run < 500; run++) {
    const assignments = new NameDrawer(names).assignNames();

    assert.deepEqual(Object.keys(assignments).sort(), [...names].sort());
    assert.deepEqual(Object.values(assignments).sort(), [...names].sort());

    for (const [giver, receiver] of Object.entries(assignments)) {
      assert.notEqual(giver, receiver);
    }
  }
});

test("never pairs anyone with someone they are not permitted to draw", () => {
  for (let run = 0; run < 500; run++) {
    const assignments = new NameDrawer(names, notPermitted).assignNames();

    for (const [giver, receiver] of Object.entries(assignments)) {
      assert.ok(
        !notPermitted[giver]?.includes(receiver),
        `${giver} drew ${receiver}`,
      );
    }
  }
});

test("lowercases names", () => {
  const assignments = new NameDrawer(["Dan", "Tyler"]).assignNames();

  assert.deepEqual(assignments, { dan: "tyler", tyler: "dan" });
});

test("requires at least two names", () => {
  assert.throws(() => new NameDrawer(["dan"]).assignNames(), /at least 2/);
});

test("fails loudly when the rules make a draw impossible", () => {
  const drawer = new NameDrawer(["dan", "tyler"], { dan: ["tyler"] });

  assert.throws(() => drawer.assignNames(), /Could not find a valid/);
});
