
import test from "node:test";
import assert from "node:assert/strict";
import { inspect } from "node:util";

import {
  getPanchang,
  DEFAULT_PANCHANG_LOCATION,
} from "../../lib/panchang.js";

import {
  getAstronomyModuleRequirements,
} from "../../lib/astronomy/astronomyModuleRequirements.js";

const TEST_DATE = "2027-01-14";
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

function normalizeFlags(value) {
  if (Array.isArray(value)) {
    return Object.fromEntries(
      value.map((key) => [key, true])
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

test(
  "DIAGNOSTIC: Solar Ingress value flow through getPanchang",
  async () => {
    const requirements =
      getAstronomyModuleRequirements(MODULE_NAME);

    const requestedData = normalizeFlags(
      requirements.astronomy.requiredData
    );

    const requestedRules = normalizeFlags(
      requirements.rules?.requiredData
    );

    const requestedBodies = [
      ...(requirements.astronomy.requiredBodies ?? []),
    ];

    print("1. GET PANCHANG INPUT", {
      date: TEST_DATE,
      location: DEFAULT_PANCHANG_LOCATION,
      monthSystem: MONTH_SYSTEM,
      moduleName: MODULE_NAME,
      requestedData,
      requestedRules,
      requestedBodies,
    });

    assert.equal(requestedData.solarIngress, true);
    assert.equal(requestedData.ingressTime, true);

    const result = await getPanchang(
      TEST_DATE,
      DEFAULT_PANCHANG_LOCATION,
      {
        monthSystem: MONTH_SYSTEM,
        moduleName: MODULE_NAME,
        requestedData,
        requestedRules,
        requestedBodies,
      }
    );

    print("2. COMPLETE GET PANCHANG RESULT", result);

    print("3. FINAL RESULT STRUCTURE", {
      resultExists: Boolean(result),
      resultKeys:
        result && typeof result === "object"
          ? Object.keys(result)
          : [],

      date: result?.date ?? null,
      calculation: result?.calculation ?? null,

      specialRuleDataExists:
        Boolean(result?.specialRuleData),

      specialRuleDataKeys:
        result?.specialRuleData &&
        typeof result.specialRuleData === "object"
          ? Object.keys(result.specialRuleData)
          : [],

      solarIngress:
        result?.specialRuleData?.solarIngress ?? null,

      ingressTime:
        result?.specialRuleData?.ingressTime ?? null,

      requestedData: result?.requestedData ?? null,
      availableData: result?.availableData ?? null,
    });

    assert.ok(
      result && typeof result === "object",
      "getPanchang returned no result"
    );

    assert.equal(
      result.date,
      TEST_DATE,
      "getPanchang returned an unexpected date"
    );

    assert.equal(
      result?.calculation?.status,
      "success",
      "getPanchang calculation did not succeed"
    );

    // Diagnostic only:
    // Do not assert FOUND here.
    // We first need to establish whether getPanchang
    // exposes specialRuleData in its final return object.
  }
);
