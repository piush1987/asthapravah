
import test from 'node:test';
import assert from 'node:assert/strict';

import {
  ENGINE_CONTRACT_VERSION,
  ENGINE_NAMES,
  RESULT_STATUS,
  POSITION_TYPES,
  ASTRONOMY_BODIES,
  SUN_SEPARATION_BODIES,
  createEmptyResult,
  validateEngineResult,
} from '../../lib/engines/engineContract.js';

const sampleInput = {
  timestampUtc: '2026-12-09T01:06:05.000Z',
  location: {
    latitude: 26.4,
    longitude: 82.5,
    elevation: 100,
  },
  timezone: 'Asia/Kolkata',
  ayanamsa: 'Lahiri',
  positionType: POSITION_TYPES.GEOCENTRIC,
};

function createResult(overrides = {}) {
  const result = createEmptyResult({
    engine: ENGINE_NAMES.EPHEMERA,
    input: sampleInput,
  });

  return {
    ...result,
    ...overrides,
    metadata: {
      ...result.metadata,
      ...(overrides.metadata ?? {}),
    },
    input: {
      ...result.input,
      ...(overrides.input ?? {}),
    },
    positions: {
      ...result.positions,
      ...(overrides.positions ?? {}),
    },
    panchangIndices: {
      ...result.panchangIndices,
      ...(overrides.panchangIndices ?? {}),
    },
    chart: {
      ...result.chart,
      ...(overrides.chart ?? {}),
    },
    planetaryData: {
      ...result.planetaryData,
      ...(overrides.planetaryData ?? {}),
    },
    events: {
      ...result.events,
      ...(overrides.events ?? {}),
    },
    accuracy: {
      ...result.accuracy,
      ...(overrides.accuracy ?? {}),
    },
    requestedData: {
      ...result.requestedData,
      ...(overrides.requestedData ?? {}),
    },
    availableData: {
      ...result.availableData,
      ...(overrides.availableData ?? {}),
    },
  };
}

function expectInvalid(result, message) {
  const validation = validateEngineResult(result);

  assert.equal(validation.valid, false);
  assert.ok(
    validation.errors.includes(message),
    `Expected error "${message}", received: ${validation.errors.join(' | ')}`
  );
}

function createValidSunSeparations() {
  return SUN_SEPARATION_BODIES.map((body, index) => ({
    body,
    siderealSeparationDegrees: 10 + index,
    tropicalSeparationDegrees: 20 + index,
    coordinateSystem: 'geocentric',
    positionType: POSITION_TYPES.GEOCENTRIC,
  }));
}

function createValidAngularRelationships() {
  const relationships = [];

  for (let first = 0; first < ASTRONOMY_BODIES.length; first += 1) {
    for (
      let second = first + 1;
      second < ASTRONOMY_BODIES.length;
      second += 1
    ) {
      relationships.push({
        body1: ASTRONOMY_BODIES[first],
        body2: ASTRONOMY_BODIES[second],
        sidereal: {
          signedDifferenceDegrees: 25,
          separationDegrees: 25,
        },
        tropical: {
          signedDifferenceDegrees: -35,
          separationDegrees: 35,
        },
        coordinateSystem: 'geocentric',
        positionType: POSITION_TYPES.GEOCENTRIC,
      });
    }
  }

  return relationships;
}

function createValidHouseChart() {
  return {
    houseSystem: 'P',
    ascendant: {
      longitude: 100,
      siderealLongitude: 100,
      tropicalLongitude: 124,
      latitude: 0,
      coordinateSystem: 'local-horizon',
      positionType: POSITION_TYPES.TOPOCENTRIC,
      reference: 'Lahiri',
    },
    midheaven: {
      longitude: 190,
      siderealLongitude: 190,
      tropicalLongitude: 214,
      latitude: 0,
      coordinateSystem: 'local-horizon',
      positionType: POSITION_TYPES.TOPOCENTRIC,
      reference: 'Lahiri',
    },
    houseCusps: Array.from(
      { length: 12 },
      (_, index) => index * 30
    ),
    tropicalHouseCusps: Array.from(
      { length: 12 },
      (_, index) => (index * 30 + 24) % 360
    ),
    housePlacements: Object.fromEntries(
      ASTRONOMY_BODIES.map((body, index) => [
        body,
        (index % 12) + 1,
      ])
    ),
  };
}

function createCompleteSwissResult() {
  const result = createResult({
    metadata: {
      engine: ENGINE_NAMES.SWISS,
      sourceType: 'calculation',
    },
    status: RESULT_STATUS.SUCCESS,
    requestedData: {
      angularRelationships: true,
      sunAngularSeparations: true,
      housePlacements: true,
      houseCusps: true,
      ascendant: true,
      midheaven: true,
    },
    availableData: {
      angularRelationships: true,
      sunAngularSeparations: true,
      housePlacements: true,
      houseCusps: true,
      ascendant: true,
      midheaven: true,
    },
    planetaryData: {
      angularRelationships: createValidAngularRelationships(),
      sunAngularSeparations: createValidSunSeparations(),
    },
    chart: createValidHouseChart(),
  });

  return result;
}

// --------------------------------------------------
// 1. BASIC CONTRACT
// --------------------------------------------------

test('Contract version is available', () => {
  assert.equal(ENGINE_CONTRACT_VERSION, '1.0.0');
});

test('Engine names are defined', () => {
  assert.equal(ENGINE_NAMES.ASTRONOMY, 'AstronomyEngine');
  assert.equal(ENGINE_NAMES.EPHEMERA, 'Ephemera');
  assert.equal(ENGINE_NAMES.SWISS, 'SwissEphemeris');
  assert.equal(ENGINE_NAMES.JPL, 'JPLHorizons');
});

test('Result status constants are defined', () => {
  assert.equal(RESULT_STATUS.SUCCESS, 'success');
  assert.equal(RESULT_STATUS.FAILED, 'failed');
  assert.equal(RESULT_STATUS.PARTIAL, 'partial');
  assert.equal(RESULT_STATUS.NOT_AVAILABLE, 'not_available');
});

test('Position types are defined', () => {
  assert.equal(POSITION_TYPES.GEOCENTRIC, 'geocentric');
  assert.equal(POSITION_TYPES.TOPOCENTRIC, 'topocentric');
});

test('Creates a correctly structured empty result', () => {
  const result = createEmptyResult({
    engine: ENGINE_NAMES.EPHEMERA,
    version: '0.5.0',
    input: sampleInput,
  });

  assert.equal(result.contractVersion, '1.0.0');
  assert.equal(result.metadata.engine, 'Ephemera');
  assert.equal(result.metadata.version, '0.5.0');
  assert.equal(result.input.timestampUtc, sampleInput.timestampUtc);
  assert.equal(result.input.timezone, 'Asia/Kolkata');
  assert.equal(result.status, 'failed');
  assert.equal(result.positions.sun, null);
  assert.equal(result.positions.moon, null);
  assert.ok(Array.isArray(result.planetaryData.angularRelationships));
  assert.ok(Array.isArray(result.planetaryData.sunAngularSeparations));
  assert.ok(Array.isArray(result.events.boundaries));
  assert.ok(Array.isArray(result.warnings));
  assert.ok(Array.isArray(result.errors));
});

test('Uses defaults when optional input values are missing', () => {
  const result = createEmptyResult({
    engine: ENGINE_NAMES.ASTRONOMY,
    input: { timestampUtc: sampleInput.timestampUtc },
  });

  assert.equal(result.input.timezone, 'UTC');
  assert.equal(result.input.ayanamsa, 'Lahiri');
  assert.equal(result.input.positionType, 'geocentric');
  assert.equal(result.input.location, null);
});

test('Rejects missing engine or input', () => {
  assert.throws(
    () => createEmptyResult({ input: sampleInput }),
    /engine and input are required/
  );

  assert.throws(
    () => createEmptyResult({ engine: 'Ephemera' }),
    /engine and input are required/
  );
});

test('Validates a correctly structured empty FAILED result', () => {
  const validation = validateEngineResult(
    createEmptyResult({
      engine: ENGINE_NAMES.EPHEMERA,
      input: sampleInput,
    })
  );

  assert.equal(validation.valid, true);
  assert.deepEqual(validation.errors, []);
});

test('Rejects invalid contract version', () => {
  expectInvalid(
    createResult({ contractVersion: 'wrong-version' }),
    'Invalid contract version.'
  );
});

test('Rejects invalid result status', () => {
  expectInvalid(
    createResult({ status: 'unknown' }),
    'Invalid result status.'
  );
});

test('Rejects a non-object result', () => {
  const validation = validateEngineResult(null);

  assert.equal(validation.valid, false);
  assert.ok(validation.errors.length > 0);
});

// --------------------------------------------------
// 2. INPUT VALIDATION
// --------------------------------------------------

test('Rejects invalid input timestamp', () => {
  expectInvalid(
    createResult({
      input: { timestampUtc: 'not-a-date' },
    }),
    'Missing or invalid input timestampUtc.'
  );
});

test('Rejects missing input timezone', () => {
  expectInvalid(
    createResult({
      input: { timezone: '' },
    }),
    'Missing or invalid input timezone.'
  );
});

test('Rejects missing positions object', () => {
  const result = createResult();
  delete result.positions;

  expectInvalid(result, 'Missing or invalid positions object.');
});

test('Rejects missing Panchang indices object', () => {
  const result = createResult();
  delete result.panchangIndices;

  expectInvalid(result, 'Missing or invalid panchangIndices object.');
});

test('Rejects missing events object', () => {
  const result = createResult();
  delete result.events;

  expectInvalid(result, 'Missing or invalid events object.');
});

test('Rejects non-array event boundaries', () => {
  expectInvalid(
    createResult({
      events: { boundaries: 'invalid' },
    }),
    'Invalid events.boundaries array.'
  );
});

test('Rejects non-array warnings', () => {
  expectInvalid(
    createResult({ warnings: 'invalid' }),
    'Warnings must be an array.'
  );
});

test('Rejects non-array errors', () => {
  expectInvalid(
    createResult({ errors: 'invalid' }),
    'Errors must be an array.'
  );
});

test('SUCCESS result cannot contain calculation errors', () => {
  expectInvalid(
    createResult({
      status: RESULT_STATUS.SUCCESS,
      errors: ['Calculation failed'],
    }),
    'Successful result cannot contain errors.'
  );
});

test('FAILED result can contain calculation errors', () => {
  const result = createResult({
    status: RESULT_STATUS.FAILED,
    errors: ['Provider unavailable'],
  });

  const validation = validateEngineResult(result);

  assert.equal(validation.valid, true);
});

test('PARTIAL result can contain warnings and calculation errors', () => {
  const result = createResult({
    status: RESULT_STATUS.PARTIAL,
    warnings: ['Some optional data is unavailable.'],
    errors: ['One optional calculation failed.'],
  });

  const validation = validateEngineResult(result);

  assert.equal(validation.valid, true);
});

test('NOT_AVAILABLE result can contain no calculation data', () => {
  const result = createResult({
    status: RESULT_STATUS.NOT_AVAILABLE,
    metadata: {
      reason: 'Engine disabled.',
    },
  });

  const validation = validateEngineResult(result);

  assert.equal(validation.valid, true);
});

test('Rejects invalid position type', () => {
  expectInvalid(
    createResult({
      input: { positionType: 'invalid' },
    }),
    'Invalid input positionType.'
  );
});

test('Rejects invalid location latitude', () => {
  expectInvalid(
    createResult({
      input: {
        location: { latitude: 100, longitude: 82.5 },
      },
    }),
    'Invalid input location latitude.'
  );
});

test('Rejects invalid location longitude', () => {
  expectInvalid(
    createResult({
      input: {
        location: { latitude: 26.4, longitude: 200 },
      },
    }),
    'Invalid input location longitude.'
  );
});

test('Topocentric input requires a valid location', () => {
  expectInvalid(
    createResult({
      input: {
        positionType: POSITION_TYPES.TOPOCENTRIC,
        location: null,
      },
    }),
    'Topocentric calculations require a valid location.'
  );
});

test('Preserves explicitly supplied null ayanamsa', () => {
  const result = createEmptyResult({
    engine: ENGINE_NAMES.EPHEMERA,
    input: {
      ...sampleInput,
      ayanamsa: null,
    },
  });

  assert.equal(result.input.ayanamsa, null);
});

test('Rejects invalid requestedData type', () => {
  const result = createResult();
  result.requestedData = 'invalid';

  expectInvalid(
    result,
    'requestedData must be an object or an array.'
  );
});

test('Rejects non-boolean requestedData values', () => {
  expectInvalid(
    createResult({
      requestedData: {
        sunAngularSeparations: 'yes',
      },
    }),
    'requestedData.sunAngularSeparations must be a boolean.'
  );
});

test('Rejects non-boolean availableData values', () => {
  expectInvalid(
    createResult({
      availableData: {
        sunAngularSeparations: 'yes',
      },
    }),
    'availableData.sunAngularSeparations must be a boolean.'
  );
});

// --------------------------------------------------
// 3. POSITION VALIDATION
// --------------------------------------------------

test('Rejects non-finite position longitude', () => {
  expectInvalid(
    createResult({
      positions: {
        sun: { longitude: Number.NaN },
      },
    }),
    'Invalid position longitude for sun.'
  );
});

test('Rejects position longitude outside valid range', () => {
  expectInvalid(
    createResult({
      positions: {
        sun: { longitude: 360 },
      },
    }),
    'Invalid position longitude for sun.'
  );
});

test('Rejects invalid position latitude', () => {
  expectInvalid(
    createResult({
      positions: {
        moon: { latitude: 91 },
      },
    }),
    'Invalid position latitude for moon.'
  );
});

test('Rejects invalid position distance', () => {
  expectInvalid(
    createResult({
      positions: {
        mars: { distance: -1 },
      },
    }),
    'Invalid distance for mars; distance cannot be negative.'
  );
});

test('Accepts a failed empty result with null positions', () => {
  const result = createEmptyResult({
    engine: ENGINE_NAMES.EPHEMERA,
    input: sampleInput,
  });

  const validation = validateEngineResult(result);

  assert.equal(validation.valid, true);
  assert.deepEqual(validation.errors, []);
});

// --------------------------------------------------
// 4. SUN ANGULAR SEPARATIONS
// --------------------------------------------------

test('Validates all eight Sun angular separations for Swiss SUCCESS', () => {
  const result = createResult({
    metadata: {
      engine: ENGINE_NAMES.SWISS,
    },
    status: RESULT_STATUS.SUCCESS,
    requestedData: {
      sunAngularSeparations: true,
    },
    planetaryData: {
      sunAngularSeparations: createValidSunSeparations(),
    },
  });

  const validation = validateEngineResult(result);

  assert.equal(validation.valid, true, validation.errors.join(' | '));
});


test('Rejects missing angular relationships when requested from Swiss', () => {
  const result = createResult({
    metadata: {
      engine: ENGINE_NAMES.SWISS,
    },
    status: RESULT_STATUS.SUCCESS,
    requestedData: {
      angularRelationships: true,
    },
  });

  const validation = validateEngineResult(result);

  assert.equal(validation.valid, false);

  assert.ok(
    validation.errors.some((error) =>
      error.includes('Missing angular relationship pair:')
    ) ||
    validation.errors.some((error) =>
      error.includes('must contain exactly 36 entries')
    )
  );
});


test('Rejects fewer than eight Sun angular separations when available', () => {
  const result = createResult({
    metadata: {
      engine: ENGINE_NAMES.SWISS,
    },
    status: RESULT_STATUS.SUCCESS,
    availableData: {
      sunAngularSeparations: true,
    },
    planetaryData: {
      sunAngularSeparations: createValidSunSeparations().slice(0, 7),
    },
  });

  expectInvalid(
    result,
    'planetaryData.sunAngularSeparations must contain exactly eight entries.'
  );
});

test('Rejects duplicate Sun angular separation bodies', () => {
  const separations = createValidSunSeparations();
  separations[1].body = separations[0].body;

  const result = createResult({
    planetaryData: {
      sunAngularSeparations: separations,
    },
  });

  expectInvalid(
    result,
    'Duplicate body in sunAngularSeparations: moon.'
  );
});


test('Rejects missing Sun angular separation body', () => {
  const separations = createValidSunSeparations().slice(0, 7);

  const result = createResult({
    availableData: {
      sunAngularSeparations: true,
    },
    planetaryData: {
      sunAngularSeparations: separations,
    },
  });

  const validation = validateEngineResult(result);

  assert.equal(validation.valid, false);
  assert.ok(
    validation.errors.some((error) =>
      error.includes('Missing Sun angular separation for')
    )
  );
});


test('Rejects Sun separation above 180 degrees', () => {
  const separations = createValidSunSeparations();
  separations[0].siderealSeparationDegrees = 181;

  const result = createResult({
    planetaryData: {
      sunAngularSeparations: separations,
    },
  });

  expectInvalid(
    result,
    'sunAngularSeparations[0].siderealSeparationDegrees must be between 0 and 180 degrees.'
  );
});

test('Rejects topocentric Sun angular separations', () => {
  const separations = createValidSunSeparations();
  separations[0].positionType = POSITION_TYPES.TOPOCENTRIC;

  const result = createResult({
    planetaryData: {
      sunAngularSeparations: separations,
    },
  });

  expectInvalid(
    result,
    'sunAngularSeparations[0].positionType must be geocentric.'
  );
});

test('Rejects non-geocentric Sun angular separation coordinate system', () => {
  const separations = createValidSunSeparations();
  separations[0].coordinateSystem = 'topocentric';

  const result = createResult({
    planetaryData: {
      sunAngularSeparations: separations,
    },
  });

  expectInvalid(
    result,
    'sunAngularSeparations[0].coordinateSystem must be geocentric.'
  );
});

test('JPL reference result is not forced to provide Sun separations', () => {
  const result = createResult({
    metadata: {
      engine: ENGINE_NAMES.JPL,
      sourceType: 'reference',
    },
    status: RESULT_STATUS.SUCCESS,
    requestedData: {
      sunAngularSeparations: true,
    },
  });

  const validation = validateEngineResult(result);

  assert.equal(validation.valid, true, validation.errors.join(' | '));
});

test('PARTIAL result may omit unavailable Sun separations', () => {
  const result = createResult({
    metadata: {
      engine: ENGINE_NAMES.SWISS,
    },
    status: RESULT_STATUS.PARTIAL,
    requestedData: {
      sunAngularSeparations: true,
    },
  });

  const validation = validateEngineResult(result);

  assert.equal(validation.valid, true, validation.errors.join(' | '));
});

// --------------------------------------------------
// 5. 36 PLANETARY ANGULAR RELATIONSHIPS
// --------------------------------------------------

test('Creates exactly 36 unique planetary angular relationships', () => {
  const relationships = createValidAngularRelationships();

  assert.equal(relationships.length, 36);

  const uniquePairs = new Set(
    relationships.map(({ body1, body2 }) =>
      [body1, body2].sort().join(':')
    )
  );

  assert.equal(uniquePairs.size, 36);
});

test('Validates all 36 angular relationships for Swiss SUCCESS', () => {
  const result = createResult({
    metadata: {
      engine: ENGINE_NAMES.SWISS,
    },
    status: RESULT_STATUS.SUCCESS,
    requestedData: {
      angularRelationships: true,
    },
    planetaryData: {
      angularRelationships: createValidAngularRelationships(),
    },
  });

  const validation = validateEngineResult(result);

  assert.equal(validation.valid, true, validation.errors.join(' | '));
});


test('Rejects missing angular relationships when requested from Swiss', () => {
  const result = createResult({
    metadata: {
      engine: ENGINE_NAMES.SWISS,
    },
    status: RESULT_STATUS.SUCCESS,
    requestedData: {
      angularRelationships: true,
    },
  });

  const validation = validateEngineResult(result);

  assert.equal(validation.valid, false);

  assert.ok(
    validation.errors.some((error) =>
      error.includes('Missing angular relationship pair:')
    ) ||
    validation.errors.some((error) =>
      error.includes('must contain exactly 36 entries')
    )
  );
});


test('Rejects fewer than 36 angular relationships when available', () => {
  const result = createResult({
    metadata: {
      engine: ENGINE_NAMES.SWISS,
    },
    status: RESULT_STATUS.SUCCESS,
    availableData: {
      angularRelationships: true,
    },
    planetaryData: {
      angularRelationships: createValidAngularRelationships().slice(0, 35),
    },
  });

  expectInvalid(
    result,
    'planetaryData.angularRelationships must contain exactly 36 entries.'
  );
});

test('Rejects duplicate angular relationship pairs', () => {
  const relationships = createValidAngularRelationships();
  relationships[1] = { ...relationships[0] };

  const result = createResult({
    planetaryData: {
      angularRelationships: relationships,
    },
  });

  const validation = validateEngineResult(result);

  assert.equal(validation.valid, false);
  assert.ok(
    validation.errors.some((error) =>
      error.startsWith('Duplicate angular relationship pair:')
    )
  );
});

test('Rejects self-referencing angular relationship', () => {
  const relationships = createValidAngularRelationships();
  relationships[0].body2 = relationships[0].body1;

  const result = createResult({
    planetaryData: {
      angularRelationships: relationships,
    },
  });

  expectInvalid(
    result,
    'angularRelationships[0] cannot compare a body with itself.'
  );
});

test('Rejects invalid angular relationship body', () => {
  const relationships = createValidAngularRelationships();
  relationships[0].body1 = 'pluto';

  const result = createResult({
    planetaryData: {
      angularRelationships: relationships,
    },
  });

  expectInvalid(
    result,
    'Invalid body pair in angularRelationships[0].'
  );
});

test('Rejects angular relationship separation above 180 degrees', () => {
  const relationships = createValidAngularRelationships();
  relationships[0].sidereal.separationDegrees = 181;

  const result = createResult({
    planetaryData: {
      angularRelationships: relationships,
    },
  });

  expectInvalid(
    result,
    'angularRelationships[0].sidereal.separationDegrees must be between 0 and 180 degrees.'
  );
});

test('Rejects angular relationship signed difference outside valid range', () => {
  const relationships = createValidAngularRelationships();
  relationships[0].tropical.signedDifferenceDegrees = 181;

  const result = createResult({
    planetaryData: {
      angularRelationships: relationships,
    },
  });

  expectInvalid(
    result,
    'angularRelationships[0].tropical.signedDifferenceDegrees must be between -180 and 180 degrees.'
  );
});

test('Rejects topocentric angular relationships', () => {
  const relationships = createValidAngularRelationships();
  relationships[0].positionType = POSITION_TYPES.TOPOCENTRIC;

  const result = createResult({
    planetaryData: {
      angularRelationships: relationships,
    },
  });

  expectInvalid(
    result,
    'angularRelationships[0].positionType must be geocentric.'
  );
});

test('JPL reference result is not forced to provide 36 relationships', () => {
  const result = createResult({
    metadata: {
      engine: ENGINE_NAMES.JPL,
      sourceType: 'reference',
    },
    status: RESULT_STATUS.SUCCESS,
    requestedData: {
      angularRelationships: true,
    },
  });

  const validation = validateEngineResult(result);

  assert.equal(validation.valid, true, validation.errors.join(' | '));
});

// --------------------------------------------------
// 6. HOUSE CHART AND PLANETARY PLACEMENTS
// --------------------------------------------------

test('Validates a complete nine-planet house chart', () => {
  const result = createResult({
    metadata: {
      engine: ENGINE_NAMES.SWISS,
    },
    status: RESULT_STATUS.SUCCESS,
    requestedData: {
      housePlacements: true,
      houseCusps: true,
    },
    availableData: {
      housePlacements: true,
      houseCusps: true,
    },
    chart: createValidHouseChart(),
  });

  const validation = validateEngineResult(result);

  assert.equal(validation.valid, true, validation.errors.join(' | '));
});

test('Rejects fewer than twelve sidereal house cusps when required', () => {
  const chart = createValidHouseChart();
  chart.houseCusps = chart.houseCusps.slice(0, 11);

  const result = createResult({
    metadata: {
      engine: ENGINE_NAMES.SWISS,
    },
    status: RESULT_STATUS.SUCCESS,
    requestedData: {
      houseCusps: true,
    },
    chart,
  });

  expectInvalid(
    result,
    'chart.houseCusps must contain exactly 12 cusps.'
  );
});

test('Rejects fewer than twelve tropical house cusps when required', () => {
  const chart = createValidHouseChart();
  chart.tropicalHouseCusps = chart.tropicalHouseCusps.slice(0, 11);

  const result = createResult({
    metadata: {
      engine: ENGINE_NAMES.SWISS,
    },
    status: RESULT_STATUS.SUCCESS,
    requestedData: {
      houseCusps: true,
    },
    chart,
  });

  expectInvalid(
    result,
    'chart.tropicalHouseCusps must contain exactly 12 cusps.'
  );
});

test('Rejects invalid house cusp longitude', () => {
  const chart = createValidHouseChart();
  chart.houseCusps[0] = 360;

  const result = createResult({ chart });

  expectInvalid(
    result,
    'chart.houseCusps[0] must be a finite longitude from 0 to less than 360 degrees.'
  );
});

test('Rejects missing planetary house placement', () => {
  const chart = createValidHouseChart();
  delete chart.housePlacements.ketu;

  const result = createResult({
    metadata: {
      engine: ENGINE_NAMES.SWISS,
    },
    status: RESULT_STATUS.SUCCESS,
    requestedData: {
      housePlacements: true,
    },
    chart,
  });

  expectInvalid(result, 'Missing house placement for ketu.');
});

test('Rejects invalid house number below 1', () => {
  const chart = createValidHouseChart();
  chart.housePlacements.sun = 0;

  const result = createResult({ chart });

  expectInvalid(
    result,
    'chart.housePlacements.sun must be an integer from 1 to 12.'
  );
});

test('Rejects invalid house number above 12', () => {
  const chart = createValidHouseChart();
  chart.housePlacements.moon = 13;

  const result = createResult({ chart });

  expectInvalid(
    result,
    'chart.housePlacements.moon must be an integer from 1 to 12.'
  );
});

test('Rejects non-integer house placement', () => {
  const chart = createValidHouseChart();
  chart.housePlacements.mars = 4.5;

  const result = createResult({ chart });

  expectInvalid(
    result,
    'chart.housePlacements.mars must be an integer from 1 to 12.'
  );
});

test('Rejects unsupported body in house placements', () => {
  const chart = createValidHouseChart();
  chart.housePlacements.pluto = 5;

  const result = createResult({ chart });

  expectInvalid(
    result,
    'Invalid body in chart.housePlacements: pluto.'
  );
});


test('Rejects missing house chart when placements are requested', () => {
  const result = createResult({
    metadata: {
      engine: ENGINE_NAMES.SWISS,
    },
    status: RESULT_STATUS.SUCCESS,
    requestedData: {
      housePlacements: true,
    },
  });

  const validation = validateEngineResult(result);

  assert.equal(validation.valid, false);

  assert.ok(
    validation.errors.some((error) =>
      error.includes('Missing house placement for')
    ) ||
    validation.errors.some((error) =>
      error.includes('must contain exactly nine planetary placements')
    )
  );
});


test('Rejects invalid Ascendant longitude', () => {
  const chart = createValidHouseChart();
  chart.ascendant.longitude = 360;

  const result = createResult({ chart });

  expectInvalid(
    result,
    'chart.ascendant.longitude must be between 0 and less than 360 degrees.'
  );
});

test('Rejects invalid Midheaven latitude', () => {
  const chart = createValidHouseChart();
  chart.midheaven.latitude = 91;

  const result = createResult({ chart });

  expectInvalid(
    result,
    'chart.midheaven.latitude must be between -90 and 90 degrees.'
  );
});

// --------------------------------------------------
// 7. GEOCENTRIC / TOPOCENTRIC CONTRACT
// --------------------------------------------------

test('Topocentric chart positions may coexist with geocentric relationships', () => {
  const result = createCompleteSwissResult();

  result.input.positionType = POSITION_TYPES.TOPOCENTRIC;

  result.positions.sun = {
    longitude: 100,
    siderealLongitude: 100,
    tropicalLongitude: 124,
    positionType: POSITION_TYPES.TOPOCENTRIC,
  };

  const validation = validateEngineResult(result);

  assert.equal(validation.valid, true, validation.errors.join(' | '));
});

test('Rejects topocentric Sun separations even for topocentric chart input', () => {
  const result = createCompleteSwissResult();

  result.input.positionType = POSITION_TYPES.TOPOCENTRIC;
  result.planetaryData.sunAngularSeparations[0].positionType =
    POSITION_TYPES.TOPOCENTRIC;

  const validation = validateEngineResult(result);

  assert.equal(validation.valid, false);
  assert.ok(
    validation.errors.includes(
      'sunAngularSeparations[0].positionType must be geocentric.'
    )
  );
});

// --------------------------------------------------
// 8. COMPLETE SWISS RESULT
// --------------------------------------------------

test('Complete Swiss result passes every contract validation', () => {
  const validation = validateEngineResult(
    createCompleteSwissResult()
  );

  assert.equal(validation.valid, true, validation.errors.join(' | '));
});

test('PARTIAL Swiss result may omit uncomputed optional data', () => {
  const result = createResult({
    metadata: {
      engine: ENGINE_NAMES.SWISS,
    },
    status: RESULT_STATUS.PARTIAL,
    requestedData: {
      angularRelationships: true,
      sunAngularSeparations: true,
      housePlacements: true,
    },
    warnings: ['Optional calculations were unavailable.'],
  });

  const validation = validateEngineResult(result);

  assert.equal(validation.valid, true, validation.errors.join(' | '));
});

test('PARTIAL result must validate data it declares available', () => {
  const result = createResult({
    metadata: {
      engine: ENGINE_NAMES.SWISS,
    },
    status: RESULT_STATUS.PARTIAL,
    availableData: {
      sunAngularSeparations: true,
    },
    planetaryData: {
      sunAngularSeparations: createValidSunSeparations().slice(0, 7),
    },
  });

  expectInvalid(
    result,
    'planetaryData.sunAngularSeparations must contain exactly eight entries.'
  );
});
