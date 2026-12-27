
import test from "node:test";
import assert from "node:assert/strict";

import handler from "../../pages/api/vrat-festivals.js";

import {
  DEFAULT_LOCATION_PROFILE,
  getVratFestivalRule,
  getVratFestivalsForLocation,
} from "../../data/vratFestivals.js";

import {
  getUnifiedPanchangEventService,
} from "../../lib/astronomy/createCommonAstronomy.js";

import {
  resolveUnifiedObservances,
} from "../../lib/astronomy/UnifiedPanchangObservanceResolver.js";

// --------------------------------------------------
// CONFIGURATION
// --------------------------------------------------

const TARGET_DATE = "2027-03-22";
const TARGET_YEAR = 2027;

const WINDOW_DATES = [
  "2027-03-20",
  "2027-03-21",
  "2027-03-22",
  "2027-03-23",
];

const LOCATION = {
  ...DEFAULT_LOCATION_PROFILE,
  name: "Ambedkar Nagar, Uttar Pradesh, India",
  displayName: "Ambedkar Nagar, Uttar Pradesh, India",
  city: "Ambedkar Nagar",
  stateCode: "UP",
  latitude: 26.4295,
  longitude: 82.5403,
  elevation: 100,
  timezone: "Asia/Kolkata",
  elevationKnown: true,
};

const TARGET_IDS = [
  "holika-dahan",
  "holi",
];

const TARGET_ID_SET = new Set(TARGET_IDS);

// --------------------------------------------------
// GENERAL HELPERS
// --------------------------------------------------

function heading(value) {
  console.log("\n==================================================");
  console.log(value);
  console.log("==================================================");
}

function print(label, value) {
  console.log(`\n[TRACE] ${label}`);
  console.log(JSON.stringify(value, null, 2));
}

function getId(item) {
  return (
    item?.eventId ??
    item?.id ??
    item?.event?.id ??
    null
  );
}

function getEventId(event) {
  return (
    event?.id ??
    event?.eventId ??
    event?.event?.id ??
    null
  );
}

function getTargets(items) {
  if (!Array.isArray(items)) return [];

  return items.filter((item) =>
    TARGET_ID_SET.has(getId(item))
  );
}

function summarizeEvent(event) {
  if (!event) return null;

  return {
    id: getId(event),
    title: event.title ?? event.name ?? null,
    date: event.date ?? event.observanceDate ?? null,

    active: event.active ?? null,
    eventType: event.eventType ?? null,

    normalRuleId: event.normalRuleId ?? null,
    specialRuleId: event.specialRuleId ?? null,

    normalRule: event.normalRule ?? null,
    specialRule: event.specialRule ?? null,
    paranaRule: event.paranaRule ?? null,

    calculationStatus: event.calculationStatus ?? null,
    calculationReason: event.calculationReason ?? null,

    dateBasis: event.dateBasis ?? null,
    matchedBy: event.matchedBy ?? null,

    specialRuleResult: event.specialRuleResult ?? null,
    paranaResult: event.paranaResult ?? null,

    specialRuleData:
      event.specialRuleData ??
      event.astronomy?.specialRuleData ??
      null,
  };
}

function createMockResponse() {
  return {
    statusCode: 200,
    body: null,

    status(code) {
      this.statusCode = code;
      return this;
    },

    json(body) {
      this.body = body;
      return this;
    },

    setHeader() {
      return this;
    },

    end(body) {
      this.body = body;
      return this;
    },
  };
}

// --------------------------------------------------
// CANONICAL DATA HELPERS
// --------------------------------------------------

function getCanonicalDay(dataset, date) {
  assert.ok(
    Array.isArray(dataset?.days),
    "Event Service dataset.days must be an array."
  );

  const matches = dataset.days.filter(
    (day) => day?.date === date
  );

  assert.equal(
    matches.length,
    1,
    `Expected exactly one canonical day for ${date}; received ${matches.length}.`
  );

  return matches[0];
}

function getCanonicalSunrise(day, date) {
  const astronomy =
    day?.astronomyPayload ??
    day?.astronomy;



  const event = astronomy?.events?.sunrise;
  const eventStatus = astronomy?.events?.eventStatus?.sunrise;

  const status =
    typeof eventStatus === "string"
      ? eventStatus
      : eventStatus?.status ?? event?.status;

  const timestamp =
    typeof event === "string"
      ? event
      : event?.utc ??
        event?.timestampUtc ??
        event?.time ??
        event?.date;

  assert.ok(
    !status || status === "FOUND",
    `Sunrise is not FOUND for ${date}; received ${status}.`
  );

  assert.ok(
    typeof timestamp === "string" &&
    Number.isFinite(Date.parse(timestamp)) &&
    new Date(timestamp).toISOString() === timestamp,
    `Canonical UTC Sunrise is missing or invalid for ${date}.`
  );

  return timestamp;
}

function getDayTithiIntervals(
  dataset,
  sunriseUtc,
  nextSunriseUtc
) {
  assert.ok(
    Array.isArray(dataset?.tithiIntervals),
    "Annual dataset.tithiIntervals must be an array."
  );

  const sunriseTime = Date.parse(sunriseUtc);
  const nextSunriseTime = Date.parse(nextSunriseUtc);

  assert.ok(
    nextSunriseTime > sunriseTime,
    "Next Sunrise must be later than Sunrise."
  );

  const intervals = dataset.tithiIntervals
    .filter((interval) =>
      Date.parse(interval.startUtc) < nextSunriseTime &&
      Date.parse(interval.endUtc) > sunriseTime
    )
    .sort(
      (a, b) =>
        Date.parse(a.startUtc) - Date.parse(b.startUtc)
    );

  assert.ok(
    intervals.length > 0,
    "No Tithi intervals overlap the canonical Sunrise window."
  );

  for (let index = 0; index < intervals.length; index += 1) {
    const interval = intervals[index];

    assert.ok(
      interval.calculationEngine,
      `Tithi interval ${index} has no calculationEngine.`
    );

    if (index > 0) {
      assert.equal(
        intervals[index - 1].endUtc,
        interval.startUtc,
        `Tithi interval gap/overlap at index ${index}.`
      );
    }
  }

  assert.ok(
    Date.parse(intervals[0].startUtc) <= sunriseTime,
    "First Tithi interval does not cover Sunrise."
  );

  assert.ok(
    Date.parse(intervals.at(-1).endUtc) >= nextSunriseTime,
    "Last Tithi interval does not cover next Sunrise."
  );

  return intervals;
}

function getPresence(items) {
  const ids = new Set(
    (Array.isArray(items) ? items : []).map(getId)
  );

  return {
    holikaDahan: ids.has("holika-dahan"),
    holi: ids.has("holi"),
  };
}

// --------------------------------------------------
// DATE-WINDOW DIAGNOSTIC HELPERS
// --------------------------------------------------

function getEventUtc(events, eventName) {
  const event = events?.[eventName];

  if (!event || typeof event !== "object") {
    return event ?? null;
  }

  return {
    status: event.status ?? null,
    utc:
      event.utc ??
      event.timestampUtc ??
      event.time ??
      null,
    local:
      event.local ??
      event.localDateTime ??
      null,
    reason: event.reason ?? null,
  };
}

function getIntervalSummary(interval) {
  return {
    index: interval.index ?? null,
    number:
      interval.number ??
      interval.tithiNumber ??
      null,
    paksha: interval.paksha ?? null,
    name:
      interval.name ??
      interval.displayName ??
      null,
    startUtc:
      interval.startUtc ??
      interval.start ??
      null,
    endUtc:
      interval.endUtc ??
      interval.end ??
      null,
    calculationEngine:
      interval.calculationEngine ?? null,
  };
}

// --------------------------------------------------
// MAIN TRACE
// --------------------------------------------------

test(
  "TRACE: Holika Dahan canonical pipeline â€” Catalog to Event Service, Resolver and API",
  async () => {

    // ================================================
    // STEP 1 â€” CATALOG
    // ================================================

    heading("STEP 1 â€” CATALOG");

    const catalog = getVratFestivalsForLocation({
      location: LOCATION,
    });

    assert.ok(
      Array.isArray(catalog),
      "Festival catalog must return an array."
    );

    const catalogTargets = getTargets(catalog);

    const diagnosticCatalog =
      getVratFestivalsForLocation({
        location: LOCATION,
      });

    const holikaCatalogRecord = diagnosticCatalog.find(
      (event) => getEventId(event) === "holika-dahan"
    );

    const holiCatalogRecord = diagnosticCatalog.find(
      (event) => getEventId(event) === "holi"
    );

    for (const id of TARGET_IDS) {
      const event = catalog.find(
        (item) => getId(item) === id
      );

      print(`CATALOG RECORD: ${id}`, event
        ? {
            event,
            linkedRuleDefinition: getVratFestivalRule(event),
          }
        : null
      );
    }

    print("CATALOG SUMMARY", {
      totalRecords: catalog.length,
      targetRecords: catalogTargets.map(summarizeEvent),
      presence: getPresence(catalogTargets),
    });

    // ================================================
    // STEP 2 â€” CANONICAL EVENT SERVICE DATASET
    // ================================================

    heading("STEP 2 â€” REAL UNIFIED EVENT SERVICE");

    const service = getUnifiedPanchangEventService();

    assert.ok(
      service &&
      typeof service.getYearDataset === "function",
      "Unified Event Service is unavailable."
    );

    const dataset = await service.getYearDataset(
      TARGET_YEAR,
      {
        moduleName: "vratFestivals",
        location: LOCATION,
        timezone: LOCATION.timezone,
        monthSystem: "purnimanta",
      }
    );

    assert.ok(
      dataset,
      "Event Service returned no dataset."
    );

    assert.equal(
      dataset.datasetType,
      "MODULE_YEAR_EVENT_DATASET",
      "Unexpected Event Service datasetType."
    );

    assert.equal(dataset.moduleName, "vratFestivals");
    assert.equal(dataset.year, TARGET_YEAR);

    assert.ok(
      Array.isArray(dataset.days),
      "dataset.days is not an array."
    );

    assert.ok(
      Array.isArray(dataset.events),
      "dataset.events is not an array."
    );

    print("CANONICAL DATASET STRUCTURE", {
      datasetType: dataset.datasetType,
      moduleName: dataset.moduleName,
      year: dataset.year,
      topLevelKeys: Object.keys(dataset),
      totalDays: dataset.totalDays,
      actualDaysLength: dataset.days.length,
      totalEvents: dataset.totalEvents,
      actualEventsLength: dataset.events.length,
      timezone: dataset.timezone,
      monthSystem: dataset.monthSystem,
      astronomyGeneratedAt: dataset.astronomyGeneratedAt,
    });

    // ================================================
    // STEP 2A â€” FOUR-DAY ASTRONOMY WINDOW
    // ================================================

    heading("HOLIKA DAHAN FOUR-DAY ASTRONOMY WINDOW");

    for (const date of WINDOW_DATES) {
      const day = dataset.days.find(
        (item) => item.date === date
      );

      if (!day) {
        console.log("[WINDOW DAY MISSING]", date);
        continue;
      }

      const astronomy =
        day.astronomyPayload ??
        day.astronomy ??
        {};

      const events = astronomy.events ?? {};

      const sunriseUtc =
        events.sunrise?.utc ??
        astronomy.sunrise?.utc ??
        null;

      const sunsetUtc =
        events.sunset?.utc ??
        astronomy.sunset?.utc ??
        null;

      const dayIntervals = (
        dataset.tithiIntervals ?? []
      )
        .filter((interval) => {
          if (!sunriseUtc) return false;

          const start = Date.parse(
            interval.startUtc ??
            interval.start ??
            ""
          );

          const end = Date.parse(
            interval.endUtc ??
            interval.end ??
            ""
          );

          const sunrise = Date.parse(sunriseUtc);

          return (
            Number.isFinite(start) &&
            Number.isFinite(end) &&
            Number.isFinite(sunrise) &&
            start <= sunrise &&
            end > sunrise
          );
        })
        .map(getIntervalSummary);

      const dayEvents = (
        day.events ?? []
      ).filter((event) =>
        TARGET_ID_SET.has(getEventId(event))
      );

      console.log(`\n[DATE WINDOW] ${date}`);

      console.dir({
        calculation: {
          status:
            astronomy.calculation?.status ?? null,
          selectedEngine:
            astronomy.calculation?.selectedEngine ?? null,
        },

        sunrise: getEventUtc(events, "sunrise"),
        sunset: getEventUtc(events, "sunset"),

        tithiAtSunrise: dayIntervals,

        bhadra: {
          dailyStart:
            astronomy.specialRuleData?.bhadraStart ?? null,
          dailyEnd:
            astronomy.specialRuleData?.bhadraEnd ?? null,
          sunriseStart:
            astronomy.specialRuleData?.sunriseBhadraStart ?? null,
          sunriseEnd:
            astronomy.specialRuleData?.sunriseBhadraEnd ?? null,
        },

        specialRuleData:
          astronomy.specialRuleData ?? null,

        resolvedTargetEvents: dayEvents.map((event) => ({
          id: getEventId(event),
          date: event.date ?? null,
          calculationStatus:
            event.calculationStatus ?? null,
          calculationReason:
            event.calculationReason ?? null,
          normalRule: event.normalRule ?? null,
          specialRule: event.specialRule ?? null,
          specialRuleResult:
            event.specialRuleResult ?? null,
          specialRuleData:
            event.specialRuleData ?? null,
        })),
      }, { depth: 10 });
    }

console.log("\n========== HOLIKA DAHAN INTERVAL DIAGNOSTIC ==========");

for (const day of dataset.days) {
  if (!WINDOW_DATES.includes(day.date)) continue;

  const astronomy = day.astronomy ?? {};

  const readUtc = (value) =>
    value?.utc ??
    value?.startUtc ??
    value?.endUtc ??
    null;

  const nextDate = new Date(
    Date.parse(`${day.date}T00:00:00Z`) + 86400000
  ).toISOString().slice(0, 10);

  const nextDay = getCanonicalDay(dataset, nextDate);
  const sunriseUtc = getCanonicalSunrise(day, day.date);
  const nextSunriseUtc = getCanonicalSunrise(nextDay, nextDate);

  const intervals = getDayTithiIntervals(
    dataset,
    sunriseUtc,
    nextSunriseUtc
  );

  console.dir({
    date: day.date,

    sunset: readUtc(astronomy.sunset),

    tithiIntervals: intervals.map((interval) => ({
      index: interval.index,
      number: interval.number,
      paksha: interval.paksha,
      startUtc: interval.startUtc,
      endUtc: interval.endUtc,
    })),

    specialRuleData: {
      tithiStart: readUtc(astronomy.specialRuleData?.tithiStart),
      tithiEnd: readUtc(astronomy.specialRuleData?.tithiEnd),
      bhadraStart: readUtc(astronomy.specialRuleData?.bhadraStart),
      bhadraEnd: readUtc(astronomy.specialRuleData?.bhadraEnd),
    },
  }, { depth: null });
}

console.log("========== END INTERVAL DIAGNOSTIC ==========\n");


    // ================================================
    // STEP 2B â€” CANONICAL TARGET DAY
    // ================================================

    const targetDay = getCanonicalDay(
      dataset,
      TARGET_DATE
    );

    const targetDayEvents = Array.isArray(targetDay.events)
      ? targetDay.events
      : [];

    const targetDayEventsFound =
      getTargets(targetDayEvents);

    const annualTargetEvents = getTargets(dataset.events)
      .filter(
        (event) => event.date === TARGET_DATE
      );

    const targetAstronomy =
      targetDay.astronomyPayload ??
      targetDay.astronomy ??
      {};

    const targetAstronomyEvents =
      targetAstronomy.events ?? {};

    // ================================================
    // STEP 2C â€” TITHI AT SUNSET
    // ================================================

    const sunsetUtc =
      targetAstronomyEvents.sunset?.utc ??
      targetAstronomy.sunset?.utc ??
      null;

    assert.ok(
      typeof sunsetUtc === "string" &&
      Number.isFinite(Date.parse(sunsetUtc)),
      `Canonical UTC Sunset is missing or invalid for ${TARGET_DATE}.`
    );

    const tithiAtSunset = (
      dataset.tithiIntervals ?? []
    )
      .filter((interval) => {
        const start = Date.parse(
          interval.startUtc ??
          interval.start ??
          ""
        );

        const end = Date.parse(
          interval.endUtc ??
          interval.end ??
          ""
        );

        const sunset = Date.parse(sunsetUtc);

        return (
          Number.isFinite(start) &&
          Number.isFinite(end) &&
          Number.isFinite(sunset) &&
          start <= sunset &&
          sunset < end
        );
      })
      .map(getIntervalSummary);

    print("TARGET DATE SUNSET TITHI", {
      date: TARGET_DATE,
      sunsetUtc,
      tithiAtSunset,
    });

    print("HOLIKA DAHAN CATALOG RULE", {
      holikaDahan: holikaCatalogRecord ?? null,
      holi: holiCatalogRecord ?? null,
      tithiAtSunset,
    });

    print("CANONICAL DAY RECORD", {
      date: targetDay.date,
      keys: Object.keys(targetDay),
      timestampUtc: targetDay.timestampUtc,
      timezone: targetDay.timezone,
      monthSystem: targetDay.monthSystem,

      astronomyPayloadKeys: Object.keys(
        targetDay.astronomyPayload ?? {}
      ),

      calculation:
        targetAstronomy.calculation ?? null,

      sunriseEvent:
        targetAstronomyEvents.sunrise ?? null,

      sunsetEvent:
        targetAstronomyEvents.sunset ?? null,

      eventCount: targetDayEvents.length,
      eventIds: targetDayEvents.map(getId),

      targetEvents:
        targetDayEventsFound.map(summarizeEvent),
    });

    print("ANNUAL DATASET TARGET EVENTS", {
      targetDate: TARGET_DATE,
      events: annualTargetEvents.map(summarizeEvent),
      presence: getPresence(annualTargetEvents),
    });

    // Day-level and annual event-level collections
    // must agree.

    assert.deepEqual(
      targetDayEventsFound.map(getId).sort(),
      annualTargetEvents.map(getId).sort(),
      "Canonical day.events and annual dataset.events disagree for target date."
    );


    // ================================================
    // STEP 3 — RESOLVER REPLAY FOR HOLIKA DAHAN DATE
    // ================================================

    heading("STEP 3 — RESOLVER REPLAY WITH CANONICAL INPUTS");

    const REPLAY_DATE = "2027-03-21";

    const replayDay = getCanonicalDay(
      dataset,
      REPLAY_DATE
    );

    const nextDateObject = new Date(
      `${REPLAY_DATE}T00:00:00.000Z`
    );

    nextDateObject.setUTCDate(
      nextDateObject.getUTCDate() + 1
    );

    const nextDate = nextDateObject
      .toISOString()
      .slice(0, 10);

    const nextDay = getCanonicalDay(
      dataset,
      nextDate
    );

    const sunriseUtc = getCanonicalSunrise(
      replayDay,
      REPLAY_DATE
    );

    const nextSunriseUtc = getCanonicalSunrise(
      nextDay,
      nextDate
    );

    const tithiIntervals = getDayTithiIntervals(
      dataset,
      sunriseUtc,
      nextSunriseUtc
    );

    const astronomyInput =
      replayDay.astronomyPayload ??
      replayDay.astronomy;

    assert.ok(
      astronomyInput,
      "Canonical astronomy payload is missing."
    );

    const dayEngine =
      astronomyInput?.calculation?.selectedEngine;

    const nextDayEngine = (
      nextDay.astronomyPayload ??
      nextDay.astronomy
    )?.calculation?.selectedEngine;

    assert.ok(
      typeof dayEngine === "string" &&
      dayEngine.trim(),
      "Target day calculation engine is missing."
    );

    assert.equal(
      nextDayEngine,
      dayEngine,
      "Adjacent daily Panchang records use different engines."
    );

    for (const interval of tithiIntervals) {
      assert.equal(
        interval.calculationEngine,
        dayEngine,
        "Tithi interval engine differs from daily Panchang engine."
      );
    }

    const resolverInput = {
      date: REPLAY_DATE,
      astronomy: astronomyInput,

      paranaAstronomy:
        nextDay.astronomyPayload ??
        nextDay.astronomy,

      metadata: catalog,
      location: LOCATION,
      monthSystem: "purnimanta",
      timezone: LOCATION.timezone,

      sunriseUtc,
      nextSunriseUtc,
      tithiIntervals,
    };

    print("CANONICAL RESOLVER INPUT SUMMARY", {
      date: REPLAY_DATE,
      engine: dayEngine,
      sunriseUtc,
      nextSunriseUtc,
      sunsetUtc:
        astronomyInput?.events?.sunset?.utc ??
        null,
      tithiIntervalCount: tithiIntervals.length,
      tithiIntervals,
      specialRuleData: {
        bhadraStart:
          astronomyInput?.specialRuleData?.bhadraStart?.utc ??
          null,
        bhadraEnd:
          astronomyInput?.specialRuleData?.bhadraEnd?.utc ??
          null,
      },
      astronomyKeys: Object.keys(astronomyInput),
    });

    const resolverEvents =
      await resolveUnifiedObservances(resolverInput);

    assert.ok(
      Array.isArray(resolverEvents),
      "Resolver did not return an array."
    );

    const resolverTargets =
      getTargets(resolverEvents);

    print("RESOLVER RESULT", {
      totalEvents: resolverEvents.length,
      targetEvents:
        resolverTargets.map(summarizeEvent),
      presence: getPresence(resolverTargets),

      allTargetIds: resolverEvents
        .map(getId)
        .filter((id) => TARGET_ID_SET.has(id)),
    });


    // ================================================
    // STEP 4 â€” REAL API HANDLER
    // ================================================

    heading("STEP 4 â€” REAL API HANDLER");

    const req = {
      method: "GET",
      query: {
        calendar: "gregorian",
        year: String(TARGET_YEAR),
        month: "2",
        monthSystem: "purnimanta",
        location: JSON.stringify(LOCATION),
      },
      headers: {},
    };

    const res = createMockResponse();

    await handler(req, res);

    assert.ok(
      res.body,
      "API handler did not produce a response."
    );

    print("API RESPONSE SUMMARY", {
      statusCode: res.statusCode,
      success: res.body.success,
      error: res.body.error ?? null,
      topLevelKeys: Object.keys(res.body),
      range: res.body.range ?? null,
      selectedMonth: res.body.selectedMonth ?? null,
      warnings: res.body.warnings ?? null,
      totalDays: res.body.days?.length ?? null,
      totalItems: res.body.items?.length ?? null,
    });

    assert.equal(
      res.body.success,
      true,
      "Vrat Festivals API did not return success."
    );

    const apiItems = Array.isArray(res.body.items)
      ? res.body.items
      : [];

    const apiTargets = getTargets(apiItems)
      .filter(
        (event) => event.date === TARGET_DATE
      );

    print("API TARGET EVENTS", {
      events: apiTargets.map(summarizeEvent),
      presence: getPresence(apiTargets),
    });

    // ================================================
    // STEP 5 â€” FINAL PIPELINE COMPARISON
    // ================================================

    heading("STEP 5 â€” FINAL PIPELINE COMPARISON");

    const comparison = {
      catalog: getPresence(catalogTargets),

      canonicalDayEvents:
        getPresence(targetDayEventsFound),

      annualDatasetEvents:
        getPresence(annualTargetEvents),

      resolverReplay:
        getPresence(resolverTargets),

      apiItems:
        getPresence(apiTargets),
    };

    print("FINAL PIPELINE COMPARISON", comparison);

    print("TRACE COMPLETE", {
      targetDate: TARGET_DATE,
      nextDate,
      sunsetUtc,
      tithiAtSunset,
      selectedEngine: dayEngine,
      datasetType: dataset.datasetType,
      canonicalDayCount: dataset.days.length,
      recursiveSearchUsed: false,
      resolverReplayUsedCanonicalSunrise: true,
      resolverReplayUsedAnnualTithiIntervals: true,
    });

    // Diagnostic test:
    // It deliberately does not assert that Holika Dahan
    // must already exist at every pipeline stage.
    // The comparison identifies the first stage where
    // an event disappears.
  }
);
