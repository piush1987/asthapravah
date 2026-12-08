
import test, { before } from "node:test";
import assert from "node:assert/strict";

const BASE_URL =
  process.env.ASTHAPRAVAH_TEST_BASE_URL || "http://localhost:3000";

const TEST_LOCATION = {
  id: "ambedkar-nagar-default",
  name: "अंबेडकर नगर",
  type: "जिला",
  tehsil: "",
  district: "अंबेडकर नगर",
  admin1: "उत्तर प्रदेश",
  admin2: "अंबेडकर नगर",
  state: "उत्तर प्रदेश",
  country: "भारत",
  displayName: "अंबेडकर नगर, उत्तर प्रदेश",
  latitude: 26.4295,
  longitude: 82.5403,
  elevation: 100,
  source: "AsthaPravah Default",
};

let december2026;

function getCalendarUrl(month) {
  const params = new URLSearchParams({
    month,
    location: JSON.stringify(TEST_LOCATION),
  });

  return `${BASE_URL}/api/hindu-calendar?${params.toString()}`;
}

async function requestMonth(month) {
  const response = await fetch(getCalendarUrl(month));
  const data = await response.json();

  return { response, data };
}

function getDay(date) {
  const day = december2026?.days?.find(
    (item) => item.date === date
  );

  assert.ok(day, `Calendar data missing for ${date}`);
  return day;
}

function getMonthName(value) {
  if (typeof value === "string") {
    return value;
  }

  return (
    value?.month ||
    value?.nameHindi ||
    value?.name ||
    value?.displayName ||
    null
  );
}

function hasReadableName(value) {
  if (typeof value === "string") {
    return value.trim().length > 0;
  }

  if (!value || typeof value !== "object") {
    return false;
  }

  return [
    value.nameHindi,
    value.name,
    value.displayName,
    value.label,
    value.nameEnglish,
  ].some(
    (item) =>
      typeof item === "string" && item.trim().length > 0
  );
}

// Fetch December data once for the related test cases.
before(async () => {
  const { response, data } = await requestMonth("2026-12");

  assert.equal(
    response.status,
    200,
    "Hindu Calendar API must return HTTP 200"
  );

  assert.equal(
    data.success,
    true,
    "Hindu Calendar API must return success: true"
  );

  december2026 = data;
});

// -----------------------------------------------------
// 1. API RESPONSE TESTS
// -----------------------------------------------------

test("API returns December 2026 calendar successfully", () => {
  assert.equal(december2026.month, "2026-12");
  assert.equal(december2026.year, 2026);
  assert.equal(december2026.monthNumber, 12);
  assert.equal(december2026.daysInMonth, 31);
  assert.ok(Array.isArray(december2026.days));
});

test("API returns the requested location", () => {
  assert.ok(december2026.location);

  assert.equal(
    december2026.location.latitude,
    TEST_LOCATION.latitude
  );

  assert.equal(
    december2026.location.longitude,
    TEST_LOCATION.longitude
  );
});

// -----------------------------------------------------
// 2. MONTH GRID AND DATE CONTINUITY TESTS
// -----------------------------------------------------

test("December contains exactly 31 calendar days", () => {
  assert.equal(december2026.days.length, 31);
});

test("Every December date is present without gaps or duplicates", () => {
  const expectedDates = Array.from(
    { length: 31 },
    (_, index) =>
      `2026-12-${String(index + 1).padStart(2, "0")}`
  );

  const actualDates = december2026.days.map(
    (item) => item.date
  );

  assert.deepEqual(actualDates, expectedDates);

  assert.equal(
    new Set(actualDates).size,
    actualDates.length,
    "Calendar must not contain duplicate dates"
  );
});

test("First and last dates of December are correct", () => {
  assert.equal(december2026.days[0].date, "2026-12-01");

  assert.equal(
    december2026.days[30].date,
    "2026-12-31"
  );
});

// -----------------------------------------------------
// 3. DAILY PANCHANG DATA COMPLETENESS TESTS
// -----------------------------------------------------

test("Every calendar day contains required Panchang data", () => {
  const requiredFields = [
    "date",
    "englishDate",
    "vikramSamvat",
    "monthSystem",
    "month",
    "monthIndex",
    "isAdhikMaas",
    "purnimanta",
    "amanta",
    "paksha",
    "tithi",
    "tithiIndex",
    "tithiNumber",
    "tithiDisplayName",
    "vara",
    "yoga",
    "karana",
    "nakshatra",
    "sunrise",
    "sunset",
  ];

  for (const day of december2026.days) {
    for (const field of requiredFields) {
      assert.notEqual(
        day[field],
        null,
        `${day.date}: ${field} must not be null`
      );

      assert.notEqual(
        day[field],
        undefined,
        `${day.date}: ${field} must not be undefined`
      );
    }
  }
});

test("Every day has readable Vara, Nakshatra, Yoga and Karana", () => {
  for (const day of december2026.days) {
    for (const field of [
      "vara",
      "nakshatra",
      "yoga",
      "karana",
    ]) {
      assert.ok(
        hasReadableName(day[field]),
        `${day.date}: ${field} must contain a readable name`
      );
    }
  }
});

test("Every day contains valid Purnimanta and Amanta month names", () => {
  for (const day of december2026.days) {
    assert.ok(
      getMonthName(day.purnimanta),
      `${day.date}: Purnimanta month is missing`
    );

    assert.ok(
      getMonthName(day.amanta),
      `${day.date}: Amanta month is missing`
    );
  }
});

// -----------------------------------------------------
// 4. PURNIMANTA / AMANTA MONTH BOUNDARY TESTS
// -----------------------------------------------------

test("December 8: Amavasya belongs to Margashirsha", () => {
  const day = getDay("2026-12-08");

  assert.equal(
    getMonthName(day.purnimanta),
    "मार्गशीर्ष"
  );

  assert.equal(
    getMonthName(day.amanta),
    "मार्गशीर्ष"
  );

  assert.equal(day.paksha, "कृष्ण पक्ष");
  assert.equal(day.tithi, "अमावस्या");
});

test("December 9: Purnimanta and Amanta month names differ", () => {
  const day = getDay("2026-12-09");

  assert.equal(
    getMonthName(day.purnimanta),
    "मार्गशीर्ष"
  );

  assert.equal(
    getMonthName(day.amanta),
    "पौष"
  );

  assert.equal(day.paksha, "शुक्ल पक्ष");
  assert.equal(day.tithi, "प्रतिपदा");
});

test("December 24: Purnima remains in Purnimanta Margashirsha", () => {
  const day = getDay("2026-12-24");

  assert.equal(
    getMonthName(day.purnimanta),
    "मार्गशीर्ष"
  );

  assert.equal(
    getMonthName(day.amanta),
    "पौष"
  );

  assert.equal(day.paksha, "शुक्ल पक्ष");
  assert.equal(day.tithi, "पूर्णिमा");
});

test("December 25: Purnimanta month changes to Pausha", () => {
  const day = getDay("2026-12-25");

  assert.equal(
    getMonthName(day.purnimanta),
    "पौष"
  );

  assert.equal(
    getMonthName(day.amanta),
    "पौष"
  );

  assert.equal(day.paksha, "कृष्ण पक्ष");
  assert.equal(day.tithi, "द्वितीया");
});

// -----------------------------------------------------
// 5. GREGORIAN MONTH LENGTH AND LEAP YEAR TESTS
// -----------------------------------------------------

test("February 2028 contains 29 days (leap year)", async () => {
  const { response, data } = await requestMonth("2028-02");

  assert.equal(response.status, 200);
  assert.equal(data.success, true);
  assert.equal(data.daysInMonth, 29);
  assert.equal(data.days.length, 29);

  assert.equal(data.days[0].date, "2028-02-01");
  assert.equal(data.days[28].date, "2028-02-29");
});

test("February 2027 contains 28 days (non-leap year)", async () => {
  const { response, data } = await requestMonth("2027-02");

  assert.equal(response.status, 200);
  assert.equal(data.success, true);
  assert.equal(data.daysInMonth, 28);
  assert.equal(data.days.length, 28);

  assert.equal(data.days[0].date, "2027-02-01");
  assert.equal(data.days[27].date, "2027-02-28");
});

// -----------------------------------------------------
// 6. INVALID INPUT AND API METHOD TESTS
// -----------------------------------------------------

test("API rejects an incorrectly formatted month", async () => {
  const { response } = await requestMonth("December-2026");

  assert.equal(response.status, 400);
});

test("API rejects month number 13", async () => {
  const { response } = await requestMonth("2026-13");

  assert.equal(response.status, 400);
});

test("API rejects month number 00", async () => {
  const { response } = await requestMonth("2026-00");

  assert.equal(response.status, 400);
});

test("API rejects unsupported HTTP methods", async () => {
  const response = await fetch(
    `${BASE_URL}/api/hindu-calendar?month=2026-12`,
    { method: "POST" }
  );

  assert.equal(response.status, 405);
});
