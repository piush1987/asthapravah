
import test from 'node:test';
import assert from 'node:assert/strict';

import {
  ENGINE_NAMES,
  normalizeEngineInput,
} from '../../lib/engines/engineContract.js';

import {
  qualifyEngineResult,
} from '../../lib/engines/engineQualification.js';

import {
  createSwissEphemerisEngine,
} from '../../lib/engines/swissEphemerisEngine.js';

import {
  createEphemeraEngine,
} from '../../lib/engines/ephemeraEngine.js';

import {
  createAstronomyEngineAdapter,
} from '../../lib/engines/astronomyEngineAdapter.js';

const LOCATION = {
  latitude: 26.4,
  longitude: 82.5,
  elevation: 100,
};

const CASES = [
  {
    name: 'CASE 1 - March seasonal calculation',
    timestampUtc: '2026-03-20T06:30:00.000Z',
  },
  {
    name: 'CASE 2 - June seasonal calculation',
    timestampUtc: '2026-06-21T06:30:00.000Z',
  },
  {
    name: 'CASE 3 - December seasonal calculation',
    timestampUtc: '2026-12-10T06:30:00.000Z',
  },
];

function createEngines() {
  return [
    createSwissEphemerisEngine({ enabled: true }),
    createEphemeraEngine(),
    createAstronomyEngineAdapter(),
  ];
}

function assertCompleteAstronomicalResult(result, engineName, input) {
  assert.equal(
    result.metadata.engine,
    engineName,
    `${engineName}: incorrect engine identity`
  );

  assert.equal(result.status, 'success');

  const qualification = qualifyEngineResult(result, {
    expectedEngine: engineName,
    requestedInput: input,
  });

  assert.equal(
    qualification.qualified,
    true,
    `${engineName} qualification failed: ${qualification.reasons.join('; ')}`
  );

  for (const body of ['sun', 'moon']) {
    const position = result.positions[body];

    assert.ok(position, `${engineName}: ${body} position missing`);
    assert.ok(Number.isFinite(position.longitude));
    assert.ok(position.longitude >= 0 && position.longitude < 360);
  }

  for (const index of [
  'tithi',
  'karana',
  'nakshatra',
  'pada',
  'yoga',
]) {
    assert.ok(
      Number.isInteger(result.panchangIndices[index]),
      `${engineName}: invalid ${index} index`
    );
  }

  const expectedBoundaryTypes = [
  'tithi',
  'karana',
  'nakshatra',
  'pada',
  'yoga',
];

assert.equal(
  result.events.boundaries.length,
  expectedBoundaryTypes.length,
  `${engineName}: Expected ${expectedBoundaryTypes.length} boundaries, received ${
    result.events.boundaries.length
  }`
);

const actualBoundaryTypes = result.events.boundaries.map(
  (boundary) => boundary.type
);

assert.deepEqual(
  [...actualBoundaryTypes].sort(),
  [...expectedBoundaryTypes].sort(),
  `${engineName}: Missing or unexpected boundary types`
);

for (const boundary of result.events.boundaries) {
  assert.equal(
    boundary.found,
    true,
    `${engineName}: ${boundary.type} boundary not found`
  );

  assert.equal(
    boundary.status,
    'FOUND',
    `${engineName}: ${boundary.type} boundary status invalid`
  );

  assert.ok(
    Number.isFinite(Date.parse(boundary.utc)),
    `${engineName}: ${boundary.type} boundary UTC invalid`
  );

  assert.ok(
    Number.isInteger(boundary.targetIndex),
    `${engineName}: ${boundary.type} targetIndex invalid`
  );

  assert.ok(
    Number.isFinite(boundary.targetAngleDegrees),
    `${engineName}: ${boundary.type} target angle invalid`
  );
}

  for (const event of ['sunrise', 'sunset']) {
    assert.ok(
      Number.isFinite(Date.parse(result.events[event])),
      `${engineName}: ${event} missing`
    );
  }
}

for (const calculationCase of CASES) {
  test(`${calculationCase.name}: all three engines calculate complete Panchang`, async (t) => {
    const input = normalizeEngineInput({
      timestampUtc: calculationCase.timestampUtc,
      timezone: 'Asia/Kolkata',
      location: LOCATION,
      ayanamsa: 'Lahiri',
      monthSystem: 'purnimanta',
      positionType: 'geocentric',
    });

    const engines = createEngines();
    const results = [];

    // Sequential execution is intentional:
    // Swiss native calculations may use shared process-wide settings.


    for (const engine of engines) {
      const result = await engine.calculate(input);

      if (result.status !== 'success') {
        t.diagnostic(
          `${engine.name} STATUS: ${result.status}`
        );

        t.diagnostic(
          `${engine.name} ERRORS: ${JSON.stringify(result.errors, null, 2)}`
        );

        t.diagnostic(
          `${engine.name} WARNINGS: ${JSON.stringify(result.warnings, null, 2)}`
        );

        t.diagnostic(
          `${engine.name} EVENTS: ${JSON.stringify(result.events, null, 2)}`
        );

        t.diagnostic(
          `${engine.name} BOUNDARIES: ${JSON.stringify(result.events?.boundaries, null, 2)}`
        );

        t.diagnostic(
          `${engine.name} INDICES: ${JSON.stringify(result.panchangIndices, null, 2)}`
        );
      }

      assertCompleteAstronomicalResult(
        result,
        engine.name,
        input
      );

      results.push(result);

      t.diagnostic(
        `${engine.name}: SUCCESS; ` +
        `Tithi=${result.panchangIndices.tithi}, ` +
        `Karana=${result.panchangIndices.karana}, ` +
        `Nakshatra=${result.panchangIndices.nakshatra}, ` +
        `Yoga=${result.panchangIndices.yoga}`
      );

      // Display all five boundary records for this engine.
      for (const boundary of result.events.boundaries) {
        t.diagnostic(
          `${engine.name} ${boundary.type}: ` +
          JSON.stringify({
            currentIndex: boundary.currentIndex,
            targetIndex: boundary.targetIndex,
            targetAngleDegrees: boundary.targetAngleDegrees,
            utc: boundary.utc,
          })
        );
      }
    }

    // Verify the expected engine execution order.
    assert.deepEqual(
      results.map((result) => result.metadata.engine),
      [
        ENGINE_NAMES.SWISS,
        ENGINE_NAMES.EPHEMERA,
        ENGINE_NAMES.ASTRONOMY,
      ]
    );

  });
}
