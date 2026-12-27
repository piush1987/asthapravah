import test from "node:test";
import assert from "node:assert/strict";

import {
  SPECIAL_RULE_CATALOG,
} from "../../data/vratFestivals.js";

import {
  evaluateSpecialRule,
} from "../../lib/astronomy/specialRules/SpecialRuleEvaluator.js";

const DATE = "2026-03-20";
const TIMEZONE = "Asia/Kolkata";

function createAstronomy({
  month,
  tithiStart = "2026-03-20T01:00:00.000Z",
  tithiEnd = "2026-03-20T02:00:00.000Z",
  muhurtaStart = "2026-03-20T00:45:00.000Z",
  muhurtaEnd = "2026-03-20T01:30:00.000Z",
  includeMuhurta = true,
  includeSunrise = true,
} = {}) {
  return {
    status: "success",
    month: { name: month },
    paksha: "shukla",
    tithiIndex: 0,

    events: {
      ...(includeSunrise
        ? {
            sunrise: {
              status: "FOUND",
              utc: "2026-03-20T00:30:00.000Z",
            },
          }
        : {}),
    },

    specialRuleData: {
      tithiStart: {
        status: "FOUND",
        utc: tithiStart,
      },
      tithiEnd: {
        status: "FOUND",
        utc: tithiEnd,
      },
      ...(includeMuhurta
        ? {
            ghatasthapanaMuhurta: {
              status: "FOUND",
              startUtc: muhurtaStart,
              endUtc: muhurtaEnd,
            },
          }
        : {}),
    },
  };
}

function evaluateNavratri(ruleId, astronomy) {
  const rule = SPECIAL_RULE_CATALOG[ruleId];

  assert.ok(rule, `Missing special rule: ${ruleId}`);

  return evaluateSpecialRule({
    rule,
    astronomy,
    date: DATE,
    timezone: TIMEZONE,
  });
}

test("Chaitra Navratri: Ghatasthapana confirms when Pratipada overlaps Pratah Muhurta", () => {
  const result = evaluateNavratri(
    "navratri-ghatasthapana",
    createAstronomy({ month: "chaitra" })
  );

  assert.equal(result.status, "confirmed");
});

test("Sharad Navratri: Ghatasthapana confirms when Pratipada overlaps Pratah Muhurta", () => {
  const result = evaluateNavratri(
    "navratri-ghatasthapana",
    createAstronomy({ month: "ashwin" })
  );

  assert.equal(result.status, "confirmed");
});

test("Navratri: remains pending when Ghatasthapana Muhurta is missing", () => {
  const result = evaluateNavratri(
    "navratri-ghatasthapana",
    createAstronomy({
      month: "chaitra",
      includeMuhurta: false,
    })
  );

  assert.equal(result.status, "pending");
  assert.equal(
    result.reason,
    "REQUIRED_DATA_NOT_AVAILABLE"
  );
});

test("Navratri: does not confirm when Pratipada does not overlap Pratah Muhurta", () => {
  const result = evaluateNavratri(
    "navratri-ghatasthapana",
    createAstronomy({
      month: "chaitra",
      tithiStart: "2026-03-20T03:00:00.000Z",
      tithiEnd: "2026-03-20T04:00:00.000Z",
      muhurtaStart: "2026-03-20T00:45:00.000Z",
      muhurtaEnd: "2026-03-20T01:30:00.000Z",
    })
  );

  assert.equal(result.status, "not-applicable");
});

test("Navratri: remains pending when sunrise is unavailable", () => {
  const result = evaluateNavratri(
    "navratri-ghatasthapana",
    createAstronomy({
      month: "chaitra",
      includeSunrise: false,
    })
  );

  assert.equal(result.status, "pending");
});

test("Navratri: remains pending when tithi interval is unavailable", () => {
  const astronomy = createAstronomy({ month: "chaitra" });

  delete astronomy.specialRuleData.tithiStart;
  delete astronomy.specialRuleData.tithiEnd;

  const result = evaluateNavratri(
    "navratri-ghatasthapana",
    astronomy
  );

  assert.equal(result.status, "pending");
});
