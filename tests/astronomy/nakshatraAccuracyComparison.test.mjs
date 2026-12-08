
import test from "node:test";
import assert from "node:assert/strict";

import * as Astronomy from "astronomy-engine";

import {
  getNakshatraAt,
} from "../../lib/astronomy/nakshatraEngine.js";

const TEST_DATES = [
  "2020-01-15T00:00:00.000Z",
  "2024-04-08T18:00:00.000Z",
  "2026-12-07T12:00:00.000Z",
  "2030-06-21T06:00:00.000Z",
  "2050-03-20T12:00:00.000Z",
];

const MAX_DIFFERENCE_DEGREES = 0.01;

function angularDifference(a, b) {
  const difference = Math.abs(a - b);
  return Math.min(difference, 360 - difference);
}

test("Ephemera and Astronomy Engine agree on Moon longitude across multiple dates", async () => {
  const results = [];

  for (const dateString of TEST_DATES) {
    const date = new Date(dateString);

    const ephemeraResult = await getNakshatraAt(date);

    const astronomyResult = Astronomy.EclipticGeoMoon(date);

    assert.ok(
      Number.isFinite(astronomyResult.lon),
      `Astronomy Engine returned invalid longitude for ${dateString}`
    );

    const difference = angularDifference(
      ephemeraResult.tropicalLongitude,
      astronomyResult.lon
    );

    results.push({
      date: dateString,
      ephemeraLongitude: ephemeraResult.tropicalLongitude,
      astronomyLongitude: astronomyResult.lon,
      differenceDegrees: difference,
      differenceArcseconds: difference * 3600,
    });

    assert.ok(
      difference <= MAX_DIFFERENCE_DEGREES,
      [
        `Moon longitude disagreement on ${dateString}.`,
        `Ephemera: ${ephemeraResult.tropicalLongitude}`,
        `Astronomy Engine: ${astronomyResult.lon}`,
        `Difference: ${difference} degrees`,
        `Allowed: ${MAX_DIFFERENCE_DEGREES} degrees`,
      ].join("\n")
    );
  }

  console.table(results);
});
