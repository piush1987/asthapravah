
import test from "node:test";
import assert from "node:assert/strict";

import {
  getDailyAstronomy,
} from "../../lib/astronomy/dailyAstronomy.js";

const options = {
  localDate: "2026-12-07",
  location: {
    latitude: 26.7922,
    longitude: 82.1998,
    elevation: 100,
  },
};

test("Daily astronomy returns the requested Indian date", async () => {
  const result = await getDailyAstronomy(options);

  assert.equal(result.date, "2026-12-07");
  assert.equal(result.timeZone, "Asia/Kolkata");
});

test("UTC range covers one complete Indian calendar day", async () => {
  const result = await getDailyAstronomy(options);

  assert.deepEqual(result.utcRange, {
    startUtc: "2026-12-06T18:30:00.000Z",
    endUtc: "2026-12-07T18:30:00.000Z",
  });
});

test("Sunrise and sunset are found for the test location", async () => {
  const result = await getDailyAstronomy(options);

  assert.equal(result.sunrise.found, true);
  assert.equal(result.sunset.found, true);
});

test("Every found event belongs to the requested Indian date", async () => {
  const result = await getDailyAstronomy(options);

  for (const eventName of ["sunrise", "sunset", "moonrise", "moonset"]) {
    const event = result[eventName];

    if (event.found) {
      assert.equal(event.localDate, options.localDate);
      assert.match(event.localTime, /^\d{2}:\d{2}:\d{2}$/);
      assert.ok(event.localDateTime.startsWith(options.localDate));
      assert.ok(event.time.endsWith("Z"));
    } else {
      assert.equal(event.localDate, null);
      assert.equal(event.localTime, null);
      assert.equal(event.localDateTime, null);
    }
  }
});

test("Invalid local calendar date is rejected", async () => {
  await assert.rejects(
    () =>
      getDailyAstronomy({
        ...options,
        localDate: "2026-02-30",
      }),
    RangeError
  );
});

test("Invalid geographic location is rejected", async () => {
  await assert.rejects(
    () =>
      getDailyAstronomy({
        localDate: options.localDate,
        location: {
          latitude: 120,
          longitude: 82,
          elevation: 100,
        },
      }),
    RangeError
  );
});

test("Missing location is rejected", async () => {
  await assert.rejects(
    () =>
      getDailyAstronomy({
        localDate: options.localDate,
      }),
    TypeError
  );
});
