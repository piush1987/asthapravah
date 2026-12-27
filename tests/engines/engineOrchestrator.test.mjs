
import test from 'node:test';
import assert from 'node:assert/strict';

import {
  ENGINE_NAMES,
  RESULT_STATUS,
  createEmptyResult,
} from '../../lib/engines/engineContract.js';

import {
  createEngineOrchestrator,
  PANCHANG_ENGINE_PRIORITY,
} from '../../lib/engines/engineOrchestrator.js';

const TEST_INPUT = {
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

function createSuccessfulResult(engineName, input) {
  const result = createEmptyResult({
    engine: engineName,
    input,
  });

  result.status = RESULT_STATUS.SUCCESS;

  result.positions = {
    sun: {
      longitude: 250.25,
      latitude: 0.01,
      coordinateSystem: 'sidereal',
      reference: 'Lahiri',
    },
    moon: {
      longitude: 100.50,
      latitude: 2.10,
      coordinateSystem: 'sidereal',
      reference: 'Lahiri',
    },
  };

  result.ayanamsa = {
    system: 'Lahiri',
    value: 24.12,
  };

  result.panchangIndices = {
    tithi: 1,
    karana: 2,
    nakshatra: 18,
    yoga: 9,
  };

  result.accuracy = {
    reference: engineName,
    maximumErrorArcseconds: null,
    ayanamsaDegrees: 24.12,
  };

  result.events = {
    sunrise: '2026-12-10T00:10:00.000Z',
    sunset: '2026-12-10T11:00:00.000Z',
    moonrise: '2026-12-10T02:30:00.000Z',
    moonset: '2026-12-10T14:30:00.000Z',

    eventStatus: {
      sunrise: { status: 'FOUND' },
      sunset: { status: 'FOUND' },
      moonrise: { status: 'FOUND' },
      moonset: { status: 'FOUND' },
    },

    boundaries: [
      {
        type: 'tithi',
        found: true,
        status: 'FOUND',
        utc: '2026-12-10T08:00:00.000Z',
      },
      {
        type: 'karana',
        found: true,
        status: 'FOUND',
        utc: '2026-12-10T07:00:00.000Z',
      },
      {
        type: 'nakshatra',
        found: true,
        status: 'FOUND',
        utc: '2026-12-10T09:00:00.000Z',
      },
      {
        type: 'yoga',
        found: true,
        status: 'FOUND',
        utc: '2026-12-10T10:00:00.000Z',
      },
    ],
  };

  return result;
}

function createFailingEngine(name, calls, errorMessage = 'Test failure') {
  return {
    name,

    async calculate(input) {
      calls.push(name);
      throw new Error(errorMessage);
    },
  };
}

function createSuccessfulEngine(name, calls) {
  return {
    name,

    async calculate(input) {
      calls.push(name);
      return createSuccessfulResult(name, input);
    },
  };
}

function createPartialEngine(name, calls) {
  return {
    name,

    async calculate(input) {
      calls.push(name);

      const result = createSuccessfulResult(name, input);
      result.status = RESULT_STATUS.PARTIAL;

      return result;
    },
  };
}

function createOrchestrator(engines) {
  return createEngineOrchestrator({
    engines,
    priority: PANCHANG_ENGINE_PRIORITY,
  });
}

// --------------------------------------------------
// TEST 1: BEST CASE
// Swiss succeeds immediately.
// Ephemera and Astronomy must not execute.
// --------------------------------------------------

test('BEST CASE: Swiss succeeds; backup engines are not called', async () => {
  const calls = [];

  const orchestrator = createOrchestrator([
    createSuccessfulEngine(ENGINE_NAMES.SWISS, calls),
    createSuccessfulEngine(ENGINE_NAMES.EPHEMERA, calls),
    createSuccessfulEngine(ENGINE_NAMES.ASTRONOMY, calls),
  ]);

  const output = await orchestrator.calculatePanchang(TEST_INPUT);

  assert.equal(output.status, 'success');
  assert.equal(output.engine, ENGINE_NAMES.SWISS);
  assert.equal(output.isFallback, false);

  assert.deepEqual(calls, [
    ENGINE_NAMES.SWISS,
  ]);

  assert.equal(output.result.metadata.engine, ENGINE_NAMES.SWISS);
  assert.equal(output.result.status, RESULT_STATUS.SUCCESS);
});

// --------------------------------------------------
// TEST 2: AVERAGE CASE
// Swiss fails; Ephemera succeeds.
// Astronomy must not execute.
// --------------------------------------------------

test('AVERAGE CASE: Swiss fails; Ephemera succeeds', async () => {
  const calls = [];

  const orchestrator = createOrchestrator([
    createFailingEngine(ENGINE_NAMES.SWISS, calls),
    createSuccessfulEngine(ENGINE_NAMES.EPHEMERA, calls),
    createSuccessfulEngine(ENGINE_NAMES.ASTRONOMY, calls),
  ]);

  const output = await orchestrator.calculatePanchang(TEST_INPUT);

  assert.equal(output.status, 'success');
  assert.equal(output.engine, ENGINE_NAMES.EPHEMERA);
  assert.equal(output.isFallback, true);

  assert.deepEqual(calls, [
    ENGINE_NAMES.SWISS,
    ENGINE_NAMES.EPHEMERA,
  ]);

  assert.equal(output.result.metadata.engine, ENGINE_NAMES.EPHEMERA);
  assert.equal(output.result.status, RESULT_STATUS.SUCCESS);

  assert.equal(output.diagnostics.attempts.length, 2);
  assert.equal(output.diagnostics.attempts[0].qualified, false);
  assert.equal(output.diagnostics.attempts[1].qualified, true);
});

// --------------------------------------------------
// TEST 3: WORST CASE
// Swiss and Ephemera fail; Astronomy succeeds.
// --------------------------------------------------

test('WORST CASE: Swiss and Ephemera fail; Astronomy succeeds', async () => {
  const calls = [];

  const orchestrator = createOrchestrator([
    createFailingEngine(ENGINE_NAMES.SWISS, calls),
    createFailingEngine(ENGINE_NAMES.EPHEMERA, calls),
    createSuccessfulEngine(ENGINE_NAMES.ASTRONOMY, calls),
  ]);

  const output = await orchestrator.calculatePanchang(TEST_INPUT);

  assert.equal(output.status, 'success');
  assert.equal(output.engine, ENGINE_NAMES.ASTRONOMY);
  assert.equal(output.isFallback, true);

  assert.deepEqual(calls, [
    ENGINE_NAMES.SWISS,
    ENGINE_NAMES.EPHEMERA,
    ENGINE_NAMES.ASTRONOMY,
  ]);

  assert.equal(output.result.metadata.engine, ENGINE_NAMES.ASTRONOMY);
  assert.equal(output.result.status, RESULT_STATUS.SUCCESS);

  assert.equal(output.diagnostics.attempts.length, 3);
  assert.equal(output.diagnostics.attempts[2].qualified, true);
});

// --------------------------------------------------
// TEST 4: TOTAL FAILURE
// All three engines fail.
// Panchang must be unavailable.
// --------------------------------------------------

test('TOTAL FAILURE: all three engines fail; Panchang is unavailable', async () => {
  const calls = [];

  const orchestrator = createOrchestrator([
    createFailingEngine(ENGINE_NAMES.SWISS, calls),
    createFailingEngine(ENGINE_NAMES.EPHEMERA, calls),
    createFailingEngine(ENGINE_NAMES.ASTRONOMY, calls),
  ]);

  const output = await orchestrator.calculatePanchang(TEST_INPUT);

  assert.equal(output.status, 'unavailable');
  assert.equal(output.engine, null);
  assert.equal(output.result, null);

  assert.deepEqual(calls, [
    ENGINE_NAMES.SWISS,
    ENGINE_NAMES.EPHEMERA,
    ENGINE_NAMES.ASTRONOMY,
  ]);

  assert.equal(output.diagnostics.attempts.length, 3);

  assert.ok(
    output.diagnostics.attempts.every(
      (attempt) => attempt.qualified === false
    )
  );
});

// --------------------------------------------------
// TEST 5: PARTIAL IS FAILURE
// Swiss returns PARTIAL; Ephemera must be tried.
// --------------------------------------------------

test('PARTIAL RESULT: Swiss PARTIAL is rejected; Ephemera is selected', async () => {
  const calls = [];

  const orchestrator = createOrchestrator([
    createPartialEngine(ENGINE_NAMES.SWISS, calls),
    createSuccessfulEngine(ENGINE_NAMES.EPHEMERA, calls),
    createSuccessfulEngine(ENGINE_NAMES.ASTRONOMY, calls),
  ]);

  const output = await orchestrator.calculatePanchang(TEST_INPUT);

  assert.equal(output.status, 'success');
  assert.equal(output.engine, ENGINE_NAMES.EPHEMERA);

  assert.deepEqual(calls, [
    ENGINE_NAMES.SWISS,
    ENGINE_NAMES.EPHEMERA,
  ]);

  assert.equal(output.diagnostics.attempts[0].qualified, false);
  assert.equal(output.diagnostics.attempts[1].qualified, true);
});
