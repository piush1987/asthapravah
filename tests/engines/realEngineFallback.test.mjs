
import test from 'node:test';
import assert from 'node:assert/strict';

import {
  ENGINE_NAMES,
} from '../../lib/engines/engineContract.js';

import {
  createEngineOrchestrator,
} from '../../lib/engines/engineOrchestrator.js';

import {
  createSwissEphemerisEngine,
} from '../../lib/engines/swissEphemerisEngine.js';

import {
  createEphemeraEngine,
} from '../../lib/engines/ephemeraEngine.js';

import {
  createAstronomyEngineAdapter,
} from '../../lib/engines/astronomyEngineAdapter.js';

const INPUT = {
  timestampUtc: '2026-12-10T06:30:00.000Z',
  timezone: 'Asia/Kolkata',
  location: {
    latitude: 26.4,
    longitude: 82.5,
    elevation: 100,
  },
  ayanamsa: 'Lahiri',
  monthSystem: 'purnimanta',
  positionType: 'geocentric',
};

function forcedFailure(engine, message) {
  return {
    name: engine.name,
    enabled: true,
    async calculate() {
      throw new Error(message);
    },
  };
}

function assertSelectedEngine(output, expectedEngine) {
  assert.equal(
    output.status,
    'success',
    `Expected success. Diagnostics: ${JSON.stringify(output.diagnostics, null, 2)}`
  );

  assert.equal(output.engine, expectedEngine);
  assert.equal(output.result.metadata.engine, expectedEngine);
  assert.equal(output.result.status, 'success');

  assert.equal(
    output.result.input.monthSystem,
    'purnimanta'
  );

  assert.equal(
    output.result.input.ayanamsa,
    'Lahiri'
  );

  assert.equal(
    output.result.input.positionType,
    'geocentric'
  );

  assert.equal(
    output.result.events.boundaries.length,
    4
  );
}

function createRealEngines() {
  return {
    swiss: createSwissEphemerisEngine({
      enabled: true,
    }),

    ephemera: createEphemeraEngine(),

    astronomy: createAstronomyEngineAdapter(),
  };
}

// BEST CASE:
// Real Swiss must qualify.
// Other real engines must not be called.

test('REAL BEST CASE: Swiss Ephemeris qualifies first', async () => {
  const engines = createRealEngines();

  const orchestrator = createEngineOrchestrator({
    engines: [
      engines.swiss,
      engines.ephemera,
      engines.astronomy,
    ],
  });

  const output = await orchestrator.calculatePanchang(INPUT);

  assertSelectedEngine(output, ENGINE_NAMES.SWISS);
  assert.equal(output.isFallback, false);

  assert.equal(output.diagnostics.attempts.length, 1);
  assert.equal(
    output.diagnostics.attempts[0].engine,
    ENGINE_NAMES.SWISS
  );
});

// AVERAGE CASE:
// Swiss is deliberately made unavailable.
// Real Ephemera must qualify.

test('REAL AVERAGE CASE: Ephemera qualifies after Swiss failure', async () => {
  const engines = createRealEngines();

  const orchestrator = createEngineOrchestrator({
    engines: [
      forcedFailure(engines.swiss, 'Controlled Swiss failure'),
      engines.ephemera,
      engines.astronomy,
    ],
  });

  const output = await orchestrator.calculatePanchang(INPUT);

  assertSelectedEngine(output, ENGINE_NAMES.EPHEMERA);
  assert.equal(output.isFallback, true);

  assert.equal(output.diagnostics.attempts.length, 2);
  assert.equal(
    output.diagnostics.attempts[0].engine,
    ENGINE_NAMES.SWISS
  );
  assert.equal(
    output.diagnostics.attempts[1].engine,
    ENGINE_NAMES.EPHEMERA
  );
});

// WORST CASE:
// Swiss and Ephemera are deliberately made unavailable.
// Real Astronomy must qualify.

test('REAL WORST CASE: Astronomy qualifies after two failures', async () => {
  const engines = createRealEngines();

  const orchestrator = createEngineOrchestrator({
    engines: [
      forcedFailure(engines.swiss, 'Controlled Swiss failure'),
      forcedFailure(engines.ephemera, 'Controlled Ephemera failure'),
      engines.astronomy,
    ],
  });

  const output = await orchestrator.calculatePanchang(INPUT);

  assertSelectedEngine(output, ENGINE_NAMES.ASTRONOMY);
  assert.equal(output.isFallback, true);

  assert.equal(output.diagnostics.attempts.length, 3);

  assert.deepEqual(
    output.diagnostics.attempts.map((item) => item.engine),
    [
      ENGINE_NAMES.SWISS,
      ENGINE_NAMES.EPHEMERA,
      ENGINE_NAMES.ASTRONOMY,
    ]
  );
});
