
import test from "node:test";
import assert from "node:assert/strict";

import {
  validateTimeZone,
  getDateParts,
  formatInTimeZone,
  indiaMidnightToUtc,
  nextIndiaMidnightToUtc,
  getIndiaDayUtcRange,
  getTodayInTimeZone,
} from "../../lib/astronomy/timeUtils.js";

test("Asia/Kolkata timezone is valid", () => {
  assert.equal(validateTimeZone(), "Asia/Kolkata");
});

test("Invalid timezone is rejected", () => {
  assert.throws(() => validateTimeZone("Invalid/Zone"));
});

test("India midnight converts correctly to UTC", () => {
  assert.equal(
    indiaMidnightToUtc("2026-12-07"),
    "2026-12-06T18:30:00.000Z"
  );
});

test("Next India midnight converts correctly to UTC", () => {
  assert.equal(
    nextIndiaMidnightToUtc("2026-12-07"),
    "2026-12-07T18:30:00.000Z"
  );
});

test("India day UTC range is correct", () => {
  assert.deepEqual(getIndiaDayUtcRange("2026-12-07"), {
    startUtc: "2026-12-06T18:30:00.000Z",
    endUtc: "2026-12-07T18:30:00.000Z",
  });
});

test("UTC instant formats to correct Indian date and time", () => {
  const result = formatInTimeZone("2026-12-07T01:06:50.087Z");

  assert.equal(result.date, "2026-12-07");
  assert.equal(result.time, "06:36:50");
  assert.equal(result.timeZone, "Asia/Kolkata");
});

test("Date parts are correct in Asia/Kolkata", () => {
  assert.deepEqual(
    getDateParts("2026-12-07T01:06:50.087Z"),
    { year: 2026, month: 12, day: 7 }
  );
});

test("Today in timezone uses the supplied instant", () => {
  assert.equal(
    getTodayInTimeZone(
      "Asia/Kolkata",
      new Date("2026-12-06T20:00:00.000Z")
    ),
    "2026-12-07"
  );
});

test("Invalid calendar date is rejected", () => {
  assert.throws(() => indiaMidnightToUtc("2026-02-30"));
});

test("Incorrect date format is rejected", () => {
  assert.throws(() => indiaMidnightToUtc("07-12-2026"));
});
