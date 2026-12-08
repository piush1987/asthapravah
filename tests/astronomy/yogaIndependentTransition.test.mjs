
import test from "node:test";
import assert from "node:assert/strict";

import * as Astronomy from "astronomy-engine";
import { createEphemera } from "@astrologer/ephemera";

import { getYogaKaranaAt } from "../../lib/astronomy/nakshatraEngine.js";

const ephemera = await createEphemera();

const YOGA_SPAN = 360 / 27;

function normalizeDegrees(degrees) {
  return ((degrees % 360) + 360) % 360;
}

function signedAngularDifference(angle, target) {
  return ((angle - target + 540) % 360) - 180;
}

function getIndependentYogaAngle(date) {
  const seconds =
    date.getUTCSeconds() + date.getUTCMilliseconds() / 1000;

  const { jdTt } = ephemera.utcToJd(
    date.getUTCFullYear(),
    date.getUTCMonth() + 1,
    date.getUTCDate(),
    date.getUTCHours(),
    date.getUTCMinutes(),
    seconds
  );

  const sunLongitude = Astronomy.SunPosition(date).elon;
  const moonLongitude = Astronomy.EclipticGeoMoon(date).lon;
  const ayanamsa = ephemera.ayanamsaLahiri(jdTt);

  return normalizeDegrees(
    sunLongitude + moonLongitude - 2 * ayanamsa
  );
}

function findIndependentYogaCrossing(targetAngle, approximateTime) {
  let low = new Date(approximateTime.getTime() - 30 * 60 * 1000);
  let high = new Date(approximateTime.getTime() + 30 * 60 * 1000);

  let lowDifference = signedAngularDifference(
    getIndependentYogaAngle(low),
    targetAngle
  );

  let highDifference = signedAngularDifference(
    getIndependentYogaAngle(high),
    targetAngle
  );

  assert.ok(
    lowDifference < 0 && highDifference > 0,
    `Independent Yoga crossing is not bracketed. Before: ${lowDifference}, After: ${highDifference}`
  );

  for (let i = 0; i < 50; i += 1) {
    const midpoint = new Date(
      low.getTime() + (high.getTime() - low.getTime()) / 2
    );

    const difference = signedAngularDifference(
      getIndependentYogaAngle(midpoint),
      targetAngle
    );

    if (difference < 0) {
      low = midpoint;
    } else {
      high = midpoint;
    }

    if (high.getTime() - low.getTime() <= 100) {
      break;
    }
  }

  return new Date((low.getTime() + high.getTime()) / 2);
}

const testDates = [
  "2020-01-15T00:00:00.000Z",
  "2024-04-08T18:00:00.000Z",
  "2026-12-07T12:00:00.000Z",
  "2030-06-21T06:00:00.000Z",
  "2050-03-20T12:00:00.000Z",
];

test(
  "Yoga transition UTC matches independent Astronomy Engine calculation",
  async () => {
    const results = [];

    for (const dateString of testDates) {
      const startDate = new Date(dateString);
      const engineResult = await getYogaKaranaAt(startDate);

      const transition = engineResult.yoga.nextTransition;

      assert.ok(transition?.utc, "Engine transition UTC must exist");

      const engineTime = new Date(transition.utc);

      const targetAngle = normalizeDegrees(
        (Math.floor(engineResult.yoga.angle / YOGA_SPAN) + 1) *
          YOGA_SPAN
      );

      const independentTime = findIndependentYogaCrossing(
        targetAngle,
        engineTime
      );

      const differenceSeconds =
        Math.abs(engineTime.getTime() - independentTime.getTime()) / 1000;

      results.push({
        date: dateString,
        engineUTC: engineTime.toISOString(),
        independentUTC: independentTime.toISOString(),
        differenceSeconds: differenceSeconds.toFixed(2),
      });

      assert.ok(
        differenceSeconds <= 90,
        `Yoga transition differs by ${differenceSeconds.toFixed(2)} seconds for ${dateString}`
      );
    }

    console.table(results);
  }
);
