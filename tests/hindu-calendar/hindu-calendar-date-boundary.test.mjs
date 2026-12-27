
import "./helpers/hinduCalendarApiTestClient.mjs";
import test, { before } from "node:test";
import assert from "node:assert/strict";

const BASE_URL =
  process.env.ASTHAPRAVAH_TEST_BASE_URL ||
  "http://localhost:3000";

const LOCATION = {
  id: "ambedkar-nagar-default",
  name: "अंबेडकर नगर",
  type: "जिला",
  district: "अंबेडकर नगर",
  state: "उत्तर प्रदेश",
  country: "भारत",
  displayName: "अंबेडकर नगर, उत्तर प्रदेश",
  latitude: 26.4295,
  longitude: 82.5403,
  elevation: 100,
  source: "AsthaPravah Default",
};

let december2026;
let january2027;
let february2028;
let march2028;

async function fetchMonth(month) {
  const params = new URLSearchParams({
    month,
    location: JSON.stringify(LOCATION),
  });

  const response = await fetch(
    `${BASE_URL}/api/hindu-calendar?${params}`
  );

  const data = await response.json();

  assert.equal(
    response.status,
    200,
    `${month}: API should return HTTP 200`
  );

  assert.equal(
    data.success,
    true,
    `${month}: API should return success`
  );

  return data;
}

function getDate(data, date) {
  const result = data.days.find(
    (item) => item.date === date
  );

  assert.ok(result, `Missing calendar date: ${date}`);

  return result;
}

function toUTCDate(dateString) {
  const date = new Date(`${dateString}T00:00:00.000Z`);

  assert.ok(
    Number.isFinite(date.getTime()),
    `Invalid calendar date: ${dateString}`
  );

  return date;
}

function addOneDay(dateString) {
  const date = toUTCDate(dateString);

  date.setUTCDate(date.getUTCDate() + 1);

  return date.toISOString().slice(0, 10);
}

function assertContinuousDates(days, expectedStart, expectedEnd) {
  assert.equal(days[0].date, expectedStart);
  assert.equal(days[days.length - 1].date, expectedEnd);

  for (let index = 1; index < days.length; index += 1) {
    const expectedNextDate = addOneDay(
      days[index - 1].date
    );

    assert.equal(
      days[index].date,
      expectedNextDate,
      `Date gap or duplicate near ${days[index - 1].date}`
    );
  }
}

before(async () => {
  [
    december2026,
    january2027,
    february2028,
    march2028,
  ] = await Promise.all([
    fetchMonth("2026-12"),
    fetchMonth("2027-01"),
    fetchMonth("2028-02"),
    fetchMonth("2028-03"),
  ]);
});

// -----------------------------------------------------
// 1. YEAR-END BOUNDARY: DECEMBER 2026 -> JANUARY 2027
// -----------------------------------------------------

test("December 2026 ends on December 31", () => {
  assert.equal(december2026.daysInMonth, 31);

  assert.equal(
    december2026.days.at(-1).date,
    "2026-12-31"
  );
});

test("January 2027 starts on January 1", () => {
  assert.equal(january2027.daysInMonth, 31);

  assert.equal(
    january2027.days[0].date,
    "2027-01-01"
  );
});

test("Year boundary has no missing or duplicate date", () => {
  const lastDecemberDay =
    december2026.days.at(-1).date;

  const firstJanuaryDay =
    january2027.days[0].date;

  assert.equal(
    addOneDay(lastDecemberDay),
    firstJanuaryDay
  );

  assert.equal(lastDecemberDay, "2026-12-31");
  assert.equal(firstJanuaryDay, "2027-01-01");
});

test("Combined year-boundary dates remain continuous", () => {
  const combined = [
    ...december2026.days,
    ...january2027.days,
  ];

  assertContinuousDates(
    combined,
    "2026-12-01",
    "2027-01-31"
  );

  assert.equal(
    new Set(combined.map((day) => day.date)).size,
    combined.length,
    "Year boundary must not contain duplicate dates"
  );
});

// -----------------------------------------------------
// 2. LEAP-YEAR BOUNDARY: FEBRUARY 2028 -> MARCH 2028
// -----------------------------------------------------

test("Leap February 2028 ends on February 29", () => {
  assert.equal(february2028.daysInMonth, 29);

  assert.equal(
    february2028.days.at(-1).date,
    "2028-02-29"
  );
});

test("March 2028 starts on March 1", () => {
  assert.equal(march2028.daysInMonth, 31);

  assert.equal(
    march2028.days[0].date,
    "2028-03-01"
  );
});

test("Leap-day boundary has no missing date", () => {
  assert.equal(
    addOneDay("2028-02-28"),
    "2028-02-29"
  );

  assert.equal(
    addOneDay("2028-02-29"),
    "2028-03-01"
  );
});

test("Combined leap-year dates remain continuous", () => {
  const combined = [
    ...february2028.days,
    ...march2028.days,
  ];

  assertContinuousDates(
    combined,
    "2028-02-01",
    "2028-03-31"
  );

  assert.equal(
    new Set(combined.map((day) => day.date)).size,
    combined.length,
    "Leap-year boundary must not contain duplicate dates"
  );
});

// -----------------------------------------------------
// 3. CALENDAR RESPONSE CONSISTENCY AT BOUNDARIES
// -----------------------------------------------------

test("Year boundary days retain Panchang information", () => {
  const lastDay = getDate(
    december2026,
    "2026-12-31"
  );

  const firstDay = getDate(
    january2027,
    "2027-01-01"
  );

  for (const day of [lastDay, firstDay]) {
    assert.ok(day.month);
    assert.ok(day.purnimanta);
    assert.ok(day.amanta);
    assert.ok(day.tithi);
    assert.ok(day.paksha);
    assert.ok(day.vikramSamvat);
  }
});

test("Leap-year boundary days retain Panchang information", () => {
  const lastFebruaryDay = getDate(
    february2028,
    "2028-02-29"
  );

  const firstMarchDay = getDate(
    march2028,
    "2028-03-01"
  );

  for (const day of [
    lastFebruaryDay,
    firstMarchDay,
  ]) {
    assert.ok(day.month);
    assert.ok(day.purnimanta);
    assert.ok(day.amanta);
    assert.ok(day.tithi);
    assert.ok(day.paksha);
    assert.ok(day.vikramSamvat);
  }
});
