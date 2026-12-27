import test from "node:test";
import assert from "node:assert/strict";

import {
  createUnifiedPanchangEventService,
} from "../../lib/astronomy/UnifiedPanchangEventService.js";

const TEST_ENGINE = "SwissEphemeris";

const TEST_TITHI_ANCHOR =
  Date.parse("2025-12-01T00:00:00.000Z");

const TEST_TITHI_DURATION_MS =
  24 * 60 * 60 * 1000;

function createAstronomyServiceMock() {
  return {
    calculateForModule() {
      assert.fail(
        "Event Service must use shared Panchang calculations."
      );
    },

    async calculateDailyPanchangOperation({
      input,
      execute,
    } = {}) {
      assert.ok(
        input && typeof input === "object",
        "Atomic operation must receive an input object."
      );

      assert.equal(
        typeof execute,
        "function",
        "Atomic operation must receive an execute callback."
      );

      const calculateDailyPanchang = async ({
        timestampUtc,
      } = {}) => {
        assert.equal(
          typeof timestampUtc,
          "string",
          "Tithi calculation must receive timestampUtc."
        );

        const timestamp = Date.parse(timestampUtc);

        assert.ok(
          Number.isFinite(timestamp),
          "Tithi calculation timestamp must be valid."
        );

        const intervalIndex = Math.floor(
          (timestamp - TEST_TITHI_ANCHOR) /
            TEST_TITHI_DURATION_MS
        );

        const nextBoundaryTime =
          TEST_TITHI_ANCHOR +
          (intervalIndex + 1) *
            TEST_TITHI_DURATION_MS;

        const nextBoundaryUtc = new Date(
          nextBoundaryTime
        ).toISOString();

        const tithiIndex =
          ((intervalIndex % 30) + 30) % 30;

        return {
          status: "success",

          selectedEngine: TEST_ENGINE,

          result: {
            status: "success",

            positions: {
              sun: {},
              moon: {},
            },

            panchangIndices: {
              tithi: tithiIndex,
            },

            events: {
              boundaries: [
                {
                  type: "tithi",
                  found: true,
                  status: "FOUND",
                  utc: nextBoundaryUtc,
                },
              ],
            },
          },
        };
      };

      const result = await execute({
        engine: TEST_ENGINE,
        calculateDailyPanchang,
      });

      return {
        status: "success",
        selectedEngine: TEST_ENGINE,
        result,
      };
    },
  };
}

test(
  "Calendar and Vrat-Festivals share Panchang calculations but retain separate datasets and caches",
  async () => {
    const calls = [];
    const sharedResults = new Map();
    const cacheStore = new Map();

    const astronomyService = createAstronomyServiceMock();

    const calculateSharedPanchang = async (
      date,
      location,
      options = {}
    ) => {
      const key = [
        date,
        location?.latitude,
        location?.longitude,
        options.timezone,
        options.monthSystem,
      ].join("|");

      if (sharedResults.has(key)) {
        return sharedResults.get(key);
      }

      calls.push({
        date,
        location,
        timezone: options.timezone,
        monthSystem: options.monthSystem,
      });

      const result = {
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
          index: 0,
          name: "Shukla Pratipada",
          paksha: "Shukla",
        },

        tithiIndex: 0,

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
      };

      sharedResults.set(key, result);

      return result;
    };

    const cache = {
      async get(key) {
        return cacheStore.get(key) ?? null;
      },

      async setEx(key, ttl, value) {
        cacheStore.set(key, value);
      },
    };

    const service = createUnifiedPanchangEventService({
      astronomyService,
      calculateSharedPanchang,
      cache,

      timezone: "UTC",
      concurrency: 16,

      getFestivalMetadata: async () => [],

      resolveObservances: async ({ astronomy }) => {
        assert.equal(
          astronomy.moduleName,
          "sharedPanchang",
          "Both modules must receive the shared Panchang result."
        );

        return [];
      },
    });

    const calendar = await service.getCalendarMonth({
      year: 2026,
      month: 1,
      selectedDate: "2026-01-15",
    });

    const vratFestivals = await service.getVratFestivalMonth({
      year: 2026,
      month: 1,
    });

    assert.equal(calendar.totalDays, 31);
    assert.equal(vratFestivals.totalEvents, 0);

    assert.equal(
  calls.length,
  367,
  "The shared Panchang calculation must run only once per date, including the following date required for Parana."
);
    assert.equal(
  sharedResults.size,
  367,
  "One shared Panchang result must exist for every 2026 date and the following date required for Parana."
);

assert.ok(
  calls.some((call) => call.date === "2027-01-01"),
  "The next year's January 1 must be calculated for December 31 Parana resolution."
);

    const calendarDataset = await service.getYearDataset(2026, {
      moduleName: "hinduCalendar",
    });

    const vratDataset = await service.getYearDataset(2026, {
      moduleName: "vratFestivals",
    });

    assert.equal(
      calendarDataset.moduleName,
      "hinduCalendar"
    );

    assert.equal(
      vratDataset.moduleName,
      "vratFestivals"
    );

    assert.notEqual(
      calendarDataset,
      vratDataset,
      "Calendar and Vrat-Festivals must retain separate final datasets."
    );

    assert.equal(
  calls.length,
  367,
  "Both datasets must reuse the same cached Panchang calculations, including the preceding and following dates."
);
    const datasetCacheKeys = [
  ...cacheStore.keys(),
].filter((key) =>
  key.includes(":hinduCalendar:2026:") ||
  key.includes(":vratFestivals:2026:")
);

assert.equal(
  datasetCacheKeys.length,
  2,
  "Separate Calendar and Vrat-Festivals year dataset cache entries must exist."
);

assert.ok(
  datasetCacheKeys.some((key) =>
    key.includes(":hinduCalendar:2026:")
  ),
  "Hindu Calendar must have its own year dataset cache entry."
);

assert.ok(
  datasetCacheKeys.some((key) =>
    key.includes(":vratFestivals:2026:")
  ),
  "Vrat-Festivals must have its own year dataset cache entry."
);
    const cacheKeys = [...cacheStore.keys()];

    assert.ok(
      cacheKeys.some((key) =>
        key.includes(":hinduCalendar:2026:")
      ),
      "Calendar dataset must have its own cache key."
    );

    assert.ok(
      cacheKeys.some((key) =>
        key.includes(":vratFestivals:2026:")
      ),
      "Vrat-Festivals dataset must have its own cache key."
    );
  }
);

test(
  "Vrat-Festivals Event Service preserves linked Parana rules and forwards module requirements",
  async () => {
    const targetDate = "2026-01-01";

    const paranaRule = {
      id: "ekadashi-parana",
      type: "parana",
      resolve: "next-dwadashi-after-sunrise",
      requires: ["tithiStart", "tithiEnd", "sunrise"],
    };

    let capturedOptions = null;

    const service = createUnifiedPanchangEventService({
      astronomyService: createAstronomyServiceMock(),

      timezone: "UTC",

      concurrency: 16,

      getFestivalMetadata: async () => [],

      calculateSharedPanchang: async (
        date,
        location,
        options = {}
      ) => {
        capturedOptions = options;

        return {
          date,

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

        };
      },

      resolveObservances: async ({ date }) => {
        if (date !== targetDate) {
          return [];
        }

        return [
          {
            eventId: "test-ekadashi",
            id: "test-ekadashi",
            date,

            title: "Test Ekadashi",

            normalRule: {
              id: "tithi-shukla-ekadashi",
            },

            specialRule: null,

            paranaRule,
            paranaRuleId: "ekadashi-parana",
          },
        ];
      },
    });

    const dataset = await service.getYearDataset(2026, {
      moduleName: "vratFestivals",
    });

    // Verify module-specific requirements forwarding.
    assert.ok(
      capturedOptions,
      "Shared Panchang calculation must receive options."
    );

   assert.equal(
  capturedOptions.moduleName,
  "hinduCalendar",
  "Shared Panchang calculation must use the canonical module while forwarding merged requirements."
);

    assert.deepEqual(
      capturedOptions.requestedBodies,
      ["moon" , "sun"]
    );

    for (const field of [
      "sunPosition",
      "moonPosition",
      "tithi",
      "karana",
      "nakshatra",
      "yoga",
      "sunrise",
      "sunset",
      "moonrise",
      "moonset",
      "tithiBoundaries",
      "nakshatraBoundaries",
      "yogaBoundaries",
      "localDayBoundaries",
      "ayanamsa",
    ]) {
      assert.equal(
        capturedOptions.requestedData?.[field],
        true,
        `Missing Vrat-Festivals astronomy requirement: ${field}`
      );
    }

    for (const field of [
      "vratRules",
      "festivalRules",
      "udayaTithi",
      "madhyahnaPeriod",
      "pradoshaPeriod",
      "nishitaPeriod",
      "adhikaMasaRules",
      "regionalObservance",
    ]) {
      assert.equal(
        capturedOptions.requestedRules?.[field],
        true,
        `Missing Vrat-Festivals rule requirement: ${field}`
      );
    }

    // Verify Parana rule preservation.
    const event = dataset.events.find(
      (item) => item.eventId === "test-ekadashi"
    );

    assert.ok(
      event,
      "Ekadashi event must exist in the final Event Service dataset."
    );

    assert.equal(
      event.paranaRuleId,
      "ekadashi-parana",
      "Event Service must preserve the linked Parana rule ID."
    );

    assert.deepEqual(
      event.paranaRule,
      paranaRule,
      "Event Service must preserve the complete Parana rule."
    );

    assert.equal(
      event.paranaRule.type,
      "parana"
    );

    assert.deepEqual(
      event.paranaRule.requires,
      ["tithiStart", "tithiEnd", "sunrise"]
    );
  }
);
