
import test from "node:test";
import assert from "node:assert/strict";

import {
  createAstronomyEngineAdapter,
} from "../../lib/engines/astronomyEngineAdapter.js";

const NINE_PLANETS = [
  "sun",
  "moon",
  "mars",
  "mercury",
  "jupiter",
  "venus",
  "saturn",
  "rahu",
  "ketu",
];

function createInput(requestedData, overrides = {}) {
  const bodies = overrides.bodies ?? ["sun", "moon"];

  return {
    timestampUtc: "2026-12-17T06:00:00.000Z",
    timezone: "Asia/Kolkata",
    ayanamsa: "Lahiri",
    positionType: "geocentric",
    nodeMode: "true",
    bodies,
    requestedData,
    executionScope: {
      module: "selectiveCalculationTest",
      requestedBodies: bodies,
      positionType: "geocentric",
      requiresAllNine: false,
    },
    ...overrides,
  };
}

test(
  "planetaryPositions request calculates and returns all nine planetary positions",
  async () => {
    const adapter = createAstronomyEngineAdapter();

    const result = await adapter.calculate(
      createInput(
  {
    planetaryPositions: true,
  },
  {
    bodies: NINE_PLANETS,
  }
)
    );

    assert.equal(
      result.status,
      "success",
      `Calculation did not qualify: ${(result.errors ?? []).join("; ")}`
    );

    for (const body of NINE_PLANETS) {
      assert.ok(
        result.positions?.[body],
        `${body} position is missing`
      );

      assert.equal(
        result.positions[body].body,
        body,
        `${body} position has an incorrect body identifier`
      );

      assert.ok(
        Number.isFinite(result.positions[body].longitude),
        `${body} longitude is invalid`
      );

      assert.ok(
        Number.isFinite(result.positions[body].siderealLongitude),
        `${body} sidereal longitude is invalid`
      );
    }
  }
);

test(
  "individual Sun position request does not qualify as an all-nine request",
  async () => {
    const adapter = createAstronomyEngineAdapter();

    const result = await adapter.calculate(
      createInput(
        {
          sunPosition: true,
        },
        {
          bodies: ["sun"],
        }
      )
    );

    assert.ok(
      result.positions?.sun,
      "Sun position should be available"
    );

   assert.equal(
  result.positions?.mars,
  null,
  "Mars should remain uncalculated for a Sun-only request"
);
  }
);

test(
  "individual Moon position request does not qualify as an all-nine request",
  async () => {
    const adapter = createAstronomyEngineAdapter();

    const result = await adapter.calculate(
      createInput(
        {
          moonPosition: true,
        },
        {
          bodies: ["moon"],
        }
      )
    );

    assert.ok(
      result.positions?.moon,
      "Moon position should be available"
    );

    assert.equal(
      result.positions?.mars,
      null,
      "Mars should remain uncalculated for a Moon-only request"
    );
  }
);

test(
  "geocentric and topocentric planetary positions use their requested position types",
  async () => {
    const adapter = createAstronomyEngineAdapter();

    const location = {
      latitude: 26.5,
      longitude: 82.6,
      elevation: 100,
    };

    const createPositionInput = (positionType) =>
      createInput(
        {
          planetaryPositions: true,
        },
        {
          location,
          bodies: NINE_PLANETS,
          positionType,
          executionScope: {
            module: "selectiveCalculationTest",
            requestedBodies: NINE_PLANETS,
            positionType,
            requiresAllNine: false,
          },
        }
      );

    const geocentricResult = await adapter.calculate(
      createPositionInput("geocentric")
    );

    const topocentricResult = await adapter.calculate(
      createPositionInput("topocentric")
    );

    assert.equal(
      geocentricResult.status,
      "success",
      `Geocentric calculation failed: ${
        (geocentricResult.errors ?? []).join("; ")
      }`
    );

    assert.equal(
      topocentricResult.status,
      "success",
      `Topocentric calculation failed: ${
        (topocentricResult.errors ?? []).join("; ")
      }`
    );

    for (const body of NINE_PLANETS) {
      assert.ok(
        Number.isFinite(
          geocentricResult.positions?.[body]?.tropicalLongitude
        ),
        `Geocentric ${body} position is invalid`
      );

      assert.ok(
        Number.isFinite(
          topocentricResult.positions?.[body]?.tropicalLongitude
        ),
        `Topocentric ${body} position is invalid`
      );
    }

    const moonGeocentric =
      geocentricResult.positions.moon.tropicalLongitude;

    const moonTopocentric =
      topocentricResult.positions.moon.tropicalLongitude;

    assert.notEqual(
      moonGeocentric,
      moonTopocentric,
      "Moon geocentric and topocentric positions must differ"
    );

    for (const node of ["rahu", "ketu"]) {
      assert.equal(
        geocentricResult.positions[node].tropicalLongitude,
        topocentricResult.positions[node].tropicalLongitude,
        `${node} must remain geocentric in both position modes`
      );
    }
  }
);