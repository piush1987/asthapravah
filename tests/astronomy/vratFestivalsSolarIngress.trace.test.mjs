
import test from "node:test";
import assert from "node:assert/strict";
import { inspect } from "node:util";

import {
  getCommonAstronomy,
} from "../../lib/astronomy/createCommonAstronomy.js";

import {
  getAstronomyModuleRequirements,
} from "../../lib/astronomy/astronomyModuleRequirements.js";

import {
  DEFAULT_PANCHANG_LOCATION,
} from "../../lib/panchang.js";

const TEST_DATE = "2027-01-14";
const TIMEZONE = DEFAULT_PANCHANG_LOCATION.timezone;
const MODULES = ["hinduCalendar", "vratFestivals"];

const PANCHANG_DATA = {
  sunPosition: true,
  moonPosition: true,
  tithi: true,
  karana: true,
  nakshatra: true,
  nakshatraPada: true,
  yoga: true,
  sunrise: true,
  sunset: true,
  moonrise: true,
  moonset: true,
  tithiBoundaries: true,
  karanaBoundaries: true,
  nakshatraBoundaries: true,
  yogaBoundaries: true,
  padaBoundaries: true,
  ayanamsa: true,
  newMoon: true,
  fullMoon: true,
  lunationEvents: true,
};

const PANCHANG_RULES = {
  paksha: true,
  lunarMonth: true,
};

function print(label, value) {
  console.log(`\n========== ${label} ==========`);
  console.log(
    inspect(value, {
      depth: null,
      colors: false,
      compact: false,
      maxArrayLength: null,
      maxStringLength: null,
    })
  );
}

function toRequirementMap(value) {
  if (value === undefined || value === null) {
    return {};
  }

  if (Array.isArray(value)) {
    return Object.fromEntries(
      value.map((item) => [item, true])
    );
  }

  if (typeof value === "object") {
    return { ...value };
  }

  throw new Error(
    `Unsupported requirement format: ${typeof value}`
  );
}

function getUtc(value) {
  if (typeof value === "string" || typeof value === "number") {
    const date = new Date(value);

    return Number.isNaN(date.getTime())
      ? null
      : date.toISOString();
  }

  if (!value || typeof value !== "object") {
    return null;
  }

  for (const key of ["utc", "timestampUtc", "time", "date", "value"]) {
    if (value[key] !== undefined && value[key] !== null) {
      const date = new Date(value[key]);

      if (!Number.isNaN(date.getTime())) {
        return date.toISOString();
      }
    }
  }

  return null;
}

function extractSolarIngress(envelope) {
  const result = envelope?.result ?? envelope;

  return {
    status: envelope?.status ?? null,
    selectedEngine: envelope?.selectedEngine ?? null,

    specialRuleData: result?.specialRuleData ?? null,

    solarIngress:
      result?.specialRuleData?.solarIngress ??
      result?.solarIngress ??
      null,

    ingressTime:
      result?.specialRuleData?.ingressTime ??
      result?.ingressTime ??
      null,

    events: {
      solarIngress: result?.events?.solarIngress ?? null,
      ingressTime: result?.events?.ingressTime ?? null,
    },

    requestedData: result?.requestedData ?? null,
    availableData: result?.availableData ?? null,

    errors: envelope?.errors ?? [],
    attempts: envelope?.attempts ?? [],
  };
}

function getSunriseUtc(envelope) {
  const result = envelope?.result;

  return (
    getUtc(result?.events?.sunrise) ??
    getUtc(result?.sunrise) ??
    null
  );
}

function createRequest(timestampUtc, requirements) {
  return {
    timestampUtc,
    timezone: TIMEZONE,

    location: {
      latitude: DEFAULT_PANCHANG_LOCATION.latitude,
      longitude: DEFAULT_PANCHANG_LOCATION.longitude,
      elevation: DEFAULT_PANCHANG_LOCATION.elevation,
    },

    monthSystem: "purnimanta",

    requestedData: {
      ...PANCHANG_DATA,
      ...requirements.requestedData,
    },

    requestedRules: {
      ...PANCHANG_RULES,
      ...requirements.requestedRules,
    },

    requestedBodies: requirements.requestedBodies,

    module: "dailyPanchang",
  };
}

function buildRequirements() {
  const moduleRequirements = {};

  const requestedData = {};
  const requestedRules = {};
  const requestedBodies = new Set();

  for (const moduleName of MODULES) {
    const requirement =
      getAstronomyModuleRequirements(moduleName);

    moduleRequirements[moduleName] = requirement;

    const astronomy = requirement?.astronomy ?? {};

    Object.assign(
      requestedData,
      toRequirementMap(astronomy.requiredData)
    );

    Object.assign(
      requestedRules,
      toRequirementMap(
        requirement?.rules?.requiredData
      )
    );

    for (const body of astronomy.requiredBodies ?? []) {
      requestedBodies.add(body);
    }
  }

  return {
    moduleRequirements,
    requestedData,
    requestedRules,
    requestedBodies: [...requestedBodies],
  };
}

test(
  "TRACE: actual Solar Ingress request and provider response",
  async () => {
    console.log("\n========== SOLAR INGRESS TRACE START ==========");

    const requirements = buildRequirements();

    print(
      "1. MODULE REQUIREMENTS - RAW",
      requirements.moduleRequirements
    );

    print(
      "2. MERGED SOLAR INGRESS REQUIREMENTS",
      {
        requestedData: requirements.requestedData,
        requestedRules: requirements.requestedRules,
        requestedBodies: requirements.requestedBodies,

        solarIngressRequested:
          requirements.requestedData.solarIngress === true,

        ingressTimeRequested:
          requirements.requestedData.ingressTime === true,
      }
    );

    const service = getCommonAstronomy().service;

    assert.equal(
      typeof service.calculateDailyPanchangOperation,
      "function",
      "Atomic Panchang operation is unavailable."
    );

    const localMidnightUtc =
      new Date(`${TEST_DATE}T00:00:00+05:30`).toISOString();

    const operationInput = createRequest(
      localMidnightUtc,
      requirements
    );

    print(
      "3. ACTUAL OPERATION INPUT",
      operationInput
    );

    const captured = [];

    const operation =
      await service.calculateDailyPanchangOperation({
        input: operationInput,

        execute: async ({
          engine,
          calculateDailyPanchang,
        }) => {
          assert.equal(
            typeof calculateDailyPanchang,
            "function"
          );

          async function tracedCalculation(
            timestampUtc,
            stage
          ) {
            const request = createRequest(
              timestampUtc,
              requirements
            );

            print(
              `4. ${stage} - REQUEST SENT TO PROVIDER`,
              request
            );

            const envelope =
              await calculateDailyPanchang(request);

            const record = {
              stage,
              request,
              envelope,
              solarIngress: extractSolarIngress(envelope),
            };

            captured.push(record);

            print(
              `5. ${stage} - RAW PROVIDER RESPONSE`,
              envelope
            );

            print(
              `6. ${stage} - SOLAR INGRESS VALUES`,
              record.solarIngress
            );

            return envelope;
          }

          // Same first calculation stage as getPanchang().
          const midnightEnvelope = await tracedCalculation(
            localMidnightUtc,
            "LOCAL MIDNIGHT"
          );

          // Same sunrise calculation stage as getPanchang().
          const sunriseUtc = getSunriseUtc(midnightEnvelope);

          print(
            "7. SUNRISE EXTRACTED FROM PROVIDER RESPONSE",
            sunriseUtc
          );

          if (sunriseUtc) {
            await tracedCalculation(
              sunriseUtc,
              "LOCAL SUNRISE"
            );
          } else {
            console.log(
              "SUNRISE CALCULATION SKIPPED: Provider did not return a readable sunrise UTC."
            );
          }

          return {
            status: "success",
            traceStages: captured.map((item) => item.stage),
          };
        },
      });

    print(
      "8. OPERATION RESULT",
      operation
    );

    print(
      "9. ALL CAPTURED SOLAR INGRESS VALUES",
      captured.map((item) => ({
        stage: item.stage,
        requestSolarIngress:
          item.request.requestedData.solarIngress,
        requestIngressTime:
          item.request.requestedData.ingressTime,
        responseSolarIngress:
          item.solarIngress.solarIngress,
        responseIngressTime:
          item.solarIngress.ingressTime,
        availableData:
          item.solarIngress.availableData,
        requestedData:
          item.solarIngress.requestedData,
        selectedEngine:
          item.solarIngress.selectedEngine,
      }))
    );

    assert.equal(
      operation?.status,
      "success",
      "Astronomy operation did not complete successfully."
    );

    assert.ok(
      captured.length > 0,
      "No provider calculation was captured."
    );

    console.log(
      "\n========== SOLAR INGRESS TRACE COMPLETE =========="
    );
  }
);
