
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

const AMANTA_INPUT = {
  timestampUtc: '2026-12-10T06:30:00.000Z',
  timezone: 'Asia/Kolkata',
  location: {
    latitude: 26.4,
    longitude: 82.5,
    elevation: 100,
  },
  ayanamsa: 'Lahiri',
  monthSystem: 'amanta',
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

function assertAmantaSelected(output, expectedEngine) {
  assert.equal(
    output.status,
    'success',
    `Expected success. Diagnostics: ${JSON.stringify(
      output.diagnostics,
      null,
      2
    )}`
  );

  assert.equal(output.engine, expectedEngine);
  assert.equal(output.result.metadata.engine, expectedEngine);
  assert.equal(output.result.status, 'success');

  assert.equal(
    output.result.input.monthSystem,
    'amanta',
    `${expectedEngine} did not preserve the Amanta input.`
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

  assert.ok(output.result.positions.sun);
  assert.ok(output.result.positions.moon);

  assert.ok(
    Number.isFinite(output.result.positions.sun.longitude)
  );

  assert.ok(
    Number.isFinite(output.result.positions.moon.longitude)
  );

  if (expectedEngine === ENGINE_NAMES.ASTRONOMY) {
    assert.equal(
      output.result.metadata.monthSystem,
      'amanta',
      'Astronomy metadata did not preserve Amanta.'
    );
  }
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

// AMANTA BEST:
// Swiss must qualify first.

test(
  'AMANTA BEST: Swiss Ephemeris qualifies with Amanta input',
  async () => {
    const engines = createRealEngines();

    const orchestrator = createEngineOrchestrator({
      engines: [
        engines.swiss,
        engines.ephemera,
        engines.astronomy,
      ],
    });

    const output = await orchestrator.calculatePanchang(
      AMANTA_INPUT
    );

    assertAmantaSelected(
      output,
      ENGINE_NAMES.SWISS
    );

    assert.equal(output.isFallback, false);
    assert.equal(output.diagnostics.attempts.length, 1);

    assert.equal(
      output.diagnostics.attempts[0].engine,
      ENGINE_NAMES.SWISS
    );
  }
);

// AMANTA AVERAGE:
// Swiss fails; real Ephemera must qualify.

test(
  'AMANTA AVERAGE: Ephemera qualifies after Swiss failure',
  async () => {
    const engines = createRealEngines();

    const orchestrator = createEngineOrchestrator({
      engines: [
        forcedFailure(
          engines.swiss,
          'Controlled Swiss failure'
        ),
        engines.ephemera,
        engines.astronomy,
      ],
    });

    const output = await orchestrator.calculatePanchang(
      AMANTA_INPUT
    );

    assertAmantaSelected(
      output,
      ENGINE_NAMES.EPHEMERA
    );

    assert.equal(output.isFallback, true);
    assert.equal(output.diagnostics.attempts.length, 2);

    assert.deepEqual(
      output.diagnostics.attempts.map(
        (item) => item.engine
      ),
      [
        ENGINE_NAMES.SWISS,
        ENGINE_NAMES.EPHEMERA,
      ]
    );
  }
);

// AMANTA WORST:
// Swiss and Ephemera fail; real Astronomy must qualify.

test(
  'AMANTA WORST: Astronomy qualifies after two failures',
  async () => {
    const engines = createRealEngines();

    const orchestrator = createEngineOrchestrator({
      engines: [
        forcedFailure(
          engines.swiss,
          'Controlled Swiss failure'
        ),
        forcedFailure(
          engines.ephemera,
          'Controlled Ephemera failure'
        ),
        engines.astronomy,
      ],
    });

    const output = await orchestrator.calculatePanchang(
      AMANTA_INPUT
    );

    assertAmantaSelected(
      output,
      ENGINE_NAMES.ASTRONOMY
    );

    assert.equal(output.isFallback, true);
    assert.equal(output.diagnostics.attempts.length, 3);

    assert.deepEqual(
      output.diagnostics.attempts.map(
        (item) => item.engine
      ),
      [
        ENGINE_NAMES.SWISS,
        ENGINE_NAMES.EPHEMERA,
        ENGINE_NAMES.ASTRONOMY,
      ]
    );
  }
);
