
import test from "node:test";
import assert from "node:assert/strict";

import {
  createUnifiedPanchangEventService,
} from "../../lib/astronomy/UnifiedPanchangEventService.js";

const TARGET_DATE = "2026-01-01";
const NEXT_DATE = "2026-01-02";

const trace = [];

function readTithiStart(payload) {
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

function record(stage, date, payload) {
  const item = {
    stage,
    date,
    ...readTithiStart(payload),
  };

  trace.push(item);

  console.log(
    "[PARANA-TITHI-START-TRACE]",
    JSON.stringify(item)
  );

  return item;
}

function createAstronomyServiceMock() {
  return {
    calculateForModule() {
      assert.fail(
        "Unexpected independent module calculation."
      );
    },

    async calculateDailyPanchangOperation({
      execute,
    } = {}) {
      return execute({
        engine: "SwissEphemeris",

        calculateDailyPanchang: async () => ({
          status: "success",
          selectedEngine: "SwissEphemeris",
          result: {
            status: "success",
            positions: {
              sun: {},
              moon: {},
            },
            panchangIndices: {
              tithi: 11,
            },
            events: {
              boundaries: [],
            },
          },
        }),
      });
    },
  };
}

test(
  "DIAGNOSTIC: trace tithiStart from shared calculation to observance resolver",
  async () => {
    trace.length = 0;

    const cacheStore = new Map();

    const cache = {
      async get(key) {
        return cacheStore.get(key) ?? null;
      },

      async setEx(key, ttl, value) {
        cacheStore.set(key, value);
      },
    };

    const calculatedDates = new Map();

    const calculateSharedPanchang = async (
      date,
      location,
      options = {}
    ) => {
      const payload = {
        date,
        moduleName: "sharedPanchang",

        calculation: {
          selectedEngine: "SwissEphemeris",
        },

        events: {
          sunrise: {
            status: "FOUND",
            utc: `${date}T06:00:00.000Z`,
          },
        },

        tithi: {
          index: 11,
          name: "Shukla Ekadashi",
          paksha: "Shukla",
        },

        tithiIndex: 11,

        yoga: {
          index: 0,
          name: "Vishkambha",
        },

        karana: {
          index: 0,
          name: "Bava",
        },

        nakshatra: {
          index: 0,
          name: "Ashwini",
          pada: 1,
        },

        vara: {
          name: "Thursday",
        },

        month: {
          name: "Pausha",
          month: "Pausha",
        },

        amanta: {
          name: "Pausha",
        },

        purnimanta: {
          name: "Pausha",
        },

        specialRuleData: {
          tithiStart: {
            status: "FOUND",
            utc: `${date}T00:00:00.000Z`,
          },
          tithiEnd: {
            status: "FOUND",
            utc: `${date}T23:59:00.000Z`,
          },
        },
      };

      calculatedDates.set(date, payload);

      if (
        date === TARGET_DATE ||
        date === NEXT_DATE
      ) {
        record(
          "1.calculateSharedPanchang.return",
          date,
          payload
        );
      }

      return payload;
    };

    const resolveObservances = async ({
      date,
      astronomy,
      paranaAstronomy,
      tithiIntervals,
    }) => {
      if (
        date === TARGET_DATE ||
        date === NEXT_DATE
      ) {
        record(
          "2.resolveObservances.astronomy",
          date,
          astronomy
        );

        record(
          "3.resolveObservances.paranaAstronomy",
          date,
          paranaAstronomy
        );

        const intervalTrace = {
          stage: "4.resolveObservances.tithiIntervals",
          date,
          count: Array.isArray(tithiIntervals)
            ? tithiIntervals.length
            : null,
          intervals: Array.isArray(tithiIntervals)
            ? tithiIntervals.map((interval) => ({
                tithiIndex:
                  interval.tithiIndex ??
                  interval.index ??
                  null,
                startUtc:
                  interval.startUtc ?? null,
                endUtc:
                  interval.endUtc ?? null,
              }))
            : null,
        };

        trace.push(intervalTrace);

        console.log(
          "[PARANA-TITHI-START-TRACE]",
          JSON.stringify(intervalTrace)
        );
      }

      return [];
    };

    const service = createUnifiedPanchangEventService({
      astronomyService: createAstronomyServiceMock(),

      calculateSharedPanchang,
      resolveObservances,

      cache,

      timezone: "UTC",
      concurrency: 16,

      getFestivalMetadata: async () => [],
    });

    await service.getYearDataset(2026, {
      moduleName: "vratFestivals",
    });

    console.log(
      "\n========== COMPLETE TRACE =========="
    );

    for (const item of trace) {
      console.log(JSON.stringify(item, null, 2));
    }

    console.log(
      "========== END TRACE ==========\n"
    );

    const calculationEntry = trace.find(
      (item) =>
        item.stage ===
          "1.calculateSharedPanchang.return" &&
        item.date === NEXT_DATE
    );

    const resolverEntry = trace.find(
      (item) =>
        item.stage ===
          "3.resolveObservances.paranaAstronomy" &&
        item.date === TARGET_DATE
    );

    assert.ok(
      calculationEntry,
      `No calculation trace for ${NEXT_DATE}.`
    );

    assert.ok(
      resolverEntry,
      `No Parana resolver-entry trace for ${TARGET_DATE}.`
    );

    assert.equal(
      calculationEntry.status,
      "FOUND",
      "Diagnostic setup did not produce tithiStart."
    );

    assert.equal(
      resolverEntry.status,
      "FOUND",
      "tithiStart did not reach the Parana astronomy input."
    );
  }
);
