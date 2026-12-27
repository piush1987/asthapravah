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

async function fetchMonth(month) {
  const params = new URLSearchParams({
    month,
    location: JSON.stringify(LOCATION),
  });

  const response = await fetch(
    `${BASE_URL}/api/hindu-calendar?${params}`
  );

  const data = await response.json();

  assert.equal(response.status, 200);
  assert.equal(data.success, true);

  return data;
}

function getDay(date) {
  const day = december2026.days.find(
    (item) => item.date === date
  );

  assert.ok(day, `Calendar date missing: ${date}`);

  return day;
}

function getMonthName(value) {
  if (typeof value === "string") return value;

  if (value && typeof value === "object") {
    return (
      value.month ||
      value.nameHindi ||
      value.name ||
      value.displayName ||
      null
    );
  }

  return null;
}

before(async () => {
  december2026 = await fetchMonth("2026-12");
});

// --------------------------------------------------
// 1. AMAVASYA -> SHUKLA PRATIPADA
// --------------------------------------------------

test("8 December 2026 is Krishna Amavasya", () => {
  const day = getDay("2026-12-08");

  assert.equal(day.tithi, "अमावस्या");
  assert.equal(day.paksha, "कृष्ण पक्ष");
});

test("9 December 2026 is Shukla Pratipada", () => {
  const day = getDay("2026-12-09");

  assert.equal(day.tithi, "प्रतिपदा");
  assert.equal(day.paksha, "शुक्ल पक्ष");
});

test("Amavasya to Pratipada boundary has correct lunar months", () => {
  const amavasya = getDay("2026-12-08");
  const pratipada = getDay("2026-12-09");

  // Purnimanta month remains Margashirsha.
  assert.equal(
    getMonthName(amavasya.purnimanta),
    "मार्गशीर्ष"
  );

  assert.equal(
    getMonthName(pratipada.purnimanta),
    "मार्गशीर्ष"
  );

  // Amanta changes to Margashirsha after Amavasya.
  assert.equal(
    getMonthName(amavasya.amanta),
    "कार्तिक"
  );

  assert.equal(
    getMonthName(pratipada.amanta),
    "मार्गशीर्ष"
  );
});

// --------------------------------------------------
// 2. PURNIMA -> KRISHNA PAKSHA
// --------------------------------------------------

test("24 December 2026 is Shukla Purnima", () => {
  const day = getDay("2026-12-24");

  assert.equal(day.tithi, "पूर्णिमा");
  assert.equal(day.paksha, "शुक्ल पक्ष");
});

test("25 December 2026 is Krishna Paksha", () => {
  const day = getDay("2026-12-25");

  assert.equal(day.paksha, "कृष्ण पक्ष");
});

test("Purnimanta month changes after the Purnima boundary", () => {
  const purnima = getDay("2026-12-24");
  const nextDay = getDay("2026-12-25");

  assert.equal(
    getMonthName(purnima.purnimanta),
    "मार्गशीर्ष"
  );

  assert.equal(
    getMonthName(nextDay.purnimanta),
    "पौष"
  );

  // Amanta remains Margashirsha during Krishna Paksha.
  assert.equal(
    getMonthName(purnima.amanta),
    "मार्गशीर्ष"
  );

  assert.equal(
    getMonthName(nextDay.amanta),
    "मार्गशीर्ष"
  );
});

// --------------------------------------------------
// 3. BOTH MONTH SYSTEMS MUST REMAIN CONSISTENT
// --------------------------------------------------

test("Amanta and Purnimanta identify their respective months on Amavasya", () => {
  const day = getDay("2026-12-08");

  assert.equal(day.tithi, "अमावस्या");

  assert.equal(
    getMonthName(day.amanta),
    "कार्तिक"
  );

  assert.equal(
    getMonthName(day.purnimanta),
    "मार्गशीर्ष"
  );
});

test("Amanta and Purnimanta agree on Shukla Pratipada", () => {
  const day = getDay("2026-12-09");

  assert.equal(day.tithi, "प्रतिपदा");

  assert.equal(
    getMonthName(day.amanta),
    "मार्गशीर्ष"
  );

  assert.equal(
    getMonthName(day.purnimanta),
    "मार्गशीर्ष"
  );
});

test("Panchang boundary dates contain complete astronomical data", () => {
  const dates = [
    "2026-12-08",
    "2026-12-09",
    "2026-12-24",
    "2026-12-25",
  ];

  for (const date of dates) {
    const day = getDay(date);

    assert.ok(day.tithi, `${date}: missing Tithi`);
    assert.ok(day.paksha, `${date}: missing Paksha`);
    assert.ok(day.nakshatra, `${date}: missing Nakshatra`);
    assert.ok(day.yoga, `${date}: missing Yoga`);
    assert.ok(day.karana, `${date}: missing Karana`);
    assert.ok(day.purnimanta, `${date}: missing Purnimanta`);
    assert.ok(day.amanta, `${date}: missing Amanta`);
  }
});