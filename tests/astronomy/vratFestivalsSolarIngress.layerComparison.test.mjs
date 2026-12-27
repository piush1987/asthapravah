
import test from "node:test";
import assert from "node:assert/strict";
import { inspect } from "node:util";

import {
  createCommonAstronomy,
} from "../../lib/astronomy/createCommonAstronomy.js";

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
    }),
  );
}

function toRequirementMap(value) {
  if (Array.isArray(value)) {
    return Object.fromEntries(
      value.map((item) => [item, true]),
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

function inspectSolarIngress(result) {
  const specialRuleData = result?.specialRuleData ?? null;

  return {
    resultExists: Boolean(result),
    resultKeys:
      result && typeof result === "object"
        ? Object.keys(result)
        : [],
    calculation: result?.calculation ?? null,
    specialRuleData,
    specialRuleDataKeys:
      specialRuleData && typeof specialRuleData === "object"
        ? Object.keys(specialRuleData)
        : [],
    solarIngress: specialRuleData?.solarIngress ?? null,
    ingressTime: specialRuleData?.ingressTime ?? null,
  };
}

test(
  "TRACE: compare calculateSharedPanchang and getPanchang Solar Ingress",
  async () => {
    const moduleRequirements =
      getAstronomyModuleRequirements(MODULE_NAME);

    const astronomyRequirements =
      moduleRequirements?.astronomy ?? {};

    const requestedData = toRequirementMap(
      astronomyRequirements.requiredData,
    );

    const requestedRules = toRequirementMap(
      moduleRequirements?.rules?.requiredData,
    );

    const requestedBodies = Array.isArray(
      astronomyRequirements.requiredBodies,
    )
      ? [...astronomyRequirements.requiredBodies]
      : [];

    print("1. NORMALIZED REQUEST REQUIREMENTS", {
      moduleName: MODULE_NAME,
      requestedData,
      requestedRules,
      requestedBodies,
    });

    assert.equal(requestedData.solarIngress, true);
    assert.equal(requestedData.ingressTime, true);

    const options = {
      timezone: DEFAULT_PANCHANG_LOCATION.timezone,
      monthSystem: MONTH_SYSTEM,
      moduleName: MODULE_NAME,
      requestedData,
      requestedRules,
      requestedBodies,
    };

    const commonAstronomy = createCommonAstronomy();

    const sharedResult =
      await commonAstronomy.calculateSharedPanchang(
        TEST_DATE,
        DEFAULT_PANCHANG_LOCATION,
        options,
      );

    const sharedInspection = inspectSolarIngress(sharedResult);

    print(
      "2. calculateSharedPanchang RESULT",
      sharedInspection,
    );

    const panchangResult = await getPanchang(
      TEST_DATE,
      DEFAULT_PANCHANG_LOCATION,
      options,
    );

    const panchangInspection = inspectSolarIngress(
      panchangResult,
    );

    print("3. getPanchang RESULT", panchangInspection);

    print("4. LAYER COMPARISON", {
      shared: {
        solarIngress: sharedInspection.solarIngress,
        ingressTime: sharedInspection.ingressTime,
      },
      panchang: {
        solarIngress: panchangInspection.solarIngress,
        ingressTime: panchangInspection.ingressTime,
      },
      sameSolarIngress:
        JSON.stringify(sharedInspection.solarIngress) ===
        JSON.stringify(panchangInspection.solarIngress),
      sameIngressTime:
        JSON.stringify(sharedInspection.ingressTime) ===
        JSON.stringify(panchangInspection.ingressTime),
    });

    assert.ok(
      sharedResult && typeof sharedResult === "object",
      "calculateSharedPanchang returned no result",
    );

    assert.ok(
      panchangResult && typeof panchangResult === "object",
      "getPanchang returned no result",
    );
  },
);
