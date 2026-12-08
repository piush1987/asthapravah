
import test from "node:test";
import assert from "node:assert/strict";

import {
  createObserver,
  findRiseSet,
  getSunriseSunset,
  getMoonriseMoonset,
} from "../../lib/astronomy/astronomyEngine.js";

// Fixed test location: Ayodhya test coordinates.
// These are test inputs, not the permanent project location.
const location = {
  latitude: 26.7922,
  longitude: 82.1998,
  elevation: 100,
};

// Panchang date: 7 December 2026.
// India local midnight = 6 December 2026, 18:30 UTC.
const options = {
  location,
  dateStart: "2026-12-06T18:30:00.000Z",
  limitDays: 1,
};

function assertValidUtcResult(result, expectedBody, expectedEvent) {
  assert.equal(result.body, expectedBody);
  assert.equal(result.event, expectedEvent);
  assert.equal(result.timeScale, "UTC");
  assert.equal(result.found, true);

  assert.ok(
    typeof result.time === "string",
    "Event time must be a string"
  );

  assert.ok(
    !Number.isNaN(Date.parse(result.time)),
    "Event time must be a valid date"
  );
}

test("Astronomy Engine: Observer creation", () => {
  const observer = createObserver(location);

  assert.ok(observer);
});

test("Astronomy Engine: Reject invalid latitude", () => {
  assert.throws(
    () => createObserver({ ...location, latitude: 100 }),
    /Invalid latitude/
  );
});

test("Astronomy Engine: Reject invalid longitude", () => {
  assert.throws(
    () => createObserver({ ...location, longitude: 200 }),
    /Invalid longitude/
  );
});

test("Astronomy Engine: Reject negative elevation", () => {
  assert.throws(
    () => createObserver({ ...location, elevation: -10 }),
    /Invalid elevation/
  );
});

test("Astronomy Engine: Calculate sunrise", () => {
  const result = findRiseSet({
    ...options,
    body: "sun",
    event: "rise",
  });

  assertValidUtcResult(result, "sun", "rise");
});

test("Astronomy Engine: Calculate sunset", () => {
  const result = findRiseSet({
    ...options,
    body: "sun",
    event: "set",
  });

  assertValidUtcResult(result, "sun", "set");
});

test("Astronomy Engine: Calculate moonrise", () => {
  const result = findRiseSet({
    ...options,
    body: "moon",
    event: "rise",
  });

  assertValidUtcResult(result, "moon", "rise");
});

test("Astronomy Engine: Calculate moonset", () => {
  const result = findRiseSet({
    ...options,
    body: "moon",
    event: "set",
  });

  assertValidUtcResult(result, "moon", "set");
});

test("Astronomy Engine: Return all solar events", () => {
  const result = getSunriseSunset(options);

  assertValidUtcResult(result.sunrise, "sun", "rise");
  assertValidUtcResult(result.sunset, "sun", "set");

  assert.ok(
    Date.parse(result.sunrise.time) < Date.parse(result.sunset.time),
    "Sunrise must occur before sunset"
  );
});

test("Astronomy Engine: Return all lunar events", () => {
  const result = getMoonriseMoonset(options);

  assertValidUtcResult(result.moonrise, "moon", "rise");
  assertValidUtcResult(result.moonset, "moon", "set");
});

test("Astronomy Engine: Reject invalid body", () => {
  assert.throws(
    () =>
      findRiseSet({
        ...options,
        body: "earth",
        event: "rise",
      }),
    /Invalid body/
  );
});

test("Astronomy Engine: Reject invalid event", () => {
  assert.throws(
    () =>
      findRiseSet({
        ...options,
        body: "sun",
        event: "middle",
      }),
    /Invalid event/
  );
});

test("Astronomy Engine: Reject invalid search duration", () => {
  assert.throws(
    () =>
      findRiseSet({
        ...options,
        body: "sun",
        event: "rise",
        limitDays: 0,
      }),
    /limitDays/
  );
});

test("Astronomy Engine: Reject invalid start date", () => {
  assert.throws(
    () =>
      findRiseSet({
        ...options,
        body: "sun",
        event: "rise",
        dateStart: "invalid-date",
      }),
    /Invalid dateStart/
  );
});
