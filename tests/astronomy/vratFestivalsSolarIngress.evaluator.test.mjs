
import test from "node:test";
import assert from "node:assert/strict";

import {
  evaluateSpecialRule,
} from "../../lib/astronomy/specialRules/SpecialRuleEvaluator.js";

test(
  "Solar ingress evaluator diagnoses the actual Shared Panchang payload",
  () => {
    const astronomy = {
      specialRuleData: {
        solarIngress: {
          status: "FOUND",
          utc: "2027-01-14T15:40:25.555Z",
          localDate: "2027-01-14",
          localTime: "21:10:25",
          localDateTime: "2027-01-14 21:10:25",
          timeZone: "Asia/Kolkata",
          fromSignIndex: 8,
          toSignIndex: 9,
          targetLongitudeDegrees: 270,
          coordinateSystem: "geocentric-sidereal",
          reference: "Lahiri",
          source: "Swiss Ephemeris",
          accuracyToleranceMs: 1000,
          reason: null,
        },

        ingressTime: {
          status: "FOUND",
          utc: "2027-01-14T15:40:25.555Z",
          localDate: "2027-01-14",
          localTime: "21:10:25",
          timeZone: "Asia/Kolkata",
          reason: null,
        },
      },
    };

    const rule = {
      id: "makar-sankranti-ingress",
      type: "solar-ingress",
      sign: "capricorn",
      requires: [
        "solarIngress",
        "ingressTime",
      ],
    };

    const result = evaluateSpecialRule({
      rule,
      astronomy,
      date: "2027-01-14",
      timezone: "Asia/Kolkata",
    });

    console.log(
      "\n========== SOLAR INGRESS EVALUATOR RESULT =========="
    );
    console.dir(result, { depth: null });

    assert.equal(result.status, "pending");

    assert.equal(
      result.reason,
      "REQUIRED_DATA_NOT_AVAILABLE"
    );

    assert.deepEqual(
      result.missing,
      ["solarIngress"]
    );
  }
);
