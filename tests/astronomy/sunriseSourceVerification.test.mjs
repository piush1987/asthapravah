
import test from "node:test";
import assert from "node:assert/strict";

import { getPanchang } from "../../lib/panchang.js";
import {
  getDailyAstronomy,
} from "../../lib/astronomy/dailyAstronomy.js";

const OPTIONS = {
  date: "2026-12-07",
  location: {
    latitude: 26.7922,
    longitude: 82.1998,
    elevation: 100,
  },
};

test("Panchang calculation timestamp matches Daily Astronomy sunrise event", async () => {
  const panchang = await getPanchang(
    OPTIONS.date,
    OPTIONS.location
  );

  const dailyAstronomy = await getDailyAstronomy({
    localDate: OPTIONS.date,
    location: OPTIONS.location,
  });

  const panchangSunrise = new Date(
    panchang.calculation.nakshatraCalculationTime
  );

  const dailySunrise = new Date(
    dailyAstronomy.sunrise.time
  );

  assert.ok(
    dailyAstronomy.sunrise.found,
    "Daily Astronomy must find sunrise"
  );

  assert.ok(
    Number.isFinite(panchangSunrise.getTime()),
    "Panchang sunrise timestamp must be valid"
  );

  assert.ok(
    Number.isFinite(dailySunrise.getTime()),
    "Daily Astronomy sunrise timestamp must be valid"
  );

  assert.equal(
    panchangSunrise.getTime(),
    dailySunrise.getTime(),
    "Panchang calculation must use the exact Daily Astronomy sunrise instant"
  );

  console.log({
    date: OPTIONS.date,
    panchangSunriseUTC: panchangSunrise.toISOString(),
    dailyAstronomySunriseUTC: dailySunrise.toISOString(),
    differenceMilliseconds: Math.abs(
      panchangSunrise.getTime() - dailySunrise.getTime()
    ),
  });
});
