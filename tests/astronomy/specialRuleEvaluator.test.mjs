
import test from "node:test";
import assert from "node:assert/strict";

import {
  evaluateSpecialRule,
  evaluateSpecialRules,
  createSpecialRuleEvaluator,
} from "../../lib/astronomy/specialRules/SpecialRuleEvaluator.js";

test("returns pending when astronomy data is unavailable", () => {
  const result = evaluateSpecialRule({
    rule: {
      id: "test-vrat",
      type: "night-vrat",
      dateBasis: "nishitha",
    },
    astronomy: null,
    date: "2026-12-17",
  });

  assert.equal(result.status, "pending");
  assert.equal(result.reason, "ASTRONOMY_RESULT_NOT_AVAILABLE");
});

test("returns pending when required tithi boundaries are missing", () => {
  const result = evaluateSpecialRule({
    rule: {
      id: "test-mahashivratri",
      type: "night-vrat",
      tithi: 29,
      paksha: "krishna",
      dateBasis: "nishitha",
      requires: [
        "sunset",
        "nishithaMuhurta",
        "tithiStart",
        "tithiEnd",
      ],
    },
    astronomy: {
      tithi: {
        index: 29,
        paksha: "krishna",
      },
      events: {
        sunset: {
          status: "FOUND",
          utc: "2026-12-17T12:00:00.000Z",
        },
      },
    },
    date: "2026-12-17",
  });

  assert.equal(result.status, "pending");
  assert.equal(result.reason, "REQUIRED_DATA_NOT_AVAILABLE");
  assert.ok(result.missing.includes("tithiStart"));
  assert.ok(result.missing.includes("tithiEnd"));
});

test("rejects a rule when the tithi does not match", () => {
  const result = evaluateSpecialRule({
    rule: {
      id: "test-ekadashi",
      type: "ekadashi-special",
      tithi: 10,
      paksha: "shukla",
      dateBasis: "local-sunrise",
    },
    astronomy: {
      tithi: {
        index: 9,
        paksha: "shukla",
      },
    },
    date: "2026-12-17",
  });

  assert.equal(result.status, "not-applicable");
  assert.equal(result.reason, "TITHI_DOES_NOT_MATCH");
});

test("rejects a rule when paksha does not match", () => {
  const result = evaluateSpecialRule({
    rule: {
      id: "test-vrat",
      type: "night-vrat",
      tithi: 29,
      paksha: "krishna",
      dateBasis: "nishitha",
    },
    astronomy: {
      tithi: {
        index: 29,
        paksha: "shukla",
      },
    },
    date: "2026-12-17",
  });

  assert.equal(result.status, "not-applicable");
  assert.equal(result.reason, "PAKSHA_DOES_NOT_MATCH");
});

test("returns unsupported for an unknown rule type", () => {
  const result = evaluateSpecialRule({
    rule: {
      id: "unknown-rule",
      type: "unknown-rule-type",
    },
    astronomy: {},
    date: "2026-12-17",
  });

  assert.equal(result.status, "unsupported");
  assert.equal(result.reason, "UNSUPPORTED_SPECIAL_RULE_TYPE");
});

test("returns pending when required sunrise is unavailable", () => {
  const result = evaluateSpecialRule({
    rule: {
      id: "test-ekadashi",
      type: "ekadashi-special",
      tithi: 10,
      paksha: "shukla",
      dateBasis: "local-sunrise",
      requires: ["sunrise"],
    },
    astronomy: {
      tithi: {
        index: 10,
        paksha: "shukla",
      },
      events: {},
    },
    date: "2026-12-17",
  });

  assert.equal(result.status, "pending");
  assert.equal(result.reason, "REQUIRED_DATA_NOT_AVAILABLE");
  assert.ok(result.missing.includes("sunrise"));
});

test("evaluates multiple rules independently", () => {
  const results = evaluateSpecialRules({
    rules: [
      {
        id: "matching-rule",
        type: "night-vrat",
        tithi: 29,
        paksha: "krishna",
        dateBasis: "nishitha",
      },
      {
        id: "non-matching-rule",
        type: "night-vrat",
        tithi: 10,
        paksha: "shukla",
        dateBasis: "nishitha",
      },
    ],
    astronomy: {
      tithi: {
        index: 29,
        paksha: "krishna",
      },
    },
    date: "2026-12-17",
  });

  assert.equal(results.length, 2);
  assert.equal(results[0].ruleId, "matching-rule");
  assert.equal(results[0].status, "pending");
  assert.equal(results[1].ruleId, "non-matching-rule");
  assert.equal(results[1].status, "not-applicable");
});

test("creates an evaluator with a default timezone", () => {
  const evaluator = createSpecialRuleEvaluator({
    timezone: "Asia/Kolkata",
  });

  assert.equal(typeof evaluator.evaluate, "function");
  assert.equal(typeof evaluator.evaluateMany, "function");
});


test("does not confirm solar ingress without an actual ingress sign", () => {
  const result = evaluateSpecialRule({
    rule: {
      id: "makar-sankranti-ingress",
      type: "solar-ingress",
      sign: "capricorn",
      dateBasis: "exact-ingress",
      requires: ["solarIngress", "ingressTime"],
    },
    astronomy: {
      specialRuleData: {
        solarIngress: {
          status: "FOUND",
        },
        ingressTime: {
          status: "FOUND",
          utc: "2026-12-17T10:00:00.000Z",
        },
      },
    },
    date: "2026-12-17",
  });

  assert.equal(result.status, "pending");
  assert.equal(result.reason, "REQUIRED_DATA_NOT_AVAILABLE");
});

test("does not confirm solar ingress when the actual sign differs", () => {
  const result = evaluateSpecialRule({
    rule: {
      id: "makar-sankranti-ingress",
      type: "solar-ingress",
      sign: "capricorn",
      dateBasis: "exact-ingress",
      requires: ["solarIngress", "ingressTime"],
    },
    astronomy: {
      specialRuleData: {
        solarIngress: {
          sign: "sagittarius",
        },
        ingressTime: {
          status: "FOUND",
          utc: "2026-12-17T10:00:00.000Z",
        },
      },
    },
    date: "2026-12-17",
  });

  assert.equal(result.status, "not-applicable");
  assert.equal(
    result.reason,
    "SOLAR_INGRESS_SIGN_DOES_NOT_MATCH"
  );
});

test("does not confirm Parana without all next-Dwadashi validations", () => {
  const result = evaluateSpecialRule({
    rule: {
      id: "ekadashi-parana",
      type: "parana",
      resolve: "next-dwadashi-after-sunrise",
      requires: [
        "tithiStart",
        "tithiEnd",
        "sunrise",
      ],
    },
    astronomy: {
      events: {
        sunrise: {
          status: "FOUND",
          utc: "2026-12-17T01:00:00.000Z",
        },
      },
      specialRuleData: {
        tithiStart: {
          status: "FOUND",
          utc: "2026-12-16T20:00:00.000Z",
        },
        tithiEnd: {
          status: "FOUND",
          utc: "2026-12-17T18:00:00.000Z",
        },
        paranaWindow: {
          status: "FOUND",
          basis: "next-dwadashi-after-sunrise",
          startUtc: "2026-12-17T02:00:00.000Z",
          endUtc: "2026-12-17T04:00:00.000Z",
          validation: {
            nextDwadashiConfirmed: true,
          },
        },
      },
    },
    date: "2026-12-17",
  });

  assert.equal(result.status, "pending");
  assert.equal(
    result.reason,
    "PARANA_RULE_VALIDATION_INCOMPLETE"
  );

  assert.ok(
    result.missingValidations.includes(
      "dwadashiPresentAtSunrise"
    )
  );
});

test("does not accept an invalid or reversed tithi interval", () => {
  const result = evaluateSpecialRule({
    rule: {
      id: "test-sunrise-vrat",
      type: "ekadashi-special",
      tithi: 10,
      paksha: "shukla",
      dateBasis: "local-sunrise",
      requires: ["tithiStart", "tithiEnd", "sunrise"],
    },
    astronomy: {
      tithi: {
        index: 10,
        paksha: "shukla",
      },
      events: {
        sunrise: {
          status: "FOUND",
          utc: "2026-12-17T01:00:00.000Z",
        },
      },
      specialRuleData: {
        tithiStart: {
          status: "FOUND",
          utc: "2026-12-17T03:00:00.000Z",
        },
        tithiEnd: {
          status: "FOUND",
          utc: "2026-12-17T02:00:00.000Z",
        },
      },
    },
    date: "2026-12-17",
  });

  assert.equal(result.status, "pending");
  assert.equal(
    result.reason,
    "VALID_TITHI_INTERVAL_NOT_AVAILABLE"
  );
});

test("does not confirm a tithi at sunrise when sunrise is on another local date", () => {
  const result = evaluateSpecialRule({
    rule: {
      id: "test-sunrise-vrat",
      type: "ekadashi-special",
      tithi: 10,
      paksha: "shukla",
      dateBasis: "local-sunrise",
      requires: ["tithiStart", "tithiEnd", "sunrise"],
    },
    astronomy: {
      tithi: {
        index: 10,
        paksha: "shukla",
      },
      events: {
        sunrise: {
          status: "FOUND",
          utc: "2026-12-16T01:00:00.000Z",
        },
      },
      specialRuleData: {
        tithiStart: {
          status: "FOUND",
          utc: "2026-12-16T00:00:00.000Z",
        },
        tithiEnd: {
          status: "FOUND",
          utc: "2026-12-17T02:00:00.000Z",
        },
      },
    },
    date: "2026-12-17",
  });

  assert.equal(result.status, "not-applicable");
  assert.equal(
    result.reason,
    "REQUIRED_INSTANT_IS_ON_DIFFERENT_LOCAL_DATE"
  );
});


test("moonrise-vrat confirms tithi at actual moonrise", () => {
  const result = evaluateSpecialRule({
    rule: {
      id: "test-moonrise",
      type: "moonrise-vrat",
      tithi: 29,
      paksha: "krishna",
    },
    astronomy: {
      tithi: {
        index: 29,
        paksha: "krishna",
      },
      events: {
        moonrise: {
          status: "FOUND",
          utc: "2026-12-17T18:00:00.000Z",
        },
      },
      specialRuleData: {
        tithiStart: {
          status: "FOUND",
          utc: "2026-12-17T17:00:00.000Z",
        },
        tithiEnd: {
          status: "FOUND",
          utc: "2026-12-17T23:00:00.000Z",
        },
      },
    },
    date: "2026-12-17",
    timezone: "UTC",
  });

  assert.equal(result.status, "confirmed");
  assert.equal(
    result.reason,
    "TITHI_PRESENT_AT_REQUIRED_INSTANT"
  );
});

test("moonrise-vrat returns pending when moonrise is unavailable", () => {
  const result = evaluateSpecialRule({
    rule: {
      id: "test-moonrise",
      type: "moonrise-vrat",
      tithi: 29,
      paksha: "krishna",
    },
    astronomy: {
      tithi: {
        index: 29,
        paksha: "krishna",
      },
      events: {},
    },
    date: "2026-12-17",
    timezone: "UTC",
  });

  assert.equal(result.status, "pending");
  assert.equal(result.reason, "MOONRISE_NOT_AVAILABLE");
});

test("night-vrat evaluates tithi during Nishitha Muhurta", () => {
  const result = evaluateSpecialRule({
    rule: {
      id: "test-night-vrat",
      type: "night-vrat",
      tithi: 29,
      paksha: "krishna",
    },
    astronomy: {
      tithi: {
        index: 29,
        paksha: "krishna",
      },
      specialRuleData: {
        tithiStart: {
          status: "FOUND",
          utc: "2026-12-17T22:00:00.000Z",
        },
        tithiEnd: {
          status: "FOUND",
          utc: "2026-12-18T02:00:00.000Z",
        },
        nishithaMuhurta: {
          status: "FOUND",
          startUtc: "2026-12-17T23:00:00.000Z",
          endUtc: "2026-12-18T00:00:00.000Z",
        },
      },
    },
    date: "2026-12-17",
    timezone: "UTC",
  });

  assert.equal(result.status, "confirmed");
  assert.equal(
    result.reason,
    "TITHI_OVERLAPS_REQUIRED_PERIOD"
  );
});

test("night-vrat returns pending when Nishitha Muhurta is unavailable", () => {
  const result = evaluateSpecialRule({
    rule: {
      id: "test-night-vrat",
      type: "night-vrat",
      tithi: 29,
      paksha: "krishna",
    },
    astronomy: {
      tithi: {
        index: 29,
        paksha: "krishna",
      },
    },
    date: "2026-12-17",
    timezone: "UTC",
  });

  assert.equal(result.status, "pending");
  assert.equal(
    result.reason,
    "NISHITHA_MUHURTA_NOT_AVAILABLE"
  );
});

test("night-vrat does not confirm tithi existing only after selected date", () => {
  const result = evaluateSpecialRule({
    rule: {
      id: "test-night-boundary",
      type: "night-vrat",
      tithi: 29,
      paksha: "krishna",
    },
    astronomy: {
      tithi: {
        index: 29,
        paksha: "krishna",
      },
      specialRuleData: {
        tithiStart: {
          status: "FOUND",
          utc: "2026-12-18T00:10:00.000Z",
        },
        tithiEnd: {
          status: "FOUND",
          utc: "2026-12-18T01:00:00.000Z",
        },
        nishithaMuhurta: {
          status: "FOUND",
          startUtc: "2026-12-17T23:30:00.000Z",
          endUtc: "2026-12-18T00:30:00.000Z",
        },
      },
    },
    date: "2026-12-17",
    timezone: "UTC",
  });

  assert.equal(result.status, "not-applicable");
  assert.equal(
    result.reason,
    "TITHI_DOES_NOT_OVERLAP_REQUIRED_PERIOD"
  );
});

test("sunset-tithi-and-bhadra remains pending when Bhadra ends next day", () => {
  const result = evaluateSpecialRule({
    rule: {
      id: "test-bhadra",
      type: "sunset-tithi-and-bhadra",
      tithi: 29,
      paksha: "krishna",
    },
    astronomy: {
      tithi: {
        index: 29,
        paksha: "krishna",
      },
      events: {
        sunset: {
          status: "FOUND",
          utc: "2026-12-17T18:00:00.000Z",
        },
      },
      specialRuleData: {
        tithiStart: {
          status: "FOUND",
          utc: "2026-12-17T17:00:00.000Z",
        },
        tithiEnd: {
          status: "FOUND",
          utc: "2026-12-18T02:00:00.000Z",
        },
        bhadraStart: {
          status: "FOUND",
          utc: "2026-12-17T17:00:00.000Z",
        },
        bhadraEnd: {
          status: "FOUND",
          utc: "2026-12-18T00:30:00.000Z",
        },
      },
    },
    date: "2026-12-17",
    timezone: "UTC",
  });

  assert.equal(result.status, "pending");
  assert.equal(
    result.reason,
    "BHADRA_END_ON_NEXT_LOCAL_DATE_REQUIRES_NEXT_DATE_TITHI_DATA"
  );
});

test("multi-day solar festival is not falsely confirmed without sequence evaluator", () => {
  const result = evaluateSpecialRule({
    rule: {
      id: "test-multi-day",
      type: "multi-day-solar-festival",
    },
    astronomy: {},
    date: "2026-12-17",
    timezone: "UTC",
  });

  assert.equal(result.status, "unsupported");
  assert.equal(
    result.reason,
    "MULTI_DAY_SEQUENCE_REQUIRES_SEQUENCE_EVALUATOR"
  );
});
