import assert from "node:assert/strict";
import { test } from "node:test";
import {
  initialStep,
  nextStep,
  steps,
  toggleStep,
} from "../src/features/bundle/bundle-steps.ts";

test("starts at cameras and follows the assignment's four steps in order", () => {
  assert.equal(initialStep, "cameras");
  let step = initialStep;
  for (const expected of ["plan", "sensors", "protection"]) {
    const next = nextStep(step);
    assert.equal(next[0], expected);
    step = next[0];
  }
  assert.equal(nextStep(step), undefined);
  assert.equal(nextStep(null), undefined);
  assert.deepEqual(
    steps.map(([, label]) => label),
    [
      "Choose your cameras",
      "Choose your plan",
      "Choose your sensors",
      "Add extra protection",
    ],
  );
});

test("opens, closes and revisits panels without accepting invalid targets", () => {
  assert.equal(toggleStep(initialStep, "plan"), "plan");
  assert.equal(toggleStep("plan", "plan"), null);
  assert.equal(toggleStep(null, "sensors"), "sensors");
  assert.equal(toggleStep("sensors", "cameras"), "cameras");
  assert.equal(toggleStep("cameras", "invalid"), "cameras");
  assert.equal(toggleStep(null, "invalid"), null);
});
