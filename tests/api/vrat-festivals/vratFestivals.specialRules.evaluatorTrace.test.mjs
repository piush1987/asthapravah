
import test from "node:test";
import assert from "node:assert/strict";

import {
  evaluateSpecialRule,
} from "../../../lib/astronomy/specialRules/SpecialRuleEvaluator.js";

const DATE = "2027-03-22";
const TIMEZONE = "Asia/Kolkata";

const RULE_CASES = [
  {
    type: "parana",
    expectedReason: "PARANA_WINDOW_NOT_AVAILABLE",
  },
  {
    type: "solar-ingress",
    expectedReason: "SOLAR_INGRESS_NOT_AVAILABLE",
  },
  {
    type: "solar-month-nakshatra",
    expectedReason: "SOLAR_MONTH_OR_NAKSHATRA_NOT_AVAILABLE",
  },
  {
    type: "multi-day-solar-festival",
    expectedReason: "MULTI_DAY_SEQUENCE_REQUIRES_SEQUENCE_EVALUATOR",
    expectedStatus: "unsupported",
  },
  {
    type: "ekadashi-special",
    expectedReason: "SUNRISE_NOT_AVAILABLE",
  },
  {
    type: "night-vrat",
    expectedReason: "NISHITHA_MUHURTA_NOT_AVAILABLE",
  },
  {
    type: "moonrise-vrat",
    expectedReason: "MOONRISE_NOT_AVAILABLE",
  },
  {
    type: "sunset-tithi-and-bhadra",
    expectedReason: "SUNSET_OR_VALID_BHADRA_INTERVAL_NOT_AVAILABLE",
  },
  {
    type: "amavasya-pradosha",
    dateBasis: "pradosha",
    expectedReason: "REQUIRED_MUHURTA_NOT_AVAILABLE",
  },
  {
    type: "midday-tithi",
    dateBasis: "madhyahna",
    expectedReason: "REQUIRED_MUHURTA_NOT_AVAILABLE",
  },
  {
    type: "purnima-bhadra",
    dateBasis: "evening",
    expectedReason: "SUNSET_NOT_AVAILABLE",
  },
  {
    type: "pratipada-muhurta",
    dateBasis: "pratah-muhurta",
    expectedReason: "REQUIRED_MUHURTA_NOT_AVAILABLE",
  },
];

function traceRule(ruleCase) {
  const rule = {
    id: `diagnostic-${ruleCase.type}`,
    type: ruleCase.type,
    ...(ruleCase.dateBasis
      ? { dateBasis: ruleCase.dateBasis }
      : {}),
  };

  const output = evaluateSpecialRule({
    rule,
    astronomy: {},
    date: DATE,
    timezone: TIMEZONE,
  });

  return {
    ruleType: ruleCase.type,
    ruleId: rule.id,
    dateBasis: rule.dateBasis ?? null,
    status: output.status,
    reason: output.reason,
    missing: output.missing ?? [],
    expectedStatus:
      ruleCase.expectedStatus ?? "pending",
    expectedReason: ruleCase.expectedReason,
    passed:
      output.status ===
        (ruleCase.expectedStatus ?? "pending") &&
      output.reason === ruleCase.expectedReason,
  };
}

test(
  "Special Rule Evaluator - all registered switch cases diagnostic trace",
  (t) => {
    const report = [];

    for (const ruleCase of RULE_CASES) {
      const result = traceRule(ruleCase);

      report.push(result);

      t.test(ruleCase.type, () => {
        console.log(
          JSON.stringify(result, null, 2)
        );

        assert.equal(
          result.status,
          result.expectedStatus,
          `${ruleCase.type}: unexpected status`
        );

        assert.equal(
          result.reason,
          result.expectedReason,
          `${ruleCase.type}: unexpected reason`
        );
      });
    }

    console.log("\n========== SPECIAL RULE TRACE SUMMARY ==========");

    console.table(
      report.map((item) => ({
        ruleType: item.ruleType,
        dateBasis: item.dateBasis,
        status: item.status,
        reason: item.reason,
        passed: item.passed,
      }))
    );

    console.log(
      `Total: ${report.length}, Passed: ${
        report.filter((item) => item.passed).length
      }, Failed: ${
        report.filter((item) => !item.passed).length
      }`
    );
  }
);

test(
  "Special Rule Evaluator - unknown rule type must report unsupported",
  () => {
    const output = evaluateSpecialRule({
      rule: {
        id: "diagnostic-unknown",
        type: "unknown-special-rule",
      },
      astronomy: {},
      date: DATE,
      timezone: TIMEZONE,
    });

    assert.equal(output.status, "unsupported");
    assert.equal(
      output.reason,
      "UNSUPPORTED_SPECIAL_RULE_TYPE"
    );
  }
);
