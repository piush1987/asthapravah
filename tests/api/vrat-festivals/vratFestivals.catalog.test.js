
import test from "node:test";
import assert from "node:assert/strict";

import * as catalog from "../../../data/vratFestivals.js";

const {
  VRAT_FESTIVAL_MASTER,
  validateVratFestivalCatalog,
  getVratFestivalRule,
} = catalog;

const EXPECTED_EVENT_COUNT = 206;
const DEFAULT_IMAGE =
  "/images/festivals/festival-default.webp";

const VALID_DATE_RESOLUTION_TYPES = new Set([
  "astronomy",
  "fixed-civil-date",
  "external-schedule",
]);

function getImagePaths(value, paths = []) {
  if (typeof value === "string") {
    if (value.startsWith("/images/festivals/")) {
      paths.push(value);
    }

    return paths;
  }

  if (Array.isArray(value)) {
    for (const item of value) {
      getImagePaths(item, paths);
    }

    return paths;
  }

  if (value && typeof value === "object") {
    for (const item of Object.values(value)) {
      getImagePaths(item, paths);
    }
  }

  return paths;
}

test("catalog module exports required APIs", () => {
  assert.ok(
    Array.isArray(VRAT_FESTIVAL_MASTER),
    "VRAT_FESTIVAL_MASTER must be an array"
  );

  assert.equal(
    typeof validateVratFestivalCatalog,
    "function",
    "validateVratFestivalCatalog must be exported"
  );

  assert.equal(
    typeof getVratFestivalRule,
    "function",
    "getVratFestivalRule must be exported"
  );
});

test("catalog validation passes without errors", () => {
  const result = validateVratFestivalCatalog();

  assert.equal(result.valid, true);
  assert.deepEqual(result.errors, []);
});

test("catalog contains the expected number of events", () => {
  assert.equal(
    VRAT_FESTIVAL_MASTER.length,
    EXPECTED_EVENT_COUNT
  );
});

test("every event has a unique non-empty ID", () => {
  const ids = VRAT_FESTIVAL_MASTER.map((event) => event.id);

  assert.ok(
    ids.every(
      (id) => typeof id === "string" && id.trim().length > 0
    ),
    "Every event must have a non-empty string ID"
  );

  assert.equal(
    new Set(ids).size,
    ids.length,
    "Duplicate event IDs found"
  );
});

test("every event has a valid date resolution type", () => {
  for (const event of VRAT_FESTIVAL_MASTER) {
    assert.ok(
      VALID_DATE_RESOLUTION_TYPES.has(event.dateResolutionType),
      `${event.id}: invalid dateResolutionType`
    );
  }
});

test("every event has its own festival image path or fallback", () => {
  for (const event of VRAT_FESTIVAL_MASTER) {
    const serializedEvent = JSON.stringify(event);

    const hasOwnImagePath = serializedEvent.includes(
      `/images/festivals/${event.id}.webp`
    );

    const hasFallbackImagePath =
      serializedEvent.includes(DEFAULT_IMAGE);

    assert.ok(
      hasOwnImagePath || hasFallbackImagePath,
      `${event.id}: festival image path is missing`
    );
  }
});

test("every event's rule configuration can be retrieved safely", () => {
  for (const event of VRAT_FESTIVAL_MASTER) {
    assert.doesNotThrow(
      () => getVratFestivalRule(event),
      `${event.id}: rule retrieval failed`
    );
  }
});

test("national and regional event scopes are not empty", () => {
  const nationalEvents = VRAT_FESTIVAL_MASTER.filter(
    (event) => event.scope === "national"
  );

  const stateEvents = VRAT_FESTIVAL_MASTER.filter(
    (event) => event.scope === "state"
  );

  assert.ok(nationalEvents.length > 0);
  assert.ok(stateEvents.length > 0);
});

test("astronomy events have at least one rule reference", () => {
  const astronomyEvents = VRAT_FESTIVAL_MASTER.filter(
    (event) => event.dateResolutionType === "astronomy"
  );

  assert.ok(astronomyEvents.length > 0);

  for (const event of astronomyEvents) {
    assert.ok(
      event.normalRuleId || event.specialRuleId,
      `${event.id}: astronomy event has no rule reference`
    );
  }
});
