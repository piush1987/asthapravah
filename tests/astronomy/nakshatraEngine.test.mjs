
import assert from "node:assert/strict";
import test from "node:test";

import {
  getNakshatraAt,
  getNakshatraDetails,
  getNakshatraNames,
  normalizeDegrees,
} from "../../lib/astronomy/nakshatraEngine.js";

import {
  createEphemera,
  Body,
  Ayanamsa,
} from "@astrologer/ephemera";

const NAKSHATRA_SPAN = 360 / 27;
const PADA_SPAN = 360 / 108;

const TEST_DATE = new Date("2026-12-07T12:00:00.000Z");

test("There are exactly 27 Nakshatras", () => {
  const names = getNakshatraNames();

  assert.equal(names.length, 27);
  assert.equal(names[0].hindi, "अश्विनी");
  assert.equal(names[26].hindi, "रेवती");
  assert.equal(names[0].english, "Ashwini");
  assert.equal(names[26].english, "Revati");
});

test("All Nakshatras have Hindi and English names", () => {
  for (const item of getNakshatraNames()) {
    assert.ok(item.hindi);
    assert.ok(item.english);
    assert.ok(item.number >= 1 && item.number <= 27);
  }
});

test("Zero degrees starts Ashwini Pada 1", () => {
  const result = getNakshatraDetails(0);

  assert.equal(result.nakshatraIndex, 0);
  assert.equal(result.nakshatraNumber, 1);
  assert.equal(result.nameHindi, "अश्विनी");
  assert.equal(result.nameEnglish, "Ashwini");
  assert.equal(result.pada, 1);
});

test("First Pada boundary starts Ashwini Pada 2", () => {
  const result = getNakshatraDetails(PADA_SPAN);

  assert.equal(result.nameHindi, "अश्विनी");
  assert.equal(result.pada, 2);
});

test("Second Pada boundary starts Ashwini Pada 3", () => {
  const result = getNakshatraDetails(PADA_SPAN * 2);

  assert.equal(result.nameHindi, "अश्विनी");
  assert.equal(result.pada, 3);
});

test("Third Pada boundary starts Ashwini Pada 4", () => {
  const result = getNakshatraDetails(PADA_SPAN * 3);

  assert.equal(result.nameHindi, "अश्विनी");
  assert.equal(result.pada, 4);
});

test("13 degrees 20 minutes starts Bharani Pada 1", () => {
  const result = getNakshatraDetails(NAKSHATRA_SPAN);

  assert.equal(result.nakshatraIndex, 1);
  assert.equal(result.nameHindi, "भरणी");
  assert.equal(result.nameEnglish, "Bharani");
  assert.equal(result.pada, 1);
});

test("360 degrees wraps back to Ashwini Pada 1", () => {
  const result = getNakshatraDetails(360);

  assert.equal(result.nameHindi, "अश्विनी");
  assert.equal(result.pada, 1);
  assert.equal(result.siderealLongitude, 0);
});

test("Negative and greater-than-360 longitudes are normalized", () => {
  assert.equal(normalizeDegrees(-1), 359);
  assert.equal(normalizeDegrees(720), 0);
  assert.equal(getNakshatraDetails(-1).nameHindi, "रेवती");
  assert.equal(getNakshatraDetails(721).nameHindi, "अश्विनी");
});

test("Invalid longitudes are rejected", () => {
  assert.throws(() => getNakshatraDetails(NaN));
  assert.throws(() => getNakshatraDetails(Infinity));
  assert.throws(() => getNakshatraDetails("120"));
});

test("Nakshatra and Pada boundaries cover the full zodiac", () => {
  assert.equal(NAKSHATRA_SPAN * 27, 360);
  assert.equal(PADA_SPAN * 108, 360);
  assert.equal(NAKSHATRA_SPAN / PADA_SPAN, 4);
});

test("Current Nakshatra uses Lahiri sidereal Moon longitude", async () => {
  const result = await getNakshatraAt(TEST_DATE);

  assert.equal(result.utc, TEST_DATE.toISOString());
  assert.equal(result.ayanamsaSystem, "Lahiri");
  assert.equal(result.zodiac, "sidereal");

  assert.ok(result.ayanamsa > 20 && result.ayanamsa < 30);
  assert.ok(result.siderealLongitude >= 0);
  assert.ok(result.siderealLongitude < 360);
  assert.ok(result.tropicalLongitude >= 0);
  assert.ok(result.tropicalLongitude < 360);

  const expectedLongitude =
    ((result.tropicalLongitude - result.ayanamsa) % 360 + 360) % 360;

  assert.ok(
    Math.abs(expectedLongitude - result.siderealLongitude) < 1e-10
  );
});

test("Current Nakshatra and Pada have valid identities", async () => {
  const result = await getNakshatraAt(TEST_DATE);

  assert.ok(result.nakshatraNumber >= 1);
  assert.ok(result.nakshatraNumber <= 27);
  assert.ok(result.nameHindi);
  assert.ok(result.nameEnglish);
  assert.ok(result.pada >= 1);
  assert.ok(result.pada <= 4);
});

test("Next Pada transition is after the supplied instant", async () => {
  const result = await getNakshatraAt(TEST_DATE);

  assert.ok(
    new Date(result.nextPadaTransition.utc).getTime() >
      TEST_DATE.getTime()
  );
});

test("Next Nakshatra transition is after the supplied instant", async () => {
  const result = await getNakshatraAt(TEST_DATE);

  assert.ok(
    new Date(result.nextNakshatraTransition.utc).getTime() >
      TEST_DATE.getTime()
  );
});

test("Next Pada transition occurs before the next Nakshatra transition", async () => {
  const result = await getNakshatraAt(TEST_DATE);

  assert.ok(
    new Date(result.nextPadaTransition.utc).getTime() <
      new Date(result.nextNakshatraTransition.utc).getTime()
  );
});

test("Both transitions include valid Indian local date and time", async () => {
  const result = await getNakshatraAt(TEST_DATE);

  for (const transition of [
    result.nextPadaTransition,
    result.nextNakshatraTransition,
  ]) {
    assert.match(transition.utc, /^\d{4}-\d{2}-\d{2}T/);
    assert.match(transition.localDate, /^\d{4}-\d{2}-\d{2}$/);
    assert.match(transition.localTime, /^\d{2}:\d{2}:\d{2}$/);
    assert.ok(transition.localDateTime);
    assert.equal(transition.timeZone, "Asia/Kolkata");
  }
});

test("Remaining duration is positive and internally consistent", async () => {
  const result = await getNakshatraAt(TEST_DATE);

  for (const transition of [
    result.nextPadaTransition,
    result.nextNakshatraTransition,
  ]) {
    assert.ok(transition.remaining.totalMilliseconds > 0);
    assert.ok(transition.remaining.totalSeconds > 0);
    assert.ok(transition.remaining.days >= 0);
    assert.ok(transition.remaining.hours >= 0);
    assert.ok(transition.remaining.minutes >= 0);
    assert.ok(transition.remaining.seconds >= 0);
  }
});

test("Astronomical transitions reach their requested sidereal boundaries", async () => {
  const result = await getNakshatraAt(TEST_DATE);
  const eph = await createEphemera();

  for (const transition of [
    result.nextPadaTransition,
    result.nextNakshatraTransition,
  ]) {
    const date = new Date(transition.utc);

    const { jdUt, jdTt } = eph.utcToJd(
      date.getUTCFullYear(),
      date.getUTCMonth() + 1,
      date.getUTCDate(),
      date.getUTCHours(),
      date.getUTCMinutes(),
      date.getUTCSeconds() + date.getUTCMilliseconds() / 1000
    );

    const moon = eph.position(Body.Moon, jdUt, { apparent: true });
    const ayanamsa = eph.ayanamsaLahiri(jdTt);

    const longitude =
      ((moon.longitude - ayanamsa) % 360 + 360) % 360;

    const difference = Math.abs(
      ((longitude - transition.targetLongitude + 540) % 360) - 180
    );

    assert.ok(
      difference < 0.01,
      `Expected boundary ${transition.targetLongitude}, received ${longitude}; difference ${difference}`
    );
  }
});

test("Custom timezone is supported", async () => {
  const result = await getNakshatraAt(
    TEST_DATE,
    "UTC"
  );

  assert.equal(result.timeZone, "UTC");
  assert.equal(result.nextPadaTransition.timeZone, "UTC");
  assert.equal(result.nextNakshatraTransition.timeZone, "UTC");
});

test("Invalid dates and timezones are rejected", async () => {
  await assert.rejects(() => getNakshatraAt("invalid-date"));

  await assert.rejects(() =>
    getNakshatraAt(TEST_DATE, "Invalid/Timezone")
  );
});
