
import test from "node:test";
import assert from "node:assert/strict";
import { inspect } from "node:util";

import {
  getCommonAstronomy,
  resetCommonAstronomyForTests,
} from "../../lib/astronomy/createCommonAstronomy.js";

import {
  getAstronomyModuleRequirements,
} from "../../lib/astronomy/astronomyModuleRequirements.js";

import {
  DEFAULT_PANCHANG_LOCATION,
} from "../../lib/panchang.js";

const TEST_DATE = "2027-01-14";
const MODULE_NAME = "vratFestivals";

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
    return value;
  }

  return {};
}

test(
  "DIAGNOSTIC: Solar Ingress value flow through real provider calculation",
  async () => {
    resetCommonAstronomyForTests();

    const attemptTrace = [];

    try {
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

      print("1. ORIGINAL MODULE REQUIREMENTS", {
        module: MODULE_NAME,
        requestedData,
        requestedRules,
        requestedBodies,
      });

      assert.equal(requestedData.solarIngress, true);
      assert.equal(requestedData.ingressTime, true);

      // Create the actual singleton with attempt tracing enabled.
      const common = getCommonAstronomy({
        onAttempt: (...args) => {
          const entry = {
            index: attemptTrace.length + 1,
            args,
          };

          attemptTrace.push(entry);

          print(
            `PROVIDER ATTEMPT ${entry.index}`,
            entry
          );
        },
      });

      print("2. SINGLETON AND SERVICE", {
        commonExists: Boolean(common),
        sharedCalculationAvailable:
          typeof common.calculateSharedPanchang === "function",
        serviceAvailable: Boolean(common.service),
        operationAvailable:
          typeof common.service?.calculateDailyPanchangOperation ===
          "function",
      });

      const result =
        await common.calculateSharedPanchang(
          TEST_DATE,
          DEFAULT_PANCHANG_LOCATION,
          {
            timezone: DEFAULT_PANCHANG_LOCATION.timezone,
            monthSystem: "purnimanta",
            moduleName: MODULE_NAME,
            requestedBodies,
            requestedData,
            requestedRules,
          }
        );

      print("3. FINAL SHARED PANCHANG RESULT", {
        date: result?.date,
        calculation: result?.calculation,

        requestedData: result?.requestedData,
        availableData: result?.availableData,

        specialRuleData: result?.specialRuleData,

        solarIngress:
          result?.specialRuleData?.solarIngress ?? null,

        ingressTime:
          result?.specialRuleData?.ingressTime ?? null,
      });

      print("4. PROVIDER ATTEMPT TRACE SUMMARY", {
        attemptCount: attemptTrace.length,
        attempts: attemptTrace,
      });

      assert.ok(
        result && typeof result === "object",
        "Shared Panchang returned no result"
      );

      assert.equal(
        result?.calculation?.status,
        "success",
        "Shared Panchang calculation failed"
      );

      // Intentionally diagnostic:
      // Solar Ingress FOUND assertion is not added here.
    } finally {
      resetCommonAstronomyForTests();
    }
  }
);
