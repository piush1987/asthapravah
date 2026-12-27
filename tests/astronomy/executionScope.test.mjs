
import test from "node:test";
import assert from "node:assert/strict";

import {
  createExecutionScope,
} from "../../lib/astronomy/executionScope.js";

const ALL_NINE_BODIES = [
  "sun",
  "moon",
  "mars",
  "mercury",
  "jupiter",
  "venus",
  "saturn",
  "rahu",
  "ketu",
];

test("Hindu Calendar uses lightweight geocentric scope by default", () => {
  const scope = createExecutionScope({
    module: "hinduCalendar",
  });

  assert.deepEqual(scope.requestedBodies, ["sun", "moon"]);
  assert.equal(scope.positionType, "geocentric");
  assert.equal(scope.requiresAllNine, false);
  assert.equal(scope.isLightweight, true);
});

test("Hindu Calendar activates full scope when all nine bodies are explicitly requested", () => {
  const scope = createExecutionScope({
    module: "hinduCalendar",
    requestedBodies: ALL_NINE_BODIES,
  });

  assert.deepEqual(scope.requestedBodies, ALL_NINE_BODIES);
  assert.equal(scope.requiresAllNine, true);
  assert.equal(scope.isLightweight, false);
});

test("Hindu Calendar detects all nine bodies requested through options", () => {
  const scope = createExecutionScope({
    options: {
      module: "hinduCalendar",
      requestedBodies: ALL_NINE_BODIES,
    },
  });

  assert.deepEqual(scope.requestedBodies, ALL_NINE_BODIES);
  assert.equal(scope.requiresAllNine, true);
  assert.equal(scope.isLightweight, false);
});

test("Hindu Calendar merges top-level and options requested bodies", () => {
  const scope = createExecutionScope({
    module: "hinduCalendar",
    requestedBodies: ["mars", "mercury"],
    options: {
      requestedBodies: [
        "jupiter",
        "venus",
        "saturn",
        "rahu",
        "ketu",
      ],
    },
  });

  assert.deepEqual(scope.requestedBodies, ALL_NINE_BODIES);
  assert.equal(scope.requiresAllNine, true);
  assert.equal(scope.isLightweight, false);
});

test("Hindu Calendar detects all-nine request in requestedData", () => {
  const scope = createExecutionScope({
    module: "hinduCalendar",
    requestedData: {
      allNinePlanetPositions: true,
    },
  });

  assert.deepEqual(scope.requestedBodies, ALL_NINE_BODIES);
  assert.equal(scope.requiresAllNine, true);
  assert.equal(scope.isLightweight, false);
});

test("Janam Kundali always uses all nine bodies and topocentric scope", () => {
  const scope = createExecutionScope({
    module: "janamKundali",
  });

  assert.deepEqual(scope.requestedBodies, ALL_NINE_BODIES);
  assert.equal(scope.positionType, "topocentric");
  assert.equal(scope.requiresAllNine, true);
  assert.equal(scope.isLightweight, false);
});

test("Explicit additional bodies do not change the mandatory lightweight scope", () => {
  const scope = createExecutionScope({
    module: "hinduCalendar",
    requestedBodies: ["mars"],
  });

  assert.deepEqual(scope.requestedBodies, [
    "sun",
    "moon",
    "mars",
  ]);

  assert.equal(scope.requiresAllNine, false);
  assert.equal(scope.isLightweight, true);
});
