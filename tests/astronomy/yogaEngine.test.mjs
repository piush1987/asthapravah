
import test from "node:test";
import assert from "node:assert/strict";

import { getYogaKaranaAt } from "../../lib/astronomy/nakshatraEngine.js";

const TEST_DATE = new Date("2026-12-08T06:35:00+05:30");
const TIME_ZONE = "Asia/Kolkata";

test("Yoga calculation returns a valid yoga", async () => {
  const result = await getYogaKaranaAt(TEST_DATE, TIME_ZONE);

  assert.ok(result.yoga);
  assert.equal(typeof result.yoga.index, "number");
  assert.equal(typeof result.yoga.number, "number");
  assert.equal(typeof result.yoga.name, "string");

  assert.ok(result.yoga.index >= 0 && result.yoga.index < 27);
  assert.ok(result.yoga.number >= 1 && result.yoga.number <= 27);
  assert.ok(result.yoga.name.length > 0);
});

test("Yoga calculation returns a valid next transition", async () => {
  const result = await getYogaKaranaAt(TEST_DATE, TIME_ZONE);
  const transition = result.yoga.nextTransition;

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

test("Yoga transition contains valid Indian local date and time", async () => {
  const result = await getYogaKaranaAt(TEST_DATE, TIME_ZONE);
  const transition = result.yoga.nextTransition;

  assert.match(transition.localDate, /^\d{4}-\d{2}-\d{2}$/);
  assert.match(transition.localTime, /^\d{2}:\d{2}:\d{2}$/);
  assert.match(
    transition.localDateTime,
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/
  );
});

test("Yoga calculation remains consistent for repeated calls", async () => {
  const first = await getYogaKaranaAt(TEST_DATE, TIME_ZONE);
  const second = await getYogaKaranaAt(TEST_DATE, TIME_ZONE);

  assert.equal(first.yoga.index, second.yoga.index);
  assert.equal(first.yoga.number, second.yoga.number);
  assert.equal(first.yoga.name, second.yoga.name);
});


test("Yoga changes correctly across its next transition boundary", async () => {
  const result = await getYogaKaranaAt(TEST_DATE, TIME_ZONE);
  const transition = result.yoga.nextTransition;

  const transitionTime = new Date(transition.utc);
  const beforeTransition = new Date(transitionTime.getTime() - 2000);
  const afterTransition = new Date(transitionTime.getTime() + 2000);

  const before = await getYogaKaranaAt(beforeTransition, TIME_ZONE);
  const after = await getYogaKaranaAt(afterTransition, TIME_ZONE);

  assert.equal(
    before.yoga.index,
    result.yoga.index,
    "Yoga should remain unchanged before the transition"
  );

  assert.notEqual(
    after.yoga.index,
    result.yoga.index,
    "Yoga should change after the transition"
  );

  assert.equal(
    after.yoga.index,
    (result.yoga.index + 1) % 27,
    "Yoga should advance to the next sequential index"
  );
});
