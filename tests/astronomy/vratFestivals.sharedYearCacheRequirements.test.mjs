
import test from "node:test";
import assert from "node:assert/strict";
import { inspect } from "node:util";

import {
  createUnifiedPanchangEventService,
} from "../../lib/astronomy/UnifiedPanchangEventService.js";

import {
  getAstronomyModuleRequirements,
} from "../../lib/astronomy/astronomyModuleRequirements.js";

const YEAR = 2027;
const TIMEZONE = "Asia/Kolkata";
const MONTH_SYSTEM = "purnimanta";

const LOCATION = {
  id: "ambedkar-nagar-default",
  name: "Ambedkar Nagar",
  displayName: "Ambedkar Nagar, Uttar Pradesh, India",
  stateCode: "UP",
  stateName: "Uttar Pradesh",
  latitude: 26.4295,
  longitude: 82.5403,
  elevation: 100,
  timezone: TIMEZONE,
  source: "AsthaPravah Default",
};

function print(label, value) {
  console.log(`\n========== ${label} ==========`);
  console.log(
    inspect(value, {
      depth: null,
      colors: true,
      compact: false,
    }),
  );
}

function toRequirementMap(value) {
  if (Array.isArray(value)) {
    return Object.fromEntries(
      value.map((name) => [name, true]),
    );
  }

  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).filter(
        ([, enabled]) => enabled === true,
      ),
    );
  }

  return {};
}

function createAstronomyIdentity() {
  return JSON.stringify({
    contractVersion: "1.0.0",
    timezone: TIMEZONE,
    monthSystem: MONTH_SYSTEM,
    location: {
      id: LOCATION.id,
      name: LOCATION.name,
      displayName: LOCATION.displayName,
      stateCode: LOCATION.stateCode,
      stateName: LOCATION.stateName,
      latitude: LOCATION.latitude,
      longitude: LOCATION.longitude,
      elevation: LOCATION.elevation,
      source: LOCATION.source,
    },
  });
}

function createCalendarOnlySharedDataset() {
  const days = [];

  const start = Date.UTC(YEAR, 0, 1);
  const totalDays = 366;

  for (let index = 0; index < totalDays; index += 1) {
    const date = new Date(
      start + index * 24 * 60 * 60 * 1000,
    )
      .toISOString()
      .slice(0, 10);

    const sunriseUtc = new Date(
      start + index * 24 * 60 * 60 * 1000 + 6 * 60 * 60 * 1000,
    ).toISOString();

    days.push({
      date,
      timezone: TIMEZONE,
      monthSystem: MONTH_SYSTEM,

      astronomyPayload: {
        date,
        events: {
          sunrise: {
            status: "FOUND",
            utc: sunriseUtc,
          },
          eventStatus: {
            sunrise: "FOUND",
          },
        },

        calculation: {
          status: "success",
          selectedEngine: "SwissEphemeris",
        },

        // Simulates a Calendar-first dataset:
        // Vrat/Festivals-specific data is absent.
        specialRuleData: {},
      },

      events: [],
    });
  }

  return {
    schemaVersion: "1.0.0",
    datasetType: "SHARED_YEAR_ASTRONOMY_DATASET",

    year: YEAR,
    timezone: TIMEZONE,
    location: LOCATION,
    monthSystem: MONTH_SYSTEM,

    generatedAt: "2026-12-23T00:00:00.000Z",

    totalDays: days.length,

    tithiIntervals: [
      {
        index: 0,
        startUtc: "2026-12-31T00:00:00.000Z",
        endUtc: "2028-01-02T00:00:00.000Z",
        calculationEngine: "SwissEphemeris",
      },
    ],

    days,
  };
}

test(
  "TRACE: Vrat/Festivals accepts Calendar-first shared astronomy cache",
  async () => {
    const astronomyCacheKey = [
      "asthapravah:shared-year-astronomy",
      YEAR,
      createAstronomyIdentity(),
    ].join(":");

    const seededDataset =
      createCalendarOnlySharedDataset();

    const cacheEntries = new Map([
      [astronomyCacheKey, seededDataset],
    ]);

    const cache = {
      async get(key) {
        return cacheEntries.get(key) ?? null;
      },

      async setEx(key, ttl, value) {
        cacheEntries.set(key, JSON.parse(value));
      },
    };

    const resolverCalls = [];

    const astronomyService = {
      async calculateDailyPanchangOperation() {
        throw new Error(
          "Unexpected Tithi calculation in this cache-reuse test.",
        );
      },
    };

    const service = createUnifiedPanchangEventService({
      astronomyService,

      async calculateSharedPanchang() {
        throw new Error(
          "Unexpected shared Panchang recalculation: cache should be reused.",
        );
      },

      async getFestivalMetadata() {
        return [];
      },

      async resolveObservances(input) {
        resolverCalls.push({
          date: input.date,
          selectedEngine:
            input.astronomy?.calculation?.selectedEngine ?? null,
          specialRuleData:
            input.astronomy?.specialRuleData ?? null,
          solarIngress:
            input.astronomy?.specialRuleData?.solarIngress ?? null,
          ingressTime:
            input.astronomy?.specialRuleData?.ingressTime ?? null,
        });

        return [];
      },

      cache,
      timezone: TIMEZONE,
      location: LOCATION,
      monthSystem: MONTH_SYSTEM,
    });

    const moduleRequirements =
      getAstronomyModuleRequirements("vratFestivals");

    const requiredData = toRequirementMap(
      moduleRequirements?.astronomy?.requiredData,
    );

    const requiredRules = toRequirementMap(
      moduleRequirements?.rules?.requiredData,
    );

    print("1. VRAT/FESTIVALS REQUIREMENTS", {
      requiredData,
      requiredRules,
      solarIngressRequired: requiredData.solarIngress === true,
      ingressTimeRequired: requiredData.ingressTime === true,
    });

    print("2. SEEDED SHARED DATASET", {
      datasetType: seededDataset.datasetType,
      year: seededDataset.year,
      totalDays: seededDataset.totalDays,
      generatedAt: seededDataset.generatedAt,
      sampleDate: seededDataset.days[0]?.date,
      sampleSpecialRuleData:
        seededDataset.days[0]?.astronomyPayload?.specialRuleData,
    });

    const result = await service.getYearDataset(YEAR, {
      moduleName: "vratFestivals",
      location: LOCATION,
      timezone: TIMEZONE,
      monthSystem: MONTH_SYSTEM,
    });

    print("3. VRAT/FESTIVALS RESULT", {
      datasetType: result.datasetType,
      moduleName: result.moduleName,
      totalDays: result.totalDays,
      totalEvents: result.totalEvents,
      astronomyGeneratedAt: result.astronomyGeneratedAt,
    });

    print("4. RESOLVER INPUT SAMPLE", {
      first: resolverCalls[0] ?? null,
      count: resolverCalls.length,
      solarIngressFound: resolverCalls.filter(
        (item) => item.solarIngress?.status === "FOUND",
      ).length,
      ingressTimeFound: resolverCalls.filter(
        (item) => item.ingressTime?.status === "FOUND",
      ).length,
    });

    assert.equal(requiredData.solarIngress, true);
    assert.equal(requiredData.ingressTime, true);

    assert.equal(
      result.datasetType,
      "MODULE_YEAR_EVENT_DATASET",
    );

    assert.equal(result.moduleName, "vratFestivals");

    assert.equal(
      result.astronomyGeneratedAt,
      seededDataset.generatedAt,
    );

    assert.equal(
      resolverCalls.length,
      365,
      "Expected one observance resolution per date of 2027.",
    );

    assert.equal(
      resolverCalls[0].solarIngress,
      null,
      "Diagnostic: Calendar-first cached data has no Solar Ingress.",
    );

    assert.equal(
      resolverCalls[0].ingressTime,
      null,
      "Diagnostic: Calendar-first cached data has no Ingress Time.",
    );

    print("5. CACHE REQUIREMENTS MISMATCH REPRODUCED", {
      module: "vratFestivals",
      solarIngressRequired: requiredData.solarIngress,
      ingressTimeRequired: requiredData.ingressTime,
      cachedSolarIngress:
        resolverCalls[0]?.solarIngress ?? null,
      cachedIngressTime:
        resolverCalls[0]?.ingressTime ?? null,
      sharedDatasetReused: true,
      diagnosis:
        "Shared cache was accepted without validating module requirements.",
    });
  },
);
