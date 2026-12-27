import test from 'node:test';
import assert from 'node:assert/strict';

import {
  createSwissEphemerisEngine,
} from '../../lib/engines/swissEphemerisEngine.js';

import {
  validateEngineResult,
  ASTRONOMY_BODIES,
} from '../../lib/engines/engineContract.js';

// ==================================================
// CONFIGURATION
// ==================================================

const LOCATION = Object.freeze({
  latitude: 26.47,
  longitude: 82.67,
  elevation: 100,
});

const BASE_INPUT = Object.freeze({
  timestampUtc: '2026-12-09T12:00:00.000Z',
  timezone: 'Asia/Kolkata',
  location: LOCATION,
  ayanamsa: 'Lahiri',
  positionType: 'geocentric',
});

const engine = createSwissEphemerisEngine({
  enabled: true,
});

const ALL_BODIES = [
  'sun',
  'moon',
  'mercury',
  'venus',
  'mars',
  'jupiter',
  'saturn',
  'rahu',
  'ketu',
];

const cache = new Map();

function normalizeAngle(value) {
  return ((value % 360) + 360) % 360;
}

function angularDifference(a, b) {
  const difference = Math.abs(
    normalizeAngle(a) - normalizeAngle(b)
  );

  return Math.min(difference, 360 - difference);
}

function assertFinite(value, label) {
  assert.equal(
    typeof value,
    'number',
    `${label} must be a number`
  );

  assert.ok(
    Number.isFinite(value),
    `${label} must be finite`
  );
}

function assertLongitude(value, label) {
  assertFinite(value, label);

  assert.ok(
    value >= 0 && value < 360,
    `${label} must be normalized between 0 and 360`
  );
}

function assertValidPlanet(position, body, expectedType = 'geocentric') {
  assert.ok(position, `${body} position is missing`);

  assertLongitude(
    position.longitude,
    `${body} longitude`
  );

  assertLongitude(
    position.siderealLongitude,
    `${body} sidereal longitude`
  );

  assertFinite(
    position.latitude,
    `${body} latitude`
  );

  assertFinite(
    position.distance,
    `${body} distance`
  );

  assertFinite(
    position.longitudeSpeed,
    `${body} longitude speed`
  );

  assert.ok(
    position.distance > 0,
    `${body} distance must be positive`
  );

  assert.ok(
    position.latitude >= -90 &&
    position.latitude <= 90,
    `${body} latitude is outside the physical range`
  );

  assert.equal(
    position.positionType,
    expectedType,
    `${body} position type mismatch`
  );

  assert.equal(
    position.coordinateSystem,
    'sidereal',
    `${body} coordinate system must be sidereal`
  );

  assert.equal(
    position.reference,
    'Lahiri',
    `${body} ayanamsa reference mismatch`
  );
}

function assertValidResult(result, label) {
  assert.equal(
    result.status,
    'success',
    `${label}: ${result.errors?.join('; ') || 'Calculation was not successful'}`
  );

  const validation = validateEngineResult(result);

  assert.equal(
    validation.valid,
    true,
    `${label}: ${validation.errors.join('; ')}`
  );
}

async function calculate(input = {}) {
  const completeInput = {
    ...BASE_INPUT,
    ...input,
  };

  const key = JSON.stringify(completeInput);

  if (!cache.has(key)) {
    cache.set(
      key,
      engine.calculate(completeInput)
    );
  }

  return cache.get(key);
}

async function calculateAllPlanets(nodeMode = 'true') {
  return calculate({
    bodies: ALL_BODIES,
    nodeMode,
  });
}

// ==================================================
// 1. NINE PLANET POSITIONS
// ==================================================

test('All nine requested planetary positions are returned', async () => {
  const result = await calculateAllPlanets();

  assertValidResult(result, 'All nine planets');

  for (const body of ALL_BODIES) {
    assertValidPlanet(
      result.positions[body],
      body
    );
  }
});

test('All nine planetary positions are finite and normalized', async () => {
  const result = await calculateAllPlanets();

  for (const body of ALL_BODIES) {
    const position = result.positions[body];

    assert.ok(position, `${body} is missing`);

    assertLongitude(
      position.siderealLongitude,
      `${body} sidereal longitude`
    );

    assertFinite(
      position.longitudeSpeed,
      `${body} speed`
    );
  }
});

test('Planetary positions contain distance and latitude', async () => {
  const result = await calculateAllPlanets();

  for (const body of ALL_BODIES) {
    const position = result.positions[body];

    assertFinite(position.latitude, `${body} latitude`);
    assertFinite(position.distance, `${body} distance`);

    assert.ok(
      position.distance > 0,
      `${body} distance must be positive`
    );
  }
});

test('Planetary speeds are exposed in planetaryData', async () => {
  const result = await calculateAllPlanets();

  for (const body of ALL_BODIES) {
    assertFinite(
      result.planetaryData.speeds[body],
      `${body} planetary speed`
    );

    assert.equal(
      result.planetaryData.speeds[body],
      result.positions[body].longitudeSpeed,
      `${body} speed must match its position`
    );
  }
});

test('Retrograde flags match the sign of planetary longitude speed', async () => {
  const result = await calculateAllPlanets();

  for (const body of ALL_BODIES) {
    const speed = result.positions[body].longitudeSpeed;

    assert.equal(
      result.planetaryData.retrograde[body],
      speed < 0,
      `${body} retrograde flag does not match its speed`
    );
  }
});

test('Planetary position results pass the engine contract', async () => {
  const result = await calculateAllPlanets();

  const validation = validateEngineResult(result);

  assert.equal(
    validation.valid,
    true,
    validation.errors.join('; ')
  );
});

// ==================================================
// 2. RAHU AND KETU
// ==================================================

test('Rahu and Ketu are both returned', async () => {
  const result = await calculateAllPlanets();

  assert.ok(result.positions.rahu);
  assert.ok(result.positions.ketu);
});

test('Ketu longitude is exactly opposite Rahu', async () => {
  const result = await calculateAllPlanets();

  const rahu = result.positions.rahu;
  const ketu = result.positions.ketu;

  const expectedKetu = normalizeAngle(
    rahu.siderealLongitude + 180
  );

  assert.ok(
    angularDifference(
      ketu.siderealLongitude,
      expectedKetu
    ) < 0.000001,
    'Ketu must be 180 degrees opposite Rahu'
  );
});

test('Ketu latitude is opposite Rahu latitude', async () => {
  const result = await calculateAllPlanets();

  assert.ok(
    Math.abs(
      result.positions.ketu.latitude +
      result.positions.rahu.latitude
    ) < 0.000001
  );
});

test('Mean Node mode returns valid Rahu and Ketu', async () => {
  const result = await calculateAllPlanets('mean');

  assertValidResult(result, 'Mean Node');

  assertValidPlanet(result.positions.rahu, 'Mean Rahu');
  assertValidPlanet(result.positions.ketu, 'Mean Ketu');
});

test('True Node mode returns valid Rahu and Ketu', async () => {
  const result = await calculateAllPlanets('true');

  assertValidResult(result, 'True Node');

  assertValidPlanet(result.positions.rahu, 'True Rahu');
  assertValidPlanet(result.positions.ketu, 'True Ketu');
});

test('Mean and True Rahu calculations are not silently identical', async () => {
  const mean = await calculateAllPlanets('mean');
  const trueNode = await calculateAllPlanets('true');

  assert.ok(
    angularDifference(
      mean.positions.rahu.siderealLongitude,
      trueNode.positions.rahu.siderealLongitude
    ) > 0.0000001,
    'Mean and True Node should be calculated using their respective Swiss constants'
  );
});

// ==================================================
// 3. ASCENDANT AND MIDHEAVEN
// ==================================================

test('Ascendant is calculated when requested', async () => {
  const result = await calculate({
    requestedData: {
      ascendant: true,
    },
  });

  assertValidResult(result, 'Ascendant');

  assert.ok(result.chart.ascendant);
  assert.ok(result.positions.ascendant);

  assertLongitude(
    result.chart.ascendant.siderealLongitude,
    'Ascendant longitude'
  );
});

test('Midheaven is calculated when requested', async () => {
  const result = await calculate({
    requestedData: {
      midheaven: true,
    },
  });

  assertValidResult(result, 'Midheaven');

  assert.ok(result.chart.midheaven);
  assert.ok(result.positions.midheaven);

  assertLongitude(
    result.chart.midheaven.siderealLongitude,
    'Midheaven longitude'
  );
});

test('Ascendant and Midheaven are not accidentally identical', async () => {
  const result = await calculate({
    requestedData: {
      ascendant: true,
      midheaven: true,
    },
  });

  assert.ok(
    angularDifference(
      result.chart.ascendant.siderealLongitude,
      result.chart.midheaven.siderealLongitude
    ) > 0.000001
  );
});

// ==================================================
// 4. HOUSE CUSPS
// ==================================================

test('Twelve house cusps are returned when requested', async () => {
  const result = await calculate({
    requestedData: {
      houseCusps: true,
    },
  });

  assertValidResult(result, 'House cusps');

  assert.ok(
    Array.isArray(result.chart.houseCusps),
    'House cusps must be an array'
  );

  assert.equal(
    result.chart.houseCusps.length,
    12,
    'Exactly twelve house cusps are required'
  );

  result.chart.houseCusps.forEach((cusp, index) => {
    assertLongitude(cusp, `House ${index + 1} cusp`);
  });
});

test('Every house cusp is a finite normalized longitude', async () => {
  const result = await calculate({
    requestedData: {
      houseCusps: true,
    },
  });

  for (let index = 0; index < 12; index += 1) {
    const cusp = result.chart.houseCusps[index];

    assertFinite(cusp, `House cusp ${index + 1}`);

    assert.ok(
      cusp >= 0 && cusp < 360,
      `House cusp ${index + 1} is not normalized`
    );
  }
});

test('House chart identifies its selected house system', async () => {
  const result = await calculate({
    houseSystem: 'P',
    requestedData: {
      houseCusps: true,
    },
  });

  assert.equal(result.chart.houseSystem, 'P');
});

// ==================================================
// 5. HOUSE PLACEMENTS
// ==================================================

test('Planetary house placements are returned when requested', async () => {
  const result = await calculate({
    bodies: ALL_BODIES,
    requestedData: {
      allNinePlanetPositions: true,
      houseCusps: true,
      allHouses: true,
      housePlacements: true,
    },
  });

  assertValidResult(result, 'Planetary house placements');

  assert.ok(
    result.chart.housePlacements,
    'House placements object is missing'
  );

  for (const body of ALL_BODIES) {
    const house = result.chart.housePlacements[body];

    assert.ok(
      Number.isInteger(house),
      `${body} house placement must be an integer`
    );

    assert.ok(
      house >= 1 && house <= 12,
      `${body} house placement must be between 1 and 12`
    );
  }
});

// ==================================================
// 6. REQUESTED DATA SELECTION
// ==================================================

test('Explicit Sun-only request returns a valid Sun position', async () => {
  const result = await calculate({
    bodies: ['sun'],
    requestedData: {
      sunPosition: true,
    },
  });

  assertValidResult(result, 'Sun-only request');

  assert.ok(result.positions.sun);

  assert.equal(
    result.positions.moon,
    null,
    'Unrequested Moon position should not be calculated'
  );
});

test('Explicit Moon-only request returns a valid Moon position', async () => {
  const result = await calculate({
    bodies: ['moon'],
    requestedData: {
      moonPosition: true,
    },
  });

  assertValidResult(result, 'Moon-only request');

  assert.ok(result.positions.moon);

  assert.equal(
    result.positions.sun,
    null,
    'Unrequested Sun position should not be calculated'
  );
});

test('Unrequested house chart is not calculated', async () => {
  const result = await calculate({
    bodies: ['sun', 'moon'],
    requestedData: {
      sunPosition: true,
      moonPosition: true,
    },
  });

  assert.equal(
    result.chart.houseCusps.length,
    0,
    'House cusps should not be calculated when not requested'
  );

  assert.equal(
    result.positions.ascendant,
    null
  );

  assert.equal(
    result.positions.midheaven,
    null
  );
});

test('Requested data is preserved in the result', async () => {
  const requestedData = {
    sunPosition: true,
    moonPosition: true,
    ayanamsa: true,
  };

  const result = await calculate({
    bodies: ['sun', 'moon'],
    requestedData,
  });

  assert.deepEqual(
    result.requestedData,
    requestedData
  );
});

// ==================================================
// 7. GEOCENTRIC PANCHANG INTEGRITY
// ==================================================

test('Geocentric and topocentric requests retain the same Panchang indices', async () => {
  const geocentric = await calculate({
    positionType: 'geocentric',
  });

  const topocentric = await calculate({
    positionType: 'topocentric',
  });

  assert.deepEqual(
    topocentric.panchangIndices,
    geocentric.panchangIndices,
    'Panchang indices must remain geocentric'
  );
});

test('Topocentric request does not change geocentric boundary timestamps', async () => {
  const geocentric = await calculate({
    positionType: 'geocentric',
  });

  const topocentric = await calculate({
    positionType: 'topocentric',
  });

  for (const type of [
    'tithi',
    'karana',
    'nakshatra',
    'pada',
    'yoga',
  ]) {
    const geoBoundary = geocentric.events.boundaries.find(
      item => item.type === type
    );

    const topoBoundary = topocentric.events.boundaries.find(
      item => item.type === type
    );

    assert.ok(geoBoundary, `Missing geocentric ${type} boundary`);
    assert.ok(topoBoundary, `Missing topocentric ${type} boundary`);

    assert.equal(
      topoBoundary.utc,
      geoBoundary.utc,
      `${type} boundary must remain geocentric`
    );
  }
});

// ==================================================
// 8. TOPOCENTRIC PLANETARY POSITIONS
// ==================================================

test('All nine planets can be requested topocentrically', async () => {
  const result = await calculate({
    bodies: ALL_BODIES,
    positionType: 'topocentric',
  });

  assertValidResult(result, 'Topocentric nine planets');

  for (const body of ALL_BODIES) {
  const expectedPositionType =
    body === 'rahu' || body === 'ketu'
      ? 'geocentric'
      : 'topocentric';

  assertValidPlanet(
    result.positions[body],
    `${expectedPositionType} ${body}`,
    expectedPositionType
  );
}
});

test('Topocentric positions are distinguishable from geocentric positions', async () => {
  const geo = await calculate({
    bodies: ALL_BODIES,
    positionType: 'geocentric',
  });

  const topo = await calculate({
    bodies: ALL_BODIES,
    positionType: 'topocentric',
  });

  for (const body of ['sun', 'moon']) {
    assert.ok(
      angularDifference(
        geo.positions[body].siderealLongitude,
        topo.positions[body].siderealLongitude
      ) > 0.000001,
      `${body} topocentric position should be independently calculated`
    );
  }
});

test('Topocentric calculation without location fails safely', async () => {
  const result = await calculate({
    location: null,
    positionType: 'topocentric',
  });

  assert.equal(
    result.status,
    'failed'
  );

  assert.ok(
    result.errors.length > 0,
    'Failure reason must be returned'
  );
});

// ==================================================
// 9. INPUT VALIDATION AND FAILURE HANDLING
// ==================================================

test('Invalid timestamp returns a failed result instead of throwing', async () => {
  const result = await engine.calculate({
    ...BASE_INPUT,
    timestampUtc: 'not-a-valid-date',
  });

  assert.equal(result.status, 'failed');

  assert.ok(result.errors.length > 0);
});

test('Missing ephemeris directory returns a controlled failure', async () => {
  const invalidEngine = createSwissEphemerisEngine({
    enabled: true,
    ephemerisPath: './data/ephemeris/this-folder-must-not-exist',
  });

  const result = await invalidEngine.calculate(BASE_INPUT);

  assert.equal(result.status, 'failed');

  assert.ok(result.errors.length > 0);
});

test('Failed result retains a valid contract structure', async () => {
  const result = await engine.calculate({
    ...BASE_INPUT,
    timestampUtc: 'invalid',
  });

  assert.equal(result.status, 'failed');

  const validation = validateEngineResult(result);

  assert.equal(
    validation.valid,
    true,
    validation.errors.join('; ')
  );
});

// ==================================================
// 10. RESULT COMPLETENESS
// ==================================================

test('Successful all-planet result exposes availability metadata', async () => {
  const result = await calculateAllPlanets();

  assert.ok(
    result.availableData,
    'availableData must exist'
  );

  assert.equal(
    result.availableData.positions,
    true
  );

  assert.equal(
    result.availableData.ayanamsa,
    true
  );
});

test('All requested bodies belong to the engine contract', () => {
  for (const body of ALL_BODIES) {
    assert.ok(
      ASTRONOMY_BODIES.includes(body),
      `${body} must belong to the engine contract`
    );
  }
});

test('Complete chart result passes contract validation', async () => {
  const result = await calculate({
    bodies: ALL_BODIES,
    requestedData: {
      allNinePlanetPositions: true,
      ascendant: true,
      midheaven: true,
      houseCusps: true,
      allHouses: true,
      housePlacements: true,
    },
  });

  assertValidResult(result, 'Complete chart');
});


// ==================================================
// 11. ANGULAR RELATIONSHIPS AND SUN SEPARATIONS
// ==================================================

test('All angular relationships request returns exactly 36 unique geocentric pairs', async () => {
  const result = await calculate({
    bodies: ALL_BODIES,
    positionType: 'geocentric',
    requestedData: {
      allAngularRelationships: true,
    },
  });

  assertValidResult(result, 'All angular relationships');

  const relationships =
    result.planetaryData.angularRelationships;

  assert.ok(
    Array.isArray(relationships),
    'Angular relationships must be an array'
  );

  assert.equal(
    relationships.length,
    36,
    'Exactly 36 angular relationships are required'
  );

  const pairs = new Set();

  for (const item of relationships) {
    assert.ok(item && typeof item === 'object');

    assert.ok(
      ALL_BODIES.includes(item.body1),
      `Invalid first body: ${item.body1}`
    );

    assert.ok(
      ALL_BODIES.includes(item.body2),
      `Invalid second body: ${item.body2}`
    );

    assert.notEqual(
      item.body1,
      item.body2,
      'A body cannot form a relationship with itself'
    );

    const pair = [item.body1, item.body2].sort().join('|');

    assert.equal(
      pairs.has(pair),
      false,
      `Duplicate angular relationship: ${pair}`
    );

    pairs.add(pair);

    for (const system of ['sidereal', 'tropical']) {
      const measurement = item[system];

      assert.ok(
        measurement,
        `${system} measurement is missing for ${pair}`
      );

      assertFinite(
        measurement.signedDifferenceDegrees,
        `${system} signed difference for ${pair}`
      );

      assertFinite(
        measurement.separationDegrees,
        `${system} separation for ${pair}`
      );

      assert.ok(
        measurement.signedDifferenceDegrees >= -180 &&
        measurement.signedDifferenceDegrees <= 180,
        `${system} signed difference is outside [-180, 180]`
      );

      assert.ok(
        measurement.separationDegrees >= 0 &&
        measurement.separationDegrees <= 180,
        `${system} separation is outside [0, 180]`
      );
    }

    assert.equal(
      item.coordinateSystem,
      'geocentric',
      `Angular relationship ${pair} must be geocentric`
    );

    assert.equal(
      item.positionType,
      'geocentric',
      `Angular relationship ${pair} must use geocentric positions`
    );
  }

  assert.equal(pairs.size, 36);
});

test('Sun angular separations contain all eight other bodies', async () => {
  const result = await calculate({
    bodies: ALL_BODIES,
    requestedData: {
      sunAngularSeparations: true,
    },
  });

  assertValidResult(result, 'Sun angular separations');

  const separations =
    result.planetaryData.sunAngularSeparations;

  assert.ok(
    Array.isArray(separations),
    'Sun angular separations must be an array'
  );

  assert.equal(
    separations.length,
    8,
    'Exactly eight Sun-to-body separations are required'
  );

  const expectedBodies = ALL_BODIES.filter(
    body => body !== 'sun'
  );

  const actualBodies = new Set();

  for (const item of separations) {
    assert.ok(
      expectedBodies.includes(item.body),
      `Unexpected Sun separation body: ${item.body}`
    );

    assert.equal(
      actualBodies.has(item.body),
      false,
      `Duplicate Sun separation for ${item.body}`
    );

    actualBodies.add(item.body);

    assertFinite(
      item.siderealSeparationDegrees,
      `Sidereal Sun separation for ${item.body}`
    );

    assertFinite(
      item.tropicalSeparationDegrees,
      `Tropical Sun separation for ${item.body}`
    );

    assert.ok(
      item.siderealSeparationDegrees >= 0 &&
      item.siderealSeparationDegrees <= 180,
      `Sidereal Sun separation is outside [0, 180] for ${item.body}`
    );

    assert.ok(
      item.tropicalSeparationDegrees >= 0 &&
      item.tropicalSeparationDegrees <= 180,
      `Tropical Sun separation is outside [0, 180] for ${item.body}`
    );

    assert.equal(item.coordinateSystem, 'geocentric');
    assert.equal(item.positionType, 'geocentric');
  }

  assert.equal(actualBodies.size, 8);

  for (const body of expectedBodies) {
    assert.ok(
      actualBodies.has(body),
      `Missing Sun separation for ${body}`
    );
  }
});

test('Topocentric planetary positions remain separate from geocentric angular relationships', async () => {
  const result = await calculate({
    bodies: ALL_BODIES,
    positionType: 'topocentric',
    requestedData: {
      allAngularRelationships: true,
      sunAngularSeparations: true,
    },
  });

  assertValidResult(result, 'Topocentric positions with geocentric angular data');

  for (const body of ALL_BODIES) {
  const expectedPositionType =
    body === 'rahu' || body === 'ketu'
      ? 'geocentric'
      : 'topocentric';

  assert.equal(
    result.positions[body].positionType,
    expectedPositionType,
    `${body} Kundali position must be ${expectedPositionType}`
  );
}

  for (const item of result.planetaryData.angularRelationships) {
    assert.equal(item.coordinateSystem, 'geocentric');
    assert.equal(item.positionType, 'geocentric');
  }

  for (const item of result.planetaryData.sunAngularSeparations) {
    assert.equal(item.coordinateSystem, 'geocentric');
    assert.equal(item.positionType, 'geocentric');
  }
});
