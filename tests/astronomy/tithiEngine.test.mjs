
import assert from "node:assert/strict";
import test from "node:test";

import {
  getTithiAt,
  getTithiDetails,
} from "../../lib/astronomy/tithiEngine.js";

import {
  getSunMoonPosition,
  normalizeDegrees,
} from "../../lib/astronomy/sunMoonPosition.js";

async function getExpectedElongation(date) {
  const positions = await getSunMoonPosition(date);

  return normalizeDegrees(
    positions.angularDifferenceDegrees
  );
}

test("Zero degrees starts Shukla Pratipada", () => {
  const result = getTithiDetails(0);

  assert.equal(result.name, "प्रतिपदा");
  assert.equal(result.paksha, "शुक्ल पक्ष");
  assert.equal(result.tithiNumber, 1);
});

test("168 degrees is Shukla Purnima", () => {
  const result = getTithiDetails(168);

  assert.equal(result.name, "पूर्णिमा");
  assert.equal(result.paksha, "शुक्ल पक्ष");
  assert.equal(result.tithiNumber, 15);
});

test("180 degrees starts Krishna Pratipada", () => {
  const result = getTithiDetails(180);

  assert.equal(result.name, "प्रतिपदा");
  assert.equal(result.paksha, "कृष्ण पक्ष");
  assert.equal(result.tithiNumber, 1);
});

test("348 degrees is Krishna Amavasya", () => {
  const result = getTithiDetails(348);

  assert.equal(result.name, "अमावस्या");
  assert.equal(result.paksha, "कृष्ण पक्ष");
  assert.equal(result.tithiNumber, 15);
});

test("Angle normalization handles values outside 0 to 360", () => {
  assert.equal(getTithiDetails(360).phaseDegrees, 0);
  assert.equal(getTithiDetails(-1).phaseDegrees, 359);
  assert.equal(getTithiDetails(720).phaseDegrees, 0);
});

test("Invalid phase angle is rejected", () => {
  assert.throws(() => getTithiDetails(NaN));
  assert.throws(() => getTithiDetails(Infinity));
  assert.throws(() => getTithiDetails("12"));
});

test("Current Tithi uses geocentric Sun-Moon elongation", async () => {
  const date = new Date("2026-12-06T06:00:00.000Z");

  const result = await getTithiAt(date);
  const expectedPhase = await getExpectedElongation(date);

  assert.equal(result.phaseDegrees, expectedPhase);
  assert.ok(result.name);
  assert.ok(result.paksha);
  assert.ok(Number.isInteger(result.tithiIndex));
});

test("Next Tithi transition is after the supplied instant", async () => {
  const date = new Date("2026-12-06T06:00:00.000Z");

  const result = await getTithiAt(date);

  assert.ok(
    new Date(result.nextTransition.utc).getTime() > date.getTime()
  );
});

test("Previous Tithi transition is before the supplied instant", async () => {
  const date = new Date("2026-12-06T06:00:00.000Z");

  const result = await getTithiAt(date);

  assert.ok(
    new Date(result.previousTransition.utc).getTime() <= date.getTime()
  );
});

test("Next transition reaches the geocentric 12-degree boundary", async () => {
  const date = new Date("2026-12-06T06:00:00.000Z");

  const result = await getTithiAt(date);
  const transitionDate = new Date(result.nextTransition.utc);

  const phaseAtTransition = await getExpectedElongation(
    transitionDate
  );

  const difference = Math.abs(
    ((((phaseAtTransition - result.nextTransition.targetLongitude) + 540) %
      360) - 180)
  );

  assert.ok(
    difference < 0.001,
    `Expected geocentric elongation near boundary, received ${difference} degrees`
  );
});

test("Previous transition reaches the geocentric 12-degree boundary", async () => {
  const date = new Date("2026-12-06T06:00:00.000Z");

  const result = await getTithiAt(date);
  const transitionDate = new Date(result.previousTransition.utc);

  const phaseAtTransition = await getExpectedElongation(
    transitionDate
  );

  const difference = Math.abs(
    ((((phaseAtTransition - result.previousTransition.targetLongitude) + 540) %
      360) - 180)
  );

  assert.ok(
    difference < 0.001,
    `Expected previous geocentric elongation near boundary, received ${difference} degrees`
  );
});

test("Next transition includes valid Indian local date and time", async () => {
  const result = await getTithiAt(
    new Date("2026-12-06T06:00:00.000Z"),
    "Asia/Kolkata"
  );

  assert.match(result.nextTransition.localDate, /^\d{4}-\d{2}-\d{2}$/);
  assert.match(result.nextTransition.localTime, /^\d{2}:\d{2}:\d{2}$/);
  assert.ok(result.nextTransition.localDateTime);
});

test("Previous transition includes valid Indian local date and time", async () => {
  const result = await getTithiAt(
    new Date("2026-12-06T06:00:00.000Z"),
    "Asia/Kolkata"
  );

  assert.match(result.previousTransition.localDate, /^\d{4}-\d{2}-\d{2}$/);
  assert.match(result.previousTransition.localTime, /^\d{2}:\d{2}:\d{2}$/);
  assert.ok(result.previousTransition.localDateTime);
});

test("Invalid date and timezone are rejected", async () => {
  await assert.rejects(
    getTithiAt("invalid-date"),
    /Invalid date/
  );

  await assert.rejects(
    getTithiAt(new Date(), "Invalid/Timezone")
  );
});
