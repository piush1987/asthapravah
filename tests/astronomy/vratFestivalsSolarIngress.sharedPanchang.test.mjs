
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

test(
  "TRACE: Solar Ingress through calculateSharedPanchang",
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
    });

    print("2. ACTUAL SHARED PANCHANG CALL INPUT", {
      date: TEST_DATE,
      location: DEFAULT_PANCHANG_LOCATION,
      timezone: DEFAULT_PANCHANG_LOCATION.timezone,
      monthSystem: MONTH_SYSTEM,
      moduleName: MODULE_NAME,
      requestedData,
      requestedRules,
      requestedBodies,
    });

    assert.equal(
      requestedData.solarIngress,
      true,
      "Vrat/Festivals must request solarIngress"
    );

    assert.equal(
      requestedData.ingressTime,
      true,
      "Vrat/Festivals must request ingressTime"
    );

    // calculateSharedPanchang is an instance method
    // returned by createCommonAstronomy().
    const commonAstronomy = createCommonAstronomy();

    assert.equal(
      typeof commonAstronomy.calculateSharedPanchang,
      "function",
      "createCommonAstronomy must provide calculateSharedPanchang"
    );

    const result =
      await commonAstronomy.calculateSharedPanchang(
        TEST_DATE,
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

    print("3. SHARED PANCHANG RETURNED RESULT", result);

    print("4. RESULT STRUCTURE CHECK", {
      resultExists: Boolean(result),
      resultKeys:
        result && typeof result === "object"
          ? Object.keys(result)
          : [],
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
      availableData:
        result?.availableData ?? null,
      requestedData:
        result?.requestedData ?? null,
    });

    assert.ok(
      result && typeof result === "object",
      "calculateSharedPanchang must return an object"
    );

    assert.equal(
      result?.calculation?.status,
      "success",
      "Shared Panchang calculation must succeed"
    );

    // Check whether Solar Ingress survives shared Panchang mapping.
    assert.equal(
      result?.specialRuleData?.ingressTime?.status,
      "FOUND",
      "Solar Ingress ingressTime was lost before/inside calculateSharedPanchang"
    );

    assert.equal(
      result?.specialRuleData?.solarIngress?.status,
      "FOUND",
      "Solar Ingress solarIngress was lost before/inside calculateSharedPanchang"
    );

    assert.equal(
      result.specialRuleData.ingressTime.localDate,
      TEST_DATE,
      "Solar Ingress localDate does not match the expected date"
    );

    print("5. SHARED PANCHANG SOLAR INGRESS VERIFIED", {
      solarIngress:
        result.specialRuleData.solarIngress,
      ingressTime:
        result.specialRuleData.ingressTime,
    });
  }
);
