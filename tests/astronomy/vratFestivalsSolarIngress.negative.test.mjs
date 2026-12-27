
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

async function getSharedPanchangResult() {
  const requirements =
    getAstronomyModuleRequirements(MODULE_NAME);

  const commonAstronomy = createCommonAstronomy();

  return commonAstronomy.calculateSharedPanchang(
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
}

function resolveMakarSankranti(astronomy) {
  const resolved = resolveUnifiedObservances({
    date: TEST_DATE,
    timezone: TIMEZONE,
    location: LOCATION,
    monthSystem: MONTH_SYSTEM,
    astronomy,
    metadata: VRAT_FESTIVAL_MASTER,
  });

  assert.ok(
    Array.isArray(resolved),
    "Resolver did not return an array"
  );

  return resolved.find(
    (event) => event.id === "makara-sankranti"
  );
}

function assertNotConfirmed(event, scenario) {
  assert.notEqual(
    event?.calculationStatus,
    "confirmed",
    `${scenario}: Makara Sankranti must not be confirmed`
  );
}

// --------------------------------------------------
// Negative Test 1:
// Solar Ingress data is missing.
// --------------------------------------------------

test(
  "NEGATIVE: Makara Sankranti must not be confirmed when Solar Ingress is missing",
  async () => {
    const original =
      await getSharedPanchangResult();

    assert.equal(
      original.specialRuleData?.solarIngress?.status,
      "FOUND",
      "Test precondition failed: original Solar Ingress is unavailable"
    );

    const astronomy = structuredClone(original);

    // Remove both possible Solar Ingress locations.
    delete astronomy.solarIngress;
    delete astronomy.specialRuleData.solarIngress;

    const event =
      resolveMakarSankranti(astronomy);

    console.dir(
      {
        scenario: "SOLAR_INGRESS_MISSING",
        solarIngress:
          astronomy.specialRuleData?.solarIngress ?? null,
        ingressTime:
          astronomy.specialRuleData?.ingressTime ?? null,
        event: event ?? null,
      },
      { depth: null }
    );

    assertNotConfirmed(
      event,
      "Solar Ingress missing"
    );
  }
);

// --------------------------------------------------
// Negative Test 2:
// Solar Ingress is available but sign is wrong.
// --------------------------------------------------

test(
  "NEGATIVE: Makara Sankranti must not be confirmed for a non-Capricorn ingress",
  async () => {
    const original =
      await getSharedPanchangResult();

    assert.equal(
      original.specialRuleData?.solarIngress?.status,
      "FOUND",
      "Test precondition failed: original Solar Ingress is unavailable"
    );

    const astronomy = structuredClone(original);

    const wrongIngress = {
      ...astronomy.specialRuleData.solarIngress,

      // Capricorn is index 9.
      // Sagittarius is index 8.
      toSignIndex: 8,
      sign: "sagittarius",
    };

    astronomy.specialRuleData.solarIngress =
      wrongIngress;

    // Keep the root-level value consistent if present.
    if (astronomy.solarIngress) {
      astronomy.solarIngress = {
        ...astronomy.solarIngress,
        toSignIndex: 8,
        sign: "sagittarius",
      };
    }

    const event =
      resolveMakarSankranti(astronomy);

    console.dir(
      {
        scenario: "WRONG_SOLAR_INGRESS_SIGN",
        suppliedSign:
          astronomy.specialRuleData.solarIngress.sign,
        suppliedSignIndex:
          astronomy.specialRuleData.solarIngress.toSignIndex,
        event: event ?? null,
      },
      { depth: null }
    );

    assertNotConfirmed(
      event,
      "Wrong Solar Ingress sign"
    );
  }
);



// --------------------------------------------------
// Negative Test 3:
// Solar Ingress sign and sign index conflict.
// --------------------------------------------------

test(
  "NEGATIVE: Conflicting Solar Ingress sign and index must not confirm Makara Sankranti",
  async () => {
    const original =
      await getSharedPanchangResult();

    assert.equal(
      original.specialRuleData?.solarIngress?.status,
      "FOUND",
      "Test precondition failed: original Solar Ingress is unavailable"
    );

    const astronomy = structuredClone(original);

    // Deliberately contradictory values:
    // sign says Capricorn (index 9),
    // toSignIndex says Sagittarius (index 8).
    astronomy.specialRuleData.solarIngress = {
      ...astronomy.specialRuleData.solarIngress,
      sign: "capricorn",
      toSignIndex: 8,
    };

    if (astronomy.solarIngress) {
      astronomy.solarIngress = {
        ...astronomy.solarIngress,
        sign: "capricorn",
        toSignIndex: 8,
      };
    }

    const event =
      resolveMakarSankranti(astronomy);

    console.dir(
      {
        scenario: "CONFLICTING_SOLAR_INGRESS_DATA",
        suppliedSign:
          astronomy.specialRuleData.solarIngress.sign,
        suppliedSignIndex:
          astronomy.specialRuleData.solarIngress.toSignIndex,
        event: event ?? null,
      },
      { depth: null }
    );

    assertNotConfirmed(
      event,
      "Conflicting Solar Ingress sign and index"
    );
  }
);
