
import test from "node:test";
import assert from "node:assert/strict";

import {
  createAstronomyProviderRegistry,
} from "../../lib/astronomy/astronomyProviderRegistry.js";

import {
  createAstronomyOrchestrator,
} from "../../lib/astronomy/astronomyOrchestrator.js";

import {
  createAstronomyService,
} from "../../lib/astronomy/astronomyService.js";

import {
  createEmptyAstronomyResult,
  ASTRONOMY_STATUS,
  CALCULATION_PROFILES,
} from "../../lib/astronomy/astronomyContract.js";

import {
  createNakshatraEngine,
} from "../../lib/astronomy/nakshatraEngine.js";

const TEST_TIMESTAMP = "2026-12-16T06:00:00.000Z";
const DAY_MS = 24 * 60 * 60 * 1000;

const EXPECTED_SWISS_TO_EPHEMERA = [
  "swiss-ephemeris",
  "ephemera",
];

const EXPECTED_FULL_FALLBACK = [
  "swiss-ephemeris",
  "ephemera",
  "astronomy-engine",
];

function createSuccessfulProviderResult(engine, request) {
  const result = createEmptyAstronomyResult({
    engine,
    request,
  });

  result.status = ASTRONOMY_STATUS.SUCCESS;

  result.ayanamsa = {
    system: "Lahiri",
    degrees: 24,
  };

  result.positions = {};

  const elapsedDays =
    (Date.parse(request.timestampUtc) -
      Date.parse(TEST_TIMESTAMP)) /
    DAY_MS;

  for (const body of request.requestedBodies) {
    const longitude =
      body === "sun"
        ? 100
        : (45 + elapsedDays * 13.2) % 360;

    result.positions[body] = {
      longitude,
      latitude: 0,
      siderealLongitude: longitude,
      coordinateSystem: "sidereal",
      reference: "Lahiri",
      positionType: request.positionType,
    };
  }

  result.errors = [];

  return result;
}

function createFallbackTestEngine({
  failEphemera = false,
} = {}) {
  const registry = createAstronomyProviderRegistry();
  const attempts = [];

  const capabilities = {
    profiles: [CALCULATION_PROFILES.PANCHANG],
    positionTypes: ["geocentric"],
    bodies: ["sun", "moon"],
  };

  registry.register({
    name: "swiss-ephemeris",
    role: "production",
    priority: 1,
    enabled: true,
    capabilities,

    async calculate(request) {
      attempts.push({
        engine: "swiss-ephemeris",
        timestampUtc: request.timestampUtc,
      });

      throw new Error("Simulated Swiss Ephemeris failure");
    },
  });

  registry.register({
    name: "ephemera",
    role: "production",
    priority: 2,
    enabled: true,
    capabilities,

    async calculate(request) {
      attempts.push({
        engine: "ephemera",
        timestampUtc: request.timestampUtc,
      });

      if (failEphemera) {
        throw new Error("Simulated Ephemera failure");
      }

      return createSuccessfulProviderResult(
        "ephemera",
        request
      );
    },
  });

  registry.register({
    name: "astronomy-engine",
    role: "production",
    priority: 3,
    enabled: true,
    capabilities,

    async calculate(request) {
      attempts.push({
        engine: "astronomy-engine",
        timestampUtc: request.timestampUtc,
      });

      return createSuccessfulProviderResult(
        "astronomy-engine",
        request
      );
    },
  });

  const orchestrator = createAstronomyOrchestrator({
    registry,
  });

  const service = createAstronomyService({
    orchestrator,
  });

  const engine = createNakshatraEngine({
    service,
  });

  return {
    engine,
    attempts,
  };
}


function assertFallbackWasUsed(
  attempts,
  calculationName,
  expectedSequence
) {
  assert.ok(
    attempts.length >= expectedSequence.length,
    `${calculationName}: expected fallback attempts must be recorded`
  );

  const attemptsByTimestamp = new Map();

  for (const attempt of attempts) {
    assert.ok(
      attempt.timestampUtc,
      `${calculationName}: every attempt must have a timestamp`
    );

    if (!attemptsByTimestamp.has(attempt.timestampUtc)) {
      attemptsByTimestamp.set(attempt.timestampUtc, {});
    }

    const counts = attemptsByTimestamp.get(
      attempt.timestampUtc
    );

    counts[attempt.engine] =
      (counts[attempt.engine] || 0) + 1;
  }

  assert.ok(
    attemptsByTimestamp.size > 0,
    `${calculationName}: provider attempts must be recorded`
  );

  for (const [timestampUtc, counts] of attemptsByTimestamp) {
    for (const provider of Object.keys(counts)) {
      assert.ok(
        expectedSequence.includes(provider),
        `${calculationName}: unexpected provider ${provider} at ${timestampUtc}`
      );
    }

    const expectedCount = counts[expectedSequence[0]] || 0;

    assert.ok(
      expectedCount > 0,
      `${calculationName}: first provider must be attempted at ${timestampUtc}`
    );

    for (const provider of expectedSequence) {
      assert.equal(
        counts[provider] || 0,
        expectedCount,
        `${calculationName}: provider ${provider} attempt count must match at ${timestampUtc}`
      );
    }
  }
}

function assertNakshatraResult(result, expectedEngine) {
  assert.ok(
    result,
    "Nakshatra result must be returned"
  );

  assert.equal(
    result.selectedEngine,
    expectedEngine,
    `Nakshatra calculation must use ${expectedEngine}`
  );

  assert.ok(
    Number.isInteger(result.nakshatraIndex) &&
      result.nakshatraIndex >= 0 &&
      result.nakshatraIndex <= 26,
    "Nakshatra index must be between 0 and 26"
  );

  assert.ok(
    Number.isInteger(result.pada) &&
      result.pada >= 1 &&
      result.pada <= 4,
    "Pada must be between 1 and 4"
  );

  assert.ok(
    result.nextPadaTransition?.utc,
    "Next Pada transition must be returned"
  );

  assert.ok(
    result.nextNakshatraTransition?.utc,
    "Next Nakshatra transition must be returned"
  );
}

function assertYogaKaranaResult(result, expectedEngine) {
  assert.ok(
    result,
    "Yoga and Karana result must be returned"
  );

  assert.equal(
    result.selectedEngine,
    expectedEngine,
    `Yoga and Karana calculation must use ${expectedEngine}`
  );

  assert.ok(
    Number.isInteger(result.yoga?.index) &&
      result.yoga.index >= 0 &&
      result.yoga.index <= 26,
    "Yoga index must be between 0 and 26"
  );

  assert.ok(
    result.yoga?.name,
    "Yoga name must be returned"
  );

  assert.ok(
    result.yoga?.nextTransition?.utc,
    "Next Yoga transition must be returned"
  );

  assert.ok(
    Number.isInteger(result.karana?.index) &&
      result.karana.index >= 0 &&
      result.karana.index <= 59,
    "Karana index must be between 0 and 59"
  );

  assert.ok(
    result.karana?.name,
    "Karana name must be returned"
  );

  assert.ok(
    result.karana?.nextTransition?.utc,
    "Next Karana transition must be returned"
  );
}

test(
  "Nakshatra calculation falls back to Ephemera when Swiss Ephemeris fails",
  async () => {
    const { engine, attempts } = createFallbackTestEngine();

    const result = await engine.getNakshatraAt(
      new Date(TEST_TIMESTAMP),
      "Asia/Kolkata"
    );

    assertNakshatraResult(result, "ephemera");

    assertFallbackWasUsed(
      attempts,
      "Nakshatra calculation",
      EXPECTED_SWISS_TO_EPHEMERA
    );
  }
);

test(
  "Yoga and Karana calculation falls back to Ephemera when Swiss Ephemeris fails",
  async () => {
    const { engine, attempts } = createFallbackTestEngine();

    const result = await engine.getYogaKaranaAt(
      new Date(TEST_TIMESTAMP),
      "Asia/Kolkata"
    );

    assertYogaKaranaResult(result, "ephemera");

    assertFallbackWasUsed(
      attempts,
      "Yoga and Karana calculation",
      EXPECTED_SWISS_TO_EPHEMERA
    );
  }
);

test(
  "Nakshatra calculation falls back to Astronomy Engine when Swiss Ephemeris and Ephemera fail",
  async () => {
    const { engine, attempts } = createFallbackTestEngine({
      failEphemera: true,
    });

    const result = await engine.getNakshatraAt(
      new Date(TEST_TIMESTAMP),
      "Asia/Kolkata"
    );

    assertNakshatraResult(result, "astronomy-engine");

    assertFallbackWasUsed(
      attempts,
      "Nakshatra calculation",
      EXPECTED_FULL_FALLBACK
    );
  }
);

test(
  "Yoga and Karana calculation falls back to Astronomy Engine when Swiss Ephemeris and Ephemera fail",
  async () => {
    const { engine, attempts } = createFallbackTestEngine({
      failEphemera: true,
    });

    const result = await engine.getYogaKaranaAt(
      new Date(TEST_TIMESTAMP),
      "Asia/Kolkata"
    );

    assertYogaKaranaResult(result, "astronomy-engine");

    assertFallbackWasUsed(
      attempts,
      "Yoga and Karana calculation",
      EXPECTED_FULL_FALLBACK
    );
  }
);
