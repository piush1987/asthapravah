
import test from "node:test";
import assert from "node:assert/strict";

import { getYogaKaranaAt } from "../../lib/astronomy/nakshatraEngine.js";

const TEST_DATE = new Date("2026-12-08T06:35:00+05:30");
const TIME_ZONE = "Asia/Kolkata";

test("Karana calculation returns a valid karana", async () => {
  const result = await getYogaKaranaAt(TEST_DATE, TIME_ZONE);

  assert.ok(result.karana);
  assert.equal(typeof result.karana.index, "number");
  assert.equal(typeof result.karana.number, "number");
  assert.equal(typeof result.karana.name, "string");

  assert.ok(result.karana.index >= 0 && result.karana.index < 60);
  assert.ok(result.karana.number >= 1 && result.karana.number <= 60);
  assert.ok(result.karana.name.length > 0);
});

test("Karana calculation returns a valid next transition", async () => {
  const result = await getYogaKaranaAt(TEST_DATE, TIME_ZONE);
  const transition = result.karana.nextTransition;

  assert.ok(transition);
  assert.ok(transition.utc);
  assert.ok(transition.localDate);
  assert.ok(transition.localTime);
  assert.ok(transition.localDateTime);
  assert.ok(transition.remaining);

  assert.ok(Number.isFinite(new Date(transition.utc).getTime()));
  assert.ok(new Date(transition.utc).getTime() > TEST_DATE.getTime());

  assert.equal(transition.timeZone, TIME_ZONE);
});

test("Karana transition contains valid Indian local date and time", async () => {
  const result = await getYogaKaranaAt(TEST_DATE, TIME_ZONE);
  const transition = result.karana.nextTransition;

  assert.match(transition.localDate, /^\d{4}-\d{2}-\d{2}$/);
  assert.match(transition.localTime, /^\d{2}:\d{2}:\d{2}$/);
  assert.match(
    transition.localDateTime,
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/
  );
});

test("Karana calculation remains consistent for repeated calls", async () => {
  const first = await getYogaKaranaAt(TEST_DATE, TIME_ZONE);
  const second = await getYogaKaranaAt(TEST_DATE, TIME_ZONE);

  assert.equal(first.karana.index, second.karana.index);
  assert.equal(first.karana.number, second.karana.number);
  assert.equal(first.karana.name, second.karana.name);
});
