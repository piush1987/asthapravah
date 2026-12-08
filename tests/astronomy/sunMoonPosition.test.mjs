
import test from "node:test";
import assert from "node:assert/strict";
import * as Astronomy from "astronomy-engine";

import {
  normalizeDegrees,
  calculateAngularDifference,
  getSunPosition,
  getMoonPosition,
  getSunMoonPosition,
} from "../../lib/astronomy/sunMoonPosition.js";

const TEST_DATE = "2026-12-07T01:06:50.087Z";

test("Longitude normalization handles positive and negative angles", () => {
  assert.equal(normalizeDegrees(370), 10);
  assert.equal(normalizeDegrees(-10), 350);
  assert.equal(normalizeDegrees(720), 0);
});

test("Longitude normalization rejects non-finite values", () => {
  assert.throws(() => normalizeDegrees(Number.NaN));
  assert.throws(() => normalizeDegrees(Number.POSITIVE_INFINITY));
});

test("Angular difference is Moon longitude minus Sun longitude", () => {
  assert.equal(calculateAngularDifference(350, 10), 20);
  assert.equal(calculateAngularDifference(10, 350), 340);
});

test("Angular difference rejects invalid longitude values", () => {
  assert.throws(() => calculateAngularDifference(10, Number.NaN));
});

test("Sun position returns valid geocentric ecliptic coordinates", () => {
  const result = getSunPosition(TEST_DATE);
  const raw = Astronomy.SunPosition(new Date(TEST_DATE));

  assert.equal(result.body, "sun");
  assert.equal(result.utc, TEST_DATE);
  assert.equal(result.coordinateType, "geocentric-ecliptic");

  assert.ok(result.longitude >= 0 && result.longitude < 360);
  assert.ok(Number.isFinite(result.latitude));

  assert.ok(
    Math.abs(result.longitude - ((raw.elon % 360) + 360) % 360) < 1e-10
  );
});

test("Moon position returns valid geocentric ecliptic coordinates", () => {
  const result = getMoonPosition(TEST_DATE);
  const raw = Astronomy.EclipticGeoMoon(new Date(TEST_DATE));

  assert.equal(result.body, "moon");
  assert.equal(result.utc, TEST_DATE);
  assert.equal(result.coordinateType, "geocentric-ecliptic");

  assert.ok(result.longitude >= 0 && result.longitude < 360);
  assert.ok(Number.isFinite(result.latitude));

  assert.ok(
    Math.abs(result.longitude - ((raw.lon % 360) + 360) % 360) < 1e-10
  );
});

test("Combined Sun and Moon position has consistent angular difference", () => {
  const result = getSunMoonPosition(TEST_DATE);

  assert.equal(result.utc, TEST_DATE);
  assert.equal(result.coordinateType, "geocentric-ecliptic");

  assert.equal(
    result.angularDifferenceDegrees,
    calculateAngularDifference(
      result.sun.longitude,
      result.moon.longitude
    )
  );

  assert.ok(
    result.angularDifferenceDegrees >= 0 &&
    result.angularDifferenceDegrees < 360
  );
});

test("Sun position rejects an invalid date", () => {
  assert.throws(() => getSunPosition("not-a-date"));
});

test("Moon position rejects an invalid date", () => {
  assert.throws(() => getMoonPosition("not-a-date"));
});

test("Combined position rejects an invalid date", () => {
  assert.throws(() => getSunMoonPosition("not-a-date"));
});
