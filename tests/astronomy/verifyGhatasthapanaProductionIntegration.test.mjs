
import test from "node:test";
import assert from "node:assert/strict";

import {
  getUnifiedPanchangEventService,
} from "../../lib/astronomy/createCommonAstronomy.js";

// --------------------------------------------------
// CONFIGURATION
// --------------------------------------------------

const YEAR = 2027;

const LOCATION = {
  name: "Ambedkar Nagar, Uttar Pradesh, India",
  latitude: 26.4295,
  longitude: 82.5403,
  elevation: 100,
  timezone: "Asia/Kolkata",
  elevationKnown: true,
};

const TIMEZONE = "Asia/Kolkata";
const MONTH_SYSTEM = "purnimanta";

const GHATASTHAPANA_EVENT_IDS = new Set([
  "chaitra-navratri",
  "sharad-navratri",
]);

// --------------------------------------------------
// PRODUCTION LOG SUPPRESSION
// --------------------------------------------------

async function captureProductionLogs(callback) {
  const original = {
    log: console.log,
    info: console.info,
    debug: console.debug,
    warn: console.warn,
  };

  console.log = () => {};
  console.info = () => {};
  console.debug = () => {};
  console.warn = () => {};

  try {
    return await callback();
  } finally {
    console.log = original.log;
    console.info = original.info;
    console.debug = original.debug;
    console.warn = original.warn;
  }
}

// --------------------------------------------------
// HELPERS
// --------------------------------------------------

function getEventId(event) {
  return (
    event?.id ??
    event?.eventId ??
    event?.festivalId ??
    event?.observanceId ??
    event?.slug ??
    null
  );
}

function getAstronomy(day) {
  return (
    day?.astronomyPayload ??
    day?.astronomy ??
    {}
  );
}

function getSunrise(astronomy) {
  return (
    astronomy?.sunrise ??
    astronomy?.events?.sunrise ??
    null
  );
}

function getSunset(astronomy) {
  return (
    astronomy?.sunset ??
    astronomy?.events?.sunset ??
    null
  );
}

function getGhatasthapanaPeriod(astronomy) {
  return (
    astronomy?.specialRuleData?.ghatasthapanaMuhurta ??
    null
  );
}

function print(label, value) {
  console.log(`\n${label}`);
  console.log(JSON.stringify(value, null, 2));
}

// --------------------------------------------------
// PRODUCTION INTEGRATION TEST
// --------------------------------------------------

test(
  "Production integration: Chaitra and Sharad Ghatasthapana Muhurta",
  async () => {
    // ----------------------------------------------
    // 1. CREATE SERVICE
    // ----------------------------------------------

    const service = getUnifiedPanchangEventService();

    assert.ok(
      service,
      "Unified Panchang Event Service was not created."
    );

    assert.equal(
      typeof service.getYearDataset,
      "function",
      "getYearDataset() is not available."
    );

    // ----------------------------------------------
    // 2. FETCH PRODUCTION DATASET
    // Suppress internal production traces.
    // ----------------------------------------------

    const dataset = await captureProductionLogs(() =>
      service.getYearDataset(YEAR, {
        moduleName: "vratFestivals",
        location: LOCATION,
        timezone: TIMEZONE,
        monthSystem: MONTH_SYSTEM,
        forceRefresh: true,
      })
    );

    assert.ok(
      dataset && Array.isArray(dataset.days),
      "Production year dataset or dataset.days is missing."
    );

    assert.equal(
      dataset.days.length,
      365,
      `Expected 365 days for ${YEAR}.`
    );


    // TEMPORARY DATASET STRUCTURE DIAGNOSTIC

    const dayEventCount = dataset.days.reduce(
      (total, day) =>
        total +
        (Array.isArray(day?.events) ? day.events.length : 0),
      0
    );

    const targetDates = new Set([
      "2027-04-06",
      "2027-04-07",
      "2027-10-29",
      "2027-10-30",
    ]);

    const targetDaySamples = dataset.days
      .filter((day) => targetDates.has(day?.date))
      .map((day) => ({
        date: day.date,
        dayKeys: Object.keys(day),
        eventCount: Array.isArray(day.events)
          ? day.events.length
          : null,
        events: (Array.isArray(day.events) ? day.events : [])
          .map((event) => ({
            id: event?.id ?? null,
            eventId: event?.eventId ?? null,
            ruleId: event?.ruleId ?? null,
            title: event?.title ?? null,
            titleHi: event?.titleHi ?? null,
            titleEn: event?.titleEn ?? null,
            category: event?.category ?? null,
          })),
      }));

    console.log(
      "\nCOMPACT DATASET STRUCTURE",
      JSON.stringify({
        datasetKeys: Object.keys(dataset),
        dayCount: dataset.days.length,
        dayEventCount,
        topLevelEventCount: Array.isArray(dataset.events)
          ? dataset.events.length
          : null,
        targetDaySamples,
      }, null, 2)
    );

    return;

    // ----------------------------------------------
    // 4. BUILD TWO RECORDS FOR VERIFICATION
    // ----------------------------------------------

    const verification = occurrences.map((item) => {
      const sunrise = getSunrise(item.astronomy);
      const sunset = getSunset(item.astronomy);

      const period = getGhatasthapanaPeriod(
        item.astronomy
      );

      return {
        date: item.date,
        eventId: item.eventId,

        sunriseUtc: sunrise?.utc ?? null,
        sunsetUtc: sunset?.utc ?? null,

        periodStatus: period?.status ?? null,
        periodStartUtc: period?.startUtc ?? null,
        periodEndUtc: period?.endUtc ?? null,
        periodReason: period?.reason ?? null,
      };
    });

    // ----------------------------------------------
    // 5. VERIFY MUHURTA CALCULATIONS
    // ----------------------------------------------

    for (const item of verification) {
      assert.ok(
        item.date,
        `${item.eventId}: event date is missing.`
      );

      assert.ok(
        item.sunriseUtc,
        `${item.eventId}: sunrise UTC is missing.`
      );

      assert.ok(
        item.sunsetUtc,
        `${item.eventId}: sunset UTC is missing.`
      );

      assert.equal(
        item.periodStatus,
        "FOUND",
        `${item.eventId} (${item.date}): Ghatasthapana Muhurta is not FOUND. Reason: ${item.periodReason}`
      );

      assert.ok(
        item.periodStartUtc,
        `${item.eventId}: period start is missing.`
      );

      assert.ok(
        item.periodEndUtc,
        `${item.eventId}: period end is missing.`
      );

      const sunriseMs = Date.parse(item.sunriseUtc);
      const sunsetMs = Date.parse(item.sunsetUtc);
      const periodStartMs = Date.parse(item.periodStartUtc);
      const periodEndMs = Date.parse(item.periodEndUtc);

      assert.ok(
        Number.isFinite(sunriseMs) &&
        Number.isFinite(sunsetMs) &&
        Number.isFinite(periodStartMs) &&
        Number.isFinite(periodEndMs),
        `${item.eventId}: one or more UTC values are invalid.`
      );

      assert.ok(
        sunsetMs > sunriseMs,
        `${item.eventId}: sunset must be after sunrise.`
      );

      // Period must begin exactly at sunrise.
      assert.equal(
        periodStartMs,
        sunriseMs,
        `${item.eventId}: period start does not match sunrise.`
      );

      // Ghatasthapana convention:
      // First one-third of daytime duration.
      const expectedEndMs =
        sunriseMs +
        Math.floor((sunsetMs - sunriseMs) / 3);

      assert.equal(
        periodEndMs,
        expectedEndMs,
        `${item.eventId}: period end does not match the first one-third of daytime.`
      );

      assert.ok(
        periodEndMs > periodStartMs,
        `${item.eventId}: period duration is invalid.`
      );

      assert.ok(
        periodEndMs < sunsetMs,
        `${item.eventId}: period unexpectedly extends to sunset or beyond.`
      );
    }

    // ----------------------------------------------
    // 6. FINAL SUMMARY
    // ----------------------------------------------

    const summary = {
      year: YEAR,
      totalDays: dataset.days.length,
      navratriOccurrences: occurrences.length,
      verified: verification.length,

      found: verification.filter(
        (item) => item.periodStatus === "FOUND"
      ).length,

      pending: verification.filter(
        (item) => item.periodStatus === "PENDING"
      ).length,

      missing: verification.filter(
        (item) => !item.periodStatus
      ).length,

      allPeriodsMatchFirstThirdOfDaytime: true,
    };

    // Only two records and one summary are printed.
    print(
      "GHATASTHAPANA PERIOD VERIFICATION",
      verification
    );

    print(
      "FINAL GHATASTHAPANA INTEGRATION SUMMARY",
      summary
    );

    assert.equal(summary.verified, 2);
    assert.equal(summary.found, 2);
    assert.equal(summary.pending, 0);
    assert.equal(summary.missing, 0);
  }
);
