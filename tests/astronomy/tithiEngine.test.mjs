
import assert from "node:assert/strict";
import test from "node:test";
import * as Astronomy from "astronomy-engine";

import {
  getTithiAt,
  getTithiDetails,
} from "../../lib/astronomy/tithiEngine.js";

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

test("Current Tithi is calculated from Astronomy Engine MoonPhase", () => {
  const date = new Date("2026-12-06T06:00:00.000Z");
  const result = getTithiAt(date);
  const expectedPhase = Astronomy.MoonPhase(date);

  assert.equal(
    result.phaseDegrees,
    ((expectedPhase % 360) + 360) % 360
  );
  assert.ok(result.name);
  assert.ok(result.paksha);
});

test("Next Tithi transition is after the supplied instant", () => {
  const date = new Date("2026-12-06T06:00:00.000Z");
  const result = getTithiAt(date);

  assert.ok(
    new Date(result.nextTransition.utc).getTime() > date.getTime()
  );
});

test("Next transition reaches the expected 12-degree boundary", () => {
  const date = new Date("2026-12-06T06:00:00.000Z");
  const result = getTithiAt(date);
  const transitionDate = new Date(result.nextTransition.utc);
  const phaseAtTransition = Astronomy.MoonPhase(transitionDate);

  const difference = Math.abs(
    ((((phaseAtTransition - result.nextTransition.targetLongitude) + 540) %
      360) - 180)
  );

  assert.ok(
    difference < 0.01,
    `Expected phase near boundary, received ${difference} degrees`
  );
});

test("Next transition includes valid Indian local date and time", () => {
  const result = getTithiAt(
    new Date("2026-12-06T06:00:00.000Z"),
    "Asia/Kolkata"
  );

  assert.match(result.nextTransition.localDate, /^\d{4}-\d{2}-\d{2}$/);
  assert.match(result.nextTransition.localTime, /^\d{2}:\d{2}:\d{2}$/);
  assert.ok(result.nextTransition.localDateTime);
});

test("Invalid date and timezone are rejected", () => {
  assert.throws(() => getTithiAt("invalid-date"));
  assert.throws(() =>
    getTithiAt(new Date(), "Invalid/Timezone")
  );
});
