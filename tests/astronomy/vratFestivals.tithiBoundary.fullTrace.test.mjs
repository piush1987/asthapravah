
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

import {
  getUnifiedPanchangEventService,
} from "../../lib/astronomy/createCommonAstronomy.js";

import {
  getUnifiedFestivalMetadata,
  resolveUnifiedObservances,
} from "../../lib/astronomy/UnifiedPanchangObservanceResolver.js";

import vratFestivalsApi from "../../pages/api/vrat-festivals.js";

const DATE = "2026-12-04";
const NEXT_DATE = "2026-12-05";
const YEAR = 2026;

const LOCATION = {
  name: "Ambedkar Nagar, Uttar Pradesh, India",
  city: "Ambedkar Nagar",
  stateCode: "UP",
  latitude: 26.4295,
  longitude: 82.5403,
  elevation: 100,
  elevationKnown: true,
  timezone: "Asia/Kolkata",
};

const TIMEZONE = "Asia/Kolkata";
const MONTH_SYSTEM = "purnimanta";

const PARANA_REASON =
  "PARANA_REQUIRES_SEPARATE_PARANA_DATE_VALIDATION";

function unwrap(value) {
  let result = value;

  for (let depth = 0; depth < 2; depth += 1) {
    if (
      result?.result &&
      typeof result.result === "object" &&
      !Array.isArray(result.result)
    ) {
      result = result.result;
    } else {
      break;
    }
  }

  return result;
}

function getSunrise(payload, date) {
  const astronomy = unwrap(payload);

  const sunrise = astronomy?.events?.sunrise;
  const sunriseStatus =
    astronomy?.events?.eventStatus?.sunrise;

  const status =
    typeof sunriseStatus === "string"
      ? sunriseStatus
      : sunriseStatus?.status ?? sunrise?.status;

  const utc =
    typeof sunrise === "string"
      ? sunrise
      : sunrise?.utc ??
        sunrise?.timestampUtc ??
        sunrise?.time ??
        sunrise?.date;

  assert.equal(
    status,
    "FOUND",
    `${date}: sunrise status is not FOUND`
  );

  assert.ok(
    typeof utc === "string" && Number.isFinite(Date.parse(utc)),
    `${date}: valid sunrise UTC is missing`
  );

  return utc;
}

function getBoundaryUtc(value) {
  if (!value) return null;

  if (
    typeof value === "string" ||
    value instanceof Date
  ) {
    const date = new Date(value);

    return Number.isFinite(date.getTime())
      ? date.toISOString()
      : null;
  }

  if (typeof value === "object") {
    return getBoundaryUtc(
      value.utc ??
      value.timestampUtc ??
      value.startUtc ??
      value.dateTime ??
      value.value
    );
  }

  return null;
}

function getTithiStart(record) {
  return getBoundaryUtc(
    record?.tithiStart ??
    record?.tithi?.startUtc ??
    record?.specialRuleData?.tithiStart
  );
}

function getTithiEnd(record) {
  return getBoundaryUtc(
    record?.tithiEnd ??
    record?.tithi?.endUtc ??
    record?.specialRuleData?.tithiEnd
  );
}

function createResponse() {
  return {
    statusCode: 200,
    headers: {},
    body: null,

    status(code) {
      this.statusCode = code;
      return this;
    },

    setHeader(name, value) {
      this.headers[name] = value;
      return this;
    },

    json(body) {
      this.body = body;
      return this;
    },

    end(body) {
      this.body = body;
      return this;
    },
  };
}

function traceBoundary(label, record) {
  const start = getTithiStart(record);
  const end = getTithiEnd(record);

  console.log(`\n${label}`);
  console.log("tithiStart:", start ?? "MISSING");
  console.log("tithiEnd:", end ?? "MISSING");

  console.log(
    "specialRuleData.tithiStart:",
    record?.specialRuleData?.tithiStart ?? null
  );

  console.log(
    "specialRuleData.tithiEnd:",
    record?.specialRuleData?.tithiEnd ?? null
  );

  console.log(
    "tithi.startUtc:",
    record?.tithi?.startUtc ?? null
  );

  console.log(
    "tithi.endUtc:",
    record?.tithi?.endUtc ?? null
  );

  return { start, end };
}

test(
  "FULL TRACE: 04-12-2026 Tithi boundaries from real astronomy to API and UI",
  { timeout: 300000 },
  async () => {
    // --------------------------------------------------
    // 1. REAL API EXECUTION
    // --------------------------------------------------

    console.log("\n========== STAGE 1: REAL API ==========");

    const apiReq = {
      method: "GET",
      query: {
        calendar: "gregorian",
        year: String(YEAR),
        month: "11",
        monthSystem: MONTH_SYSTEM,
        location: JSON.stringify(LOCATION),
      },
      headers: {},
    };

    const apiRes = createResponse();

    await vratFestivalsApi(apiReq, apiRes);

    assert.equal(
      apiRes.statusCode,
      200,
      `API failed: ${JSON.stringify(apiRes.body)}`
    );

    assert.equal(apiRes.body?.success, true);
    assert.ok(Array.isArray(apiRes.body?.items));

    console.log("API status:", apiRes.statusCode);
    console.log("API range:", apiRes.body.range);
    console.log("API item count:", apiRes.body.items.length);

    // --------------------------------------------------
    // 2. REAL UNIFIED EVENT DATASET
    // --------------------------------------------------

    console.log("\n========== STAGE 2: EVENT SERVICE DATASET ==========");

    const service = getUnifiedPanchangEventService();

    assert.equal(
      typeof service?.getYearDataset,
      "function",
      "Unified Event Service does not expose getYearDataset()"
    );

    const dataset = await service.getYearDataset(YEAR, {
      moduleName: "vratFestivals",
      location: LOCATION,
      timezone: TIMEZONE,
      monthSystem: MONTH_SYSTEM,
    });

    assert.ok(Array.isArray(dataset.days));
    assert.ok(Array.isArray(dataset.tithiIntervals));

    const day = dataset.days.find(
      (item) => item.date === DATE
    );

    const nextDay = dataset.days.find(
      (item) => item.date === NEXT_DATE
    );

    assert.ok(day, `Service dataset missing ${DATE}`);
    assert.ok(nextDay, `Service dataset missing ${NEXT_DATE}`);

    const astronomy = unwrap(day.astronomyPayload);
    const nextAstronomy = unwrap(nextDay.astronomyPayload);

    const selectedEngine =
      astronomy?.calculation?.selectedEngine;

    console.log("Dataset type:", dataset.datasetType);
    console.log("Dataset module:", dataset.moduleName);
    console.log("Selected engine:", selectedEngine);

    assert.ok(
      typeof selectedEngine === "string" &&
      selectedEngine.length > 0,
      "Selected astronomy engine is missing"
    );

    assert.equal(
      nextAstronomy?.calculation?.selectedEngine,
      selectedEngine,
      "Next-day Panchang uses a different engine"
    );

    traceBoundary(
      "DAILY PANCHANG — 04-12-2026",
      astronomy
    );

    traceBoundary(
      "NEXT-DAY PANCHANG — 05-12-2026",
      nextAstronomy
    );

    // --------------------------------------------------
    // 3. RAW SWISS TITHI INTERVALS
    // --------------------------------------------------

    console.log("\n========== STAGE 3: RAW TITHI INTERVALS ==========");

    const sunriseUtc = getSunrise(
      day.astronomyPayload,
      DATE
    );

    const nextSunriseUtc = getSunrise(
      nextDay.astronomyPayload,
      NEXT_DATE
    );

    const sunriseTime = Date.parse(sunriseUtc);
    const nextSunriseTime = Date.parse(nextSunriseUtc);

    const dayTithiIntervals = dataset.tithiIntervals
      .filter((interval) =>
        Date.parse(interval.startUtc) < nextSunriseTime &&
        Date.parse(interval.endUtc) > sunriseTime
      )
      .sort(
        (a, b) =>
          Date.parse(a.startUtc) -
          Date.parse(b.startUtc)
      );

    assert.ok(
      dayTithiIntervals.length > 0,
      "No real Tithi intervals cover 04-12-2026"
    );

    for (const interval of dayTithiIntervals) {
      console.log({
        index: interval.index,
        number: interval.number,
        paksha: interval.paksha,
        startUtc: interval.startUtc,
        endUtc: interval.endUtc,
        calculationEngine: interval.calculationEngine,
        sourceYear: interval.sourceYear,
        sourceMonth: interval.sourceMonth,
      });

      assert.equal(
        interval.calculationEngine,
        selectedEngine,
        "Tithi interval engine differs from daily Panchang engine"
      );
    }

    // --------------------------------------------------
    // 4. FIND THE EXACT PARANA EVENT
    // --------------------------------------------------

    console.log("\n========== STAGE 4: TARGET OBSERVANCE ==========");

    const serviceEvents = Array.isArray(day.events)
      ? day.events
      : [];

    console.log(
      "Events on target date:",
      serviceEvents.map((event) => ({
        id: event.id,
        eventId: event.eventId,
        title: event.title,
        tithiIndex: event.tithiIndex,
        calculationReason: event.calculationReason,
        paranaRuleId: event.paranaRuleId,
      }))
    );

    const serviceEvent = serviceEvents.find(
      (event) =>
        event.calculationReason === PARANA_REASON ||
        event.paranaRuleId === "ekadashi-parana" ||
        event.paranaRule?.id === "ekadashi-parana"
    );

    assert.ok(
      serviceEvent,
      `Parana target event not found on ${DATE}`
    );

    const eventId =
      serviceEvent.eventId ?? serviceEvent.id;

    console.log("Target event ID:", eventId);
    console.log("Target title:", serviceEvent.title);
    console.log("Target tithi index:", serviceEvent.tithiIndex);
    console.log("Target calculation reason:", serviceEvent.calculationReason);

    const serviceBoundary = traceBoundary(
      "SERVICE-PRODUCED EVENT",
      serviceEvent
    );

    console.log(
      "Service event Parana result:",
      serviceEvent.paranaResult ?? null
    );

    // --------------------------------------------------
    // 5. IDENTIFY EXACT INTERVAL FOR EVENT TITHI
    // --------------------------------------------------

    console.log("\n========== STAGE 5: EVENT TITHI MATCH ==========");

    const expectedIntervalIndex =
      Number(serviceEvent.tithiIndex) - 1;

    const eventTithiInterval = dayTithiIntervals.find(
      (interval) =>
        Number(interval.index) === expectedIntervalIndex
    );

    console.log("Expected interval index:", expectedIntervalIndex);

    console.log(
      "Matched event interval:",
      eventTithiInterval
        ? {
            index: eventTithiInterval.index,
            startUtc: eventTithiInterval.startUtc,
            endUtc: eventTithiInterval.endUtc,
            calculationEngine: eventTithiInterval.calculationEngine,
          }
        : null
    );

    assert.ok(
      eventTithiInterval,
      "The target event's actual Tithi interval was not found"
    );

    // --------------------------------------------------
    // 6. DIRECT REAL RESOLVER TRACE
    //    No fake astronomy or festival records.
    // --------------------------------------------------

    console.log("\n========== STAGE 6: REAL RESOLVER ==========");

    const metadata = getUnifiedFestivalMetadata(LOCATION);

    assert.ok(Array.isArray(metadata));

    const resolverInput = {
      date: DATE,
      timezone: TIMEZONE,
      location: LOCATION,
      monthSystem: MONTH_SYSTEM,

      astronomy: day.astronomyPayload,
      paranaAstronomy: nextDay.astronomyPayload,

      sunriseUtc,
      nextSunriseUtc,

      tithiIntervals: dayTithiIntervals,

      metadata,
    };

    console.log("Resolver input date:", resolverInput.date);
    console.log("Resolver input engine:", selectedEngine);
    console.log("Resolver input interval count:", dayTithiIntervals.length);

    console.log(
      "Resolver input event-tithi interval:",
      eventTithiInterval
    );

    console.log(
      "Resolver input next-day specialRuleData:",
      nextAstronomy?.specialRuleData ?? null
    );

    const resolverEvents = resolveUnifiedObservances(
      resolverInput
    );

    assert.ok(
      Array.isArray(resolverEvents),
      "Resolver did not return an event array"
    );

    const resolverEvent = resolverEvents.find(
      (event) =>
        (event.eventId ?? event.id) === eventId
    );

    assert.ok(
      resolverEvent,
      `Direct resolver did not return target event ${eventId}`
    );

    const resolverBoundary = traceBoundary(
      "DIRECT RESOLVER OUTPUT",
      resolverEvent
    );

    console.log(
      "Resolver Parana result:",
      resolverEvent.paranaResult ?? null
    );

    console.log(
      "Resolver calculation reason:",
      resolverEvent.calculationReason
    );

    // --------------------------------------------------
    // 7. ACTUAL API JSON ITEM
    // --------------------------------------------------

    console.log("\n========== STAGE 7: API BUILD OBSERVANCE ==========");

    const apiItem = apiRes.body.items.find(
      (item) =>
        item.date === DATE &&
        (
          item.ruleId === eventId ||
          item.id === `${eventId}-${DATE}`
        )
    );

    assert.ok(
      apiItem,
      `API JSON does not contain target event ${eventId} on ${DATE}`
    );

    const apiBoundary = traceBoundary(
      "API JSON ITEM",
      apiItem
    );

    console.log("API item ID:", apiItem.id);
    console.log("API rule ID:", apiItem.ruleId);
    console.log("API title:", apiItem.title);
    console.log("API boundary status:", apiItem.tithiBoundaryStatus);
    console.log("API Parana result:", apiItem.paranaResult ?? null);

    // --------------------------------------------------
    // 8. ACTUAL UI CARD SOURCE
    // --------------------------------------------------

    console.log("\n========== STAGE 8: UI CARD ==========");

    const uiSource = await readFile(
      new URL(
        "../../pages/sadhana/vrat-tyohar.js",
        import.meta.url
      ),
      "utf8"
    );

    const uiLines = uiSource
      .split(/\r?\n/)
      .map((line, index) => ({
        line: index + 1,
        text: line.trim(),
      }))
      .filter(({ text }) =>
        /tithiStart|tithiEnd|tithiBoundaryStatus|उपलब्ध नहीं/.test(text)
      );

    for (const item of uiLines) {
      console.log(`${item.line}: ${item.text}`);
    }

    assert.match(
      uiSource,
      /tithiStart/,
      "UI source does not reference tithiStart"
    );

    assert.match(
      uiSource,
      /tithiEnd/,
      "UI source does not reference tithiEnd"
    );

    // --------------------------------------------------
    // 9. FIRST MISSING POINT
    // --------------------------------------------------

    console.log("\n========== STAGE 9: FIRST MISSING POINT ==========");

    const intervalStart = eventTithiInterval.startUtc;
    const intervalEnd = eventTithiInterval.endUtc;

    console.log("REAL INTERVAL START:", intervalStart);
    console.log("REAL INTERVAL END:", intervalEnd);

    console.log("SERVICE EVENT START:", serviceBoundary.start);
    console.log("RESOLVER EVENT START:", resolverBoundary.start);
    console.log("API ITEM START:", apiBoundary.start);

    console.log("SERVICE EVENT END:", serviceBoundary.end);
    console.log("RESOLVER EVENT END:", resolverBoundary.end);
    console.log("API ITEM END:", apiBoundary.end);

    let firstMissingPoint = "NONE — START REACHED API";

    if (!intervalStart) {
      firstMissingPoint =
        "ASTRONOMY TITHI INTERVAL DATA";
    } else if (!resolverBoundary.start) {
      firstMissingPoint =
        "UNIFIED PANCHANG OBSERVANCE RESOLVER OUTPUT";
    } else if (!serviceBoundary.start) {
      firstMissingPoint =
        "UNIFIED PANCHANG EVENT SERVICE NORMALIZATION";
    } else if (!apiBoundary.start) {
      firstMissingPoint =
        "API buildObservance() MAPPING";
    } else if (!uiSource.includes("tithiStart")) {
      firstMissingPoint =
        "UI ObservanceCard FIELD BINDING";
    }

    console.log("\nFIRST MISSING POINT:", firstMissingPoint);

    console.log("\n========== FINAL TRACE ==========");
    console.log({
      date: DATE,
      eventId,
      selectedEngine,

      rawInterval: {
        startUtc: intervalStart,
        endUtc: intervalEnd,
      },

      serviceEvent: {
        tithiStart: serviceBoundary.start,
        tithiEnd: serviceBoundary.end,
      },

      resolverEvent: {
        tithiStart: resolverBoundary.start,
        tithiEnd: resolverBoundary.end,
      },

      apiItem: {
        tithiStart: apiBoundary.start,
        tithiEnd: apiBoundary.end,
        tithiBoundaryStatus: apiItem.tithiBoundaryStatus,
      },

      firstMissingPoint,
    });

    console.log(
      "\nTRACE COMPLETE: All stages above used actual application data."
    );

    console.log(
      "NOTE: UI source binding was inspected; browser pixels were not rendered."
    );
  }
);
