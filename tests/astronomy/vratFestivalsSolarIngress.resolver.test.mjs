
import test from "node:test";
import assert from "node:assert/strict";

import {
  createCommonAstronomy,
} from "../../lib/astronomy/createCommonAstronomy.js";

import {
  getAstronomyModuleRequirements,
} from "../../lib/astronomy/astronomyModuleRequirements.js";

import {
  resolveUnifiedObservances,
} from "../../lib/astronomy/UnifiedPanchangObservanceResolver.js";

import {
  VRAT_FESTIVAL_MASTER,
} from "../../data/vratFestivals.js";

const TEST_DATE = "2027-01-14";
const MODULE_NAME = "vratFestivals";
const TIMEZONE = "Asia/Kolkata";
const MONTH_SYSTEM = "purnimanta";

const LOCATION = {
  name: "Ambedkar Nagar, Uttar Pradesh, India",
  latitude: 26.4295,
  longitude: 82.5403,
  elevation: 100,
  timezone: TIMEZONE,
};

function toRequirementMap(value) {
  if (Array.isArray(value)) {
    return Object.fromEntries(
      value.map((name) => [name, true])
    );
  }

  if (value && typeof value === "object") {
    return { ...value };
  }

  return {};
}

test(
  "TRACE: Shared Panchang Solar Ingress into Vrat/Festivals Resolver",
  async () => {
    const requirements =
      getAstronomyModuleRequirements(MODULE_NAME);

    const commonAstronomy = createCommonAstronomy();

    const panchangResult =
      await commonAstronomy.calculateSharedPanchang(
        TEST_DATE,
        LOCATION,
        {
          timezone: TIMEZONE,
          monthSystem: MONTH_SYSTEM,
          moduleName: MODULE_NAME,

          requestedBodies:
            requirements.astronomy.requiredBodies,

          requestedData: toRequirementMap(
            requirements.astronomy.requiredData
          ),

          requestedRules: toRequirementMap(
            requirements.rules.requiredData
          ),
        }
      );

    assert.equal(panchangResult.date, TEST_DATE);

    assert.equal(
      panchangResult.specialRuleData?.solarIngress?.status,
      "FOUND",
      "Shared Panchang did not return Solar Ingress"
    );

    assert.equal(
      panchangResult.specialRuleData?.ingressTime?.status,
      "FOUND",
      "Shared Panchang did not return Ingress Time"
    );

    console.log(
      "\n========== 1. SHARED PANCHANG SOLAR INGRESS =========="
    );

    console.dir(
      {
        selectedEngine:
          panchangResult.calculation.selectedEngine,

        rootSolarIngress:
          panchangResult.solarIngress ?? null,

        specialRuleDataSolarIngress:
          panchangResult.specialRuleData.solarIngress,

        specialRuleDataIngressTime:
          panchangResult.specialRuleData.ingressTime,
      },
      { depth: null }
    );

    console.log(
      "\n========== 2. ACTUAL RESOLVER CALL =========="
    );

    const resolved = resolveUnifiedObservances({
      date: TEST_DATE,
      timezone: TIMEZONE,
      location: LOCATION,
      monthSystem: MONTH_SYSTEM,

      // Pass the exact Shared Panchang result.
      astronomy: panchangResult,

      // Use the actual master catalog.
      metadata: VRAT_FESTIVAL_MASTER,
    });

    assert.ok(
      Array.isArray(resolved),
      "Resolver did not return an array"
    );

    const makarSankranti = resolved.find(
      (event) => event.id === "makara-sankranti"
    );

    console.log(
      "\n========== 3. MAKARA SANKRANTI RESOLVER RESULT =========="
    );

    console.dir(
      {
        totalResolvedEvents: resolved.length,

        makarSankrantiFound: Boolean(makarSankranti),

        event: makarSankranti
          ? {
              id: makarSankranti.id,
              date: makarSankranti.date,
              dateBasis: makarSankranti.dateBasis,
              matchedBy: makarSankranti.matchedBy,
              specialRuleRequired:
                makarSankranti.specialRuleRequired,
              calculationStatus:
                makarSankranti.calculationStatus,
              calculationReason:
                makarSankranti.calculationReason,
              specialRuleResult:
                makarSankranti.specialRuleResult,
            }
          : null,
      },
      { depth: null }
    );

    assert.ok(
      makarSankranti,
      [
        "Makara Sankranti was not returned by the actual Resolver.",
        "Shared Panchang has FOUND Solar Ingress,",
        "but the Resolver did not produce the expected event.",
      ].join(" ")
    );

    console.log(
      "\n========== RESOLVER SOLAR INGRESS TRACE PASSED =========="
    );
  }
);
