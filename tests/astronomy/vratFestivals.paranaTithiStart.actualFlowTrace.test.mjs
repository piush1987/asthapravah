
import test from "node:test";
import assert from "node:assert/strict";

import {
  createCommonAstronomy,
} from "../../lib/astronomy/createCommonAstronomy.js";

import {
  resolveUnifiedObservances,
} from "../../lib/astronomy/UnifiedPanchangObservanceResolver.js";

const YEAR = 2026;
const MONTH = 12;

const TARGET_DATES = new Set([
  "2026-12-03",
  "2026-12-04",
  "2026-12-05",
]);

const LOCATION = {
  name: "Ambedkar Nagar",
  stateCode: "UP",
  latitude: 26.4295,
  longitude: 82.5403,
  elevation: 100,
  timezone: "Asia/Kolkata",
};

const trace = [];

function getTithiStart(payload) {
  const value =
    payload?.specialRuleData?.tithiStart ?? null;

  return {
    payloadExists: Boolean(payload),
    specialRuleDataExists: Boolean(
      payload?.specialRuleData
    ),
    status: value?.status ?? null,
    utc: value?.utc ?? null,
  };
}

function getTithiEnd(payload) {
  const value =
    payload?.specialRuleData?.tithiEnd ?? null;

  return {
    status: value?.status ?? null,
    utc: value?.utc ?? null,
  };
}

function record(stage, date, payload, extra = {}) {
  const entry = {
    index: trace.length + 1,
    stage,
    date,
    tithiStart: getTithiStart(payload),
    tithiEnd: getTithiEnd(payload),
    ...extra,
  };

  trace.push(entry);

  console.log(
    "\n[ACTUAL-PARANA-TRACE]",
    JSON.stringify(entry, null, 2)
  );

  return entry;
}

function summarizeInterval(interval) {
  return {
    tithiIndex:
      interval?.tithiIndex ??
      interval?.index ??
      interval?.tithi?.index ??
      null,

    startUtc:
      interval?.startUtc ??
      interval?.start?.utc ??
      interval?.start ??
      null,

    endUtc:
      interval?.endUtc ??
      interval?.end?.utc ??
      interval?.end ??
      null,
  };
}

function summarizeEvent(event) {
  return {
    id: event?.id ?? null,
    eventId: event?.eventId ?? null,
    title: event?.title ?? null,

    paranaRuleId:
      event?.paranaRuleId ?? null,

    paranaRule:
      event?.paranaRule ?? null,

    paranaResult:
      event?.paranaResult ?? null,

    calculationReason:
      event?.calculationReason ?? null,
  };
}

async function tracedResolveObservances(args) {
  const {
    date,
    astronomy,
    paranaAstronomy,
    tithiIntervals,
  } = args;

  if (TARGET_DATES.has(date)) {
    record(
      "RESOLVER_INPUT_CURRENT_ASTRONOMY",
      date,
      astronomy
    );

    record(
      "RESOLVER_INPUT_PARANA_ASTRONOMY",
      date,
      paranaAstronomy
    );

    const intervals = Array.isArray(tithiIntervals)
      ? tithiIntervals
      : [];

    const intervalEntry = {
      index: trace.length + 1,
      stage: "RESOLVER_INPUT_TITHI_INTERVALS",
      date,
      count: intervals.length,
      intervals: intervals.map(summarizeInterval),
    };

    trace.push(intervalEntry);

    console.log(
      "\n[ACTUAL-PARANA-TRACE]",
      JSON.stringify(intervalEntry, null, 2)
    );
  }

  // वास्तविक production resolver.
  const result = await resolveUnifiedObservances(args);

  if (TARGET_DATES.has(date)) {
    const events = Array.isArray(result)
      ? result
      : [];

    const eventEntry = {
      index: trace.length + 1,
      stage: "RESOLVER_OUTPUT",
      date,
      eventCount: events.length,
      events: events.map(summarizeEvent),
    };

    trace.push(eventEntry);

    console.log(
      "\n[ACTUAL-PARANA-TRACE]",
      JSON.stringify(eventEntry, null, 2)
    );
  }

  return result;
}

test(
  "ACTUAL FLOW TRACE: Swiss/Ephemera/Astronomy calculation to Parana resolver",
  async () => {
    trace.length = 0;

    console.log("\n========== ACTUAL PRODUCTION FLOW ==========");
    console.log("Year:", YEAR);
    console.log("Month:", MONTH);
    console.log("Location:", LOCATION);

    const attemptLog = [];

    const common = createCommonAstronomy({
      onAttempt(attempt) {
        const entry = {
          ...attempt,
        };

        attemptLog.push(entry);

        console.log(
          "\n[ACTUAL-ENGINE-ATTEMPT]",
          JSON.stringify(entry, null, 2)
        );
      },

      eventServiceOptions: {
        timezone: LOCATION.timezone,
        location: LOCATION,
        monthSystem: "purnimanta",
        concurrency: 4,

        // Wrapper केवल वास्तविक resolver को trace करता है.
        resolveObservances: tracedResolveObservances,
      },
    });

    // --------------------------------------------------
    // STEP 1: Actual shared Panchang calculations
    // --------------------------------------------------

    const actualResults = new Map();

    for (const date of TARGET_DATES) {
      console.log(
        `\n========== ACTUAL CALCULATION: ${date} ==========`
      );

      const result =
        await common.calculateSharedPanchang(
          date,
          LOCATION,
          {
            moduleName: "vratFestivals",
            timezone: LOCATION.timezone,
            monthSystem: "purnimanta",
          }
        );

      actualResults.set(date, result);

      record(
        "ACTUAL_CALCULATE_SHARED_PANCHANG_RETURN",
        date,
        result,
        {
          selectedEngine:
            result?.calculation?.selectedEngine ?? null,

          moduleName:
            result?.moduleName ?? null,

          tithiIndex:
            result?.tithiIndex ??
            result?.tithi?.index ??
            null,
        }
      );
    }

    // --------------------------------------------------
    // STEP 2: Actual Event Service
    // --------------------------------------------------

    const eventService = common.eventService;

    assert.ok(
      eventService,
      "Common Astronomy did not initialize Event Service."
    );

    console.log(
      "\n========== BUILD ACTUAL VRAT/FESTIVAL MONTH =========="
    );

    const monthResult =
      await eventService.getVratFestivalMonth({
        year: YEAR,
        month: MONTH,
      });

    console.log(
      "\n[ACTUAL-MONTH-RESULT]",
      JSON.stringify(
        {
          year: monthResult?.year,
          month: monthResult?.month,
          totalEvents: monthResult?.totalEvents,
        },
        null,
        2
      )
    );

    // --------------------------------------------------
    // STEP 3: Final trace summary
    // --------------------------------------------------

    console.log("\n========== TRACE SUMMARY ==========");

    for (const date of TARGET_DATES) {
      const dateEntries = trace.filter(
        (entry) => entry.date === date
      );

      console.log(`\nDATE: ${date}`);

      for (const entry of dateEntries) {
        console.log({
          stage: entry.stage,
          tithiStart: entry.tithiStart ?? null,
          tithiEnd: entry.tithiEnd ?? null,
          intervalCount: entry.count ?? null,
        });
      }
    }

    console.log("\n========== ENGINE ATTEMPTS ==========");

    console.log(
      JSON.stringify(attemptLog, null, 2)
    );

    console.log("\n========== LAST SUCCESSFUL CHECKPOINT ==========");

    for (const date of TARGET_DATES) {
      const entries = trace.filter(
        (entry) => entry.date === date
      );

      const lastEntry = entries.at(-1);

      console.log({
        date,
        lastReachedStage:
          lastEntry?.stage ?? "NO_CHECKPOINT_REACHED",

        tithiStart:
          lastEntry?.tithiStart ?? null,
      });
    }

    console.log("\n========== END ACTUAL FLOW TRACE ==========");

    assert.ok(
      monthResult,
      "Actual Vrat/Festivals month result was not returned."
    );
  }
);
