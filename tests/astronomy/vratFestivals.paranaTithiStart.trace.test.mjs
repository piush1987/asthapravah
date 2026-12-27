
import test from "node:test";
import assert from "node:assert/strict";
import { inspect } from "node:util";

import {
  createCommonAstronomy,
} from "../../lib/astronomy/createCommonAstronomy.js";

import {
  getAstronomyModuleRequirements,
} from "../../lib/astronomy/astronomyModuleRequirements.js";

import {
  DEFAULT_PANCHANG_LOCATION,
} from "../../lib/panchang.js";

const PARANA_DATE = "2026-12-04";
const MODULE_NAME = "vratFestivals";
const MONTH_SYSTEM = "purnimanta";

function print(label, value) {
  console.log(`\n========== ${label} ==========`);
  console.log(
    inspect(value, {
      depth: null,
      colors: true,
      compact: false,
    })
  );
}

function toRequirementMap(value) {
  if (Array.isArray(value)) {
    return Object.fromEntries(
      value.map((item) => [item, true])
    );
  }

  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).filter(
        ([, enabled]) => enabled === true
      )
    );
  }

  return {};
}

function inspectTithiStart(payload) {
  const astronomy =
    payload?.result?.result ??
    payload?.result ??
    payload;

  return {
    payloadExists: Boolean(payload),
    payloadKeys:
      payload && typeof payload === "object"
        ? Object.keys(payload)
        : [],
    astronomyKeys:
      astronomy && typeof astronomy === "object"
        ? Object.keys(astronomy)
        : [],
    specialRuleDataExists:
      Boolean(astronomy?.specialRuleData),
    specialRuleData:
      astronomy?.specialRuleData ?? null,
    tithiStart:
      astronomy?.specialRuleData?.tithiStart ?? null,
    tithiEnd:
      astronomy?.specialRuleData?.tithiEnd ?? null,
  };
}

test(
  "TRACE: Find where Parana tithiStart is missing",
  async () => {
    const moduleRequirements =
      getAstronomyModuleRequirements(MODULE_NAME);

    const astronomyRequirements =
      moduleRequirements?.astronomy ?? {};

    const requestedData = {
      ...toRequirementMap(
        astronomyRequirements.requiredData
      ),
    };

    const requestedRules = {
      ...toRequirementMap(
        moduleRequirements?.rules?.requiredData
      ),
    };

    const requestedBodies = Array.isArray(
      astronomyRequirements.requiredBodies
    )
      ? [...astronomyRequirements.requiredBodies]
      : [];

    print("1. MODULE REQUIREMENTS", {
      moduleName: MODULE_NAME,
      astronomy: astronomyRequirements,
      rules: moduleRequirements?.rules ?? null,
      requestedData,
      requestedRules,
      requestedBodies,
    });

    const commonAstronomy = createCommonAstronomy();

    assert.equal(
      typeof commonAstronomy.calculateSharedPanchang,
      "function",
      "calculateSharedPanchang is unavailable"
    );

    print("2. ACTUAL PARANA DATE REQUEST", {
      date: PARANA_DATE,
      location: DEFAULT_PANCHANG_LOCATION,
      timezone: DEFAULT_PANCHANG_LOCATION.timezone,
      monthSystem: MONTH_SYSTEM,
      moduleName: MODULE_NAME,
      requestedData,
      requestedRules,
      requestedBodies,
    });

    const paranaAstronomyPayload =
      await commonAstronomy.calculateSharedPanchang(
        PARANA_DATE,
        DEFAULT_PANCHANG_LOCATION,
        {
          timezone: DEFAULT_PANCHANG_LOCATION.timezone,
          monthSystem: MONTH_SYSTEM,
          moduleName: MODULE_NAME,
          requestedBodies,
          requestedData,
          requestedRules,
        }
      );

    print(
      "3. RAW PARANA ASTRONOMY PAYLOAD",
      paranaAstronomyPayload
    );

    const payloadTrace =
      inspectTithiStart(paranaAstronomyPayload);

    print(
      "4. PARANA PAYLOAD TITHI TRACE",
      payloadTrace
    );

    print(
      "5. TITHI START SOURCE VERDICT",
      {
        tithiStartExists:
          Boolean(payloadTrace.tithiStart),

        tithiStartStatus:
          payloadTrace.tithiStart?.status ?? null,

        tithiStartUtc:
          payloadTrace.tithiStart?.utc ?? null,

        tithiEndExists:
          Boolean(payloadTrace.tithiEnd),

        tithiEndStatus:
          payloadTrace.tithiEnd?.status ?? null,

        tithiEndUtc:
          payloadTrace.tithiEnd?.utc ?? null,

        diagnosis:
          payloadTrace.tithiStart
            ? "TITHI_START_REACHED_SHARED_PANCHANG_OUTPUT"
            : "TITHI_START_MISSING_IN_SHARED_PANCHANG_OUTPUT",
      }
    );

    assert.ok(
      paranaAstronomyPayload &&
      typeof paranaAstronomyPayload === "object",
      "Shared Panchang returned no astronomy payload"
    );
  }
);
