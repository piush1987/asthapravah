
import test from 'node:test';
import assert from 'node:assert/strict';

import {
  createSwissEphemerisEngine,
} from '../../lib/engines/swissEphemerisEngine.js';

import {
  validateEngineResult,
} from '../../lib/engines/engineContract.js';

// --------------------------------------------------
// TEST CONFIGURATION
// --------------------------------------------------

const LOCATION = Object.freeze({
  latitude: 26.47,
  longitude: 82.67,
  elevation: 100,
});

const TIMEZONE = 'Asia/Kolkata';
const AYANAMSA = 'Lahiri';


const BASE_INPUT = Object.freeze({
  timestampUtc: '2026-12-09T12:00:00.000Z',
  timezone: TIMEZONE,
  location: LOCATION,
  ayanamsa: AYANAMSA,
  positionType: 'geocentric',

 requestedData: {
  sunAngularSeparations: true,

  tithi: true,
  karana: true,
  nakshatra: true,
  yoga: true,

  sunrise: true,
  sunset: true,
  moonrise: true,
  moonset: true,

  tithiBoundary: true,
  karanaBoundary: true,
  nakshatraBoundary: true,
  yogaBoundary: true,
},
});


const DATE_CASES = [
  '2020-01-15T12:00:00.000Z',
  '2024-04-08T18:00:00.000Z',
  '2026-12-09T12:00:00.000Z',
  '2030-06-21T06:00:00.000Z',
  '2050-03-20T12:00:00.000Z',
];

const INDEX_LIMITS = Object.freeze({
  tithi: 30,
  karana: 60,
  nakshatra: 27,
  yoga: 27,
});

const BOUNDARY_ANGLES = Object.freeze({
  tithi: 360 / 30,
  karana: 360 / 60,
  nakshatra: 360 / 27,
  yoga: 360 / 27,
});

const REQUIRED_EVENTS = [
  'sunrise',
  'sunset',
  'moonrise',
  'moonset',
];

const REQUIRED_BOUNDARIES = [
  'tithi',
  'karana',
  'nakshatra',
  'yoga',
];

const engine = createSwissEphemerisEngine({
  enabled: true,
});

const resultCache = new Map();

let geocentricResult;
let topocentricResult;

// --------------------------------------------------
// HELPERS
// --------------------------------------------------

function normalizeAngle(angle) {
  return ((angle % 360) + 360) % 360;
}

function angularDifference(a, b) {
  const difference = Math.abs(normalizeAngle(a) - normalizeAngle(b));
  return Math.min(difference, 360 - difference);
}

function localDateOf(utc, timezone = TIMEZONE) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date(utc));

  const values = Object.fromEntries(
    parts.map(part => [part.type, part.value])
  );

  return `${values.year}-${values.month}-${values.day}`;
}

function assertFiniteNumber(value, label) {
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

function assertValidPosition(position, body, expectedType) {
  assert.ok(position, `${body} position must exist`);

  assertFiniteNumber(position.longitude, `${body} longitude`);
  assertFiniteNumber(position.latitude, `${body} latitude`);
  assertFiniteNumber(position.distance, `${body} distance`);
  assertFiniteNumber(position.longitudeSpeed, `${body} speed`);

  assert.ok(
    position.longitude >= 0 && position.longitude < 360,
    `${body} longitude must be normalized`
  );

  assert.ok(
    position.latitude >= -90 && position.latitude <= 90,
    `${body} latitude must be within physical range`
  );

  assert.ok(
    position.distance > 0,
    `${body} distance must be positive`
  );

  assert.equal(
    position.positionType,
    expectedType,
    `${body} position type mismatch`
  );

  assert.equal(
    position.reference,
    AYANAMSA,
    `${body} reference should be Lahiri`
  );
}

function assertValidIndices(result) {
  const indices = result.panchangIndices;

  assert.ok(indices, 'Panchang indices must exist');

  for (const [name, limit] of Object.entries(INDEX_LIMITS)) {
    assert.ok(
      Number.isInteger(indices[name]),
      `${name} must be an integer`
    );

    assert.ok(
      indices[name] >= 0 && indices[name] < limit,
      `${name} must be within 0 to ${limit - 1}`
    );
  }
}

function assertValidEvents(result, requestedDate) {
  const events = result.events;

  assert.ok(events, 'Events object must exist');
  assert.ok(
    events.eventStatus,
    'Event status metadata must exist'
  );

  for (const name of REQUIRED_EVENTS) {
    const utc = events[name];
    const status = events.eventStatus[name];

    assert.equal(
      status?.status,
      'FOUND',
      `${name} must have FOUND status`
    );

    assert.equal(
      typeof utc,
      'string',
      `${name} must be a UTC timestamp`
    );

    assert.ok(
      Number.isFinite(Date.parse(utc)),
      `${name} must contain a valid timestamp`
    );

    assert.equal(
      localDateOf(utc),
      requestedDate,
      `${name} must belong to the requested local date`
    );
  }
}

function assertValidBoundaries(result, inputTimestamp) {
  const boundaries = result.events.boundaries;

  assert.ok(
    Array.isArray(boundaries),
    'Boundary results must be an array'
  );

  for (const type of REQUIRED_BOUNDARIES) {
    const matches = boundaries.filter(item => item.type === type);

    assert.equal(
      matches.length,
      1,
      `Exactly one ${type} boundary must be returned`
    );

    const boundary = matches[0];

    assert.equal(boundary.found, true);

    assert.ok(
      Number.isFinite(Date.parse(boundary.utc)),
      `${type} boundary UTC must be valid`
    );

    assert.ok(
      Date.parse(boundary.utc) > Date.parse(inputTimestamp),
      `${type} boundary must be after calculation instant`
    );

    assert.ok(
      Number.isInteger(boundary.targetIndex),
      `${type} target index must be an integer`
    );

    assert.ok(
      boundary.targetIndex >= 0 &&
      boundary.targetIndex < INDEX_LIMITS[type],
      `${type} target index is out of range`
    );

    assertFiniteNumber(
      boundary.targetAngleDegrees,
      `${type} target angle`
    );

    assert.ok(
      boundary.targetAngleDegrees >= 0 &&
      boundary.targetAngleDegrees < 360,
      `${type} target angle must be normalized`
    );

    const expectedAngle = normalizeAngle(
      boundary.targetIndex * BOUNDARY_ANGLES[type]
    );

    assert.ok(
      angularDifference(
        boundary.targetAngleDegrees,
        expectedAngle
      ) < 0.00001,
      `${type} target angle does not match its target index`
    );

    assert.ok(
      Number.isFinite(boundary.accuracyToleranceMs) &&
      boundary.accuracyToleranceMs > 0 &&
      boundary.accuracyToleranceMs <= 5000,
      `${type} boundary tolerance must be positive and no more than 5 seconds`
    );
  }
}

async function calculateAt(timestampUtc, positionType = 'geocentric') {
  const key = `${timestampUtc}|${positionType}`;

  if (!resultCache.has(key)) {
    const promise = engine.calculate({
      ...BASE_INPUT,
      timestampUtc,
      positionType,
    });

    resultCache.set(key, promise);
  }

  return resultCache.get(key);
}

async function getBaseResult() {
  if (!geocentricResult) {
    geocentricResult = await calculateAt(
      BASE_INPUT.timestampUtc,
      'geocentric'
    );
  }

  return geocentricResult;
}

async function getTopocentricResult() {
  if (!topocentricResult) {
    topocentricResult = await calculateAt(
      BASE_INPUT.timestampUtc,
      'topocentric'
    );
  }

  return topocentricResult;
}


const SUN_SEPARATION_BODIES = [
  'moon',
  'mercury',
  'venus',
  'mars',
  'jupiter',
  'saturn',
  'rahu',
  'ketu',
];

function expectedSeparation(a, b) {
  return angularDifference(a, b);
}

// --------------------------------------------------
// 1. ENGINE AVAILABILITY AND BASIC CONTRACT
// --------------------------------------------------

test('Swiss disabled engine returns NOT_AVAILABLE', async () => {
  const disabledEngine = createSwissEphemerisEngine({
    enabled: false,
    ephemerisPath: './data/ephemeris/this-folder-must-not-exist',
  });

  const result = await disabledEngine.calculate(BASE_INPUT);

  assert.equal(result.status, 'not_available');
  assert.equal(result.metadata.engine, 'SwissEphemeris');

  const validation = validateEngineResult(result);

  assert.equal(validation.valid, true, validation.errors.join('; '));
});

test('Swiss enabled engine returns SUCCESS', async () => {
  const result = await getBaseResult();

  assert.equal(result.status, 'success');
  assert.equal(result.metadata.engine, 'SwissEphemeris');
  assert.deepEqual(result.errors, []);
});

test('Swiss result preserves requested timestamp', async () => {
  const result = await getBaseResult();

  assert.equal(
    result.input.timestampUtc,
    BASE_INPUT.timestampUtc
  );
});

test('Swiss result preserves requested timezone', async () => {
  const result = await getBaseResult();

  assert.equal(result.input.timezone, TIMEZONE);
});

test('Swiss result preserves requested position type', async () => {
  const result = await getBaseResult();

  assert.equal(result.input.positionType, 'geocentric');
});

test('Swiss result passes contract validation', async () => {
  const result = await getBaseResult();
  const validation = validateEngineResult(result);

  assert.equal(validation.valid, true, validation.errors.join('; '));
});

test('Swiss result has no calculation errors', async () => {
  const result = await getBaseResult();

  assert.deepEqual(result.errors, []);
});

test('Swiss warnings are represented as an array', async () => {
  const result = await getBaseResult();

  assert.ok(Array.isArray(result.warnings));
});

// --------------------------------------------------
// 2. SUN AND MOON ASTRONOMICAL POSITIONS
// --------------------------------------------------

test('Sun position contains valid astronomical values', async () => {
  const result = await getBaseResult();

  assertValidPosition(
    result.positions.sun,
    'Sun',
    'geocentric'
  );
});

test('Moon position contains valid astronomical values', async () => {
  const result = await getBaseResult();

  assertValidPosition(
    result.positions.moon,
    'Moon',
    'geocentric'
  );
});

test('Sun distance is within a broad physical range in AU', async () => {
  const result = await getBaseResult();
  const distance = result.positions.sun.distance;

  assert.ok(
    distance > 0.9 && distance < 1.1,
    `Unexpected Sun distance: ${distance} AU`
  );
});

test('Moon distance is within a broad physical range in AU', async () => {
  const result = await getBaseResult();
  const distance = result.positions.moon.distance;

  assert.ok(
    distance > 0.001 && distance < 0.003,
    `Unexpected Moon distance: ${distance} AU`
  );
});

test('Sun apparent longitude speed is physically plausible', async () => {
  const result = await getBaseResult();
  const speed = result.positions.sun.longitudeSpeed;

  assert.ok(
    speed > 0 && speed < 2,
    `Unexpected Sun longitude speed: ${speed}`
  );
});

test('Moon longitude speed is physically plausible', async () => {
  const result = await getBaseResult();
  const speed = result.positions.moon.longitudeSpeed;

  assert.ok(
    speed > 0 && speed < 20,
    `Unexpected Moon longitude speed: ${speed}`
  );
});

test('Sun and Moon longitudes are not accidentally identical', async () => {
  const result = await getBaseResult();

  assert.ok(
    angularDifference(
      result.positions.sun.longitude,
      result.positions.moon.longitude
    ) > 0.01
  );
});

test('Sun and Moon distances use positive values', async () => {
  const result = await getBaseResult();

  assert.ok(result.positions.sun.distance > 0);
  assert.ok(result.positions.moon.distance > 0);
});

// --------------------------------------------------
// 3. PANCHANG INDEX VALIDATION
// --------------------------------------------------

test('All four Panchang indices are valid integers', async () => {
  const result = await getBaseResult();

  assertValidIndices(result);
});

test('Tithi index stays within 0 to 29', async () => {
  const result = await getBaseResult();

  assert.ok(
    result.panchangIndices.tithi >= 0 &&
    result.panchangIndices.tithi < 30
  );
});

test('Karana index stays within 0 to 59', async () => {
  const result = await getBaseResult();

  assert.ok(
    result.panchangIndices.karana >= 0 &&
    result.panchangIndices.karana < 60
  );
});

test('Nakshatra index stays within 0 to 26', async () => {
  const result = await getBaseResult();

  assert.ok(
    result.panchangIndices.nakshatra >= 0 &&
    result.panchangIndices.nakshatra < 27
  );
});

test('Yoga index stays within 0 to 26', async () => {
  const result = await getBaseResult();

  assert.ok(
    result.panchangIndices.yoga >= 0 &&
    result.panchangIndices.yoga < 27
  );
});

// --------------------------------------------------
// 4. RISE AND SET EVENTS
// --------------------------------------------------

test('All four daily rise and set events are returned', async () => {
  const result = await getBaseResult();

  assertValidEvents(result, '2026-12-09');
});

test('Sunrise occurs before sunset', async () => {
  const result = await getBaseResult();

  assert.ok(
    Date.parse(result.events.sunrise) <
    Date.parse(result.events.sunset)
  );
});

test('Moonrise and moonset are valid timestamps', async () => {
  const result = await getBaseResult();

  assert.ok(Number.isFinite(Date.parse(result.events.moonrise)));
  assert.ok(Number.isFinite(Date.parse(result.events.moonset)));
});

test('Rise and set events are not identical', async () => {
  const result = await getBaseResult();

  for (const [rise, set] of [
    ['sunrise', 'sunset'],
    ['moonrise', 'moonset'],
  ]) {
    assert.notEqual(
      result.events[rise],
      result.events[set],
      `${rise} and ${set} must not be identical`
    );
  }
});

// --------------------------------------------------
// 5. PANCHANG BOUNDARY VALIDATION
// --------------------------------------------------

test('All four Panchang boundaries are found', async () => {
  const result = await getBaseResult();

  assertValidBoundaries(result, BASE_INPUT.timestampUtc);
});

test('Tithi boundary has a valid 12-degree interval', async () => {
  const result = await getBaseResult();
  const boundary = result.events.boundaries.find(
    item => item.type === 'tithi'
  );

  assert.ok(boundary);
  assert.ok(
    angularDifference(
      boundary.targetAngleDegrees,
      boundary.targetIndex * 12
    ) < 0.00001
  );
});

test('Karana boundary has a valid 6-degree interval', async () => {
  const result = await getBaseResult();
  const boundary = result.events.boundaries.find(
    item => item.type === 'karana'
  );

  assert.ok(boundary);
  assert.ok(
    angularDifference(
      boundary.targetAngleDegrees,
      boundary.targetIndex * 6
    ) < 0.00001
  );
});

test('Nakshatra boundary uses 360 divided by 27 degrees', async () => {
  const result = await getBaseResult();
  const boundary = result.events.boundaries.find(
    item => item.type === 'nakshatra'
  );

  assert.ok(boundary);

  assert.ok(
    angularDifference(
      boundary.targetAngleDegrees,
      boundary.targetIndex * (360 / 27)
    ) < 0.00001
  );
});

test('Yoga boundary uses 360 divided by 27 degrees', async () => {
  const result = await getBaseResult();
  const boundary = result.events.boundaries.find(
    item => item.type === 'yoga'
  );

  assert.ok(boundary);

  assert.ok(
    angularDifference(
      boundary.targetAngleDegrees,
      boundary.targetIndex * (360 / 27)
    ) < 0.00001
  );
});

test('No duplicate Panchang boundary types are returned', async () => {
  const result = await getBaseResult();
  const types = result.events.boundaries.map(item => item.type);

  assert.equal(new Set(types).size, types.length);
});

// --------------------------------------------------
// 6. GEOCENTRIC AND TOPOCENTRIC
// --------------------------------------------------

test('Swiss calculates topocentric positions', async () => {
  const result = await getTopocentricResult();

  assert.equal(result.status, 'success');
  assert.equal(result.input.positionType, 'topocentric');
  assert.deepEqual(result.errors, []);
});

test('Topocentric Sun position is explicitly identified', async () => {
  const result = await getTopocentricResult();

  assertValidPosition(
    result.positions.sun,
    'Topocentric Sun',
    'topocentric'
  );
});

test('Topocentric Moon position is explicitly identified', async () => {
  const result = await getTopocentricResult();

  assertValidPosition(
    result.positions.moon,
    'Topocentric Moon',
    'topocentric'
  );
});

test('Topocentric and geocentric Moon positions are distinguishable', async () => {
  const geo = await getBaseResult();
  const topo = await getTopocentricResult();

  assert.ok(
    angularDifference(
      geo.positions.moon.longitude,
      topo.positions.moon.longitude
    ) > 0.000001
  );
});

test('Topocentric and geocentric Sun positions are distinguishable', async () => {
  const geo = await getBaseResult();
  const topo = await getTopocentricResult();

  assert.ok(
    angularDifference(
      geo.positions.sun.longitude,
      topo.positions.sun.longitude
    ) > 0.000001
  );
});

test('Topocentric result passes contract validation', async () => {
  const result = await getTopocentricResult();
  const validation = validateEngineResult(result);

  assert.equal(validation.valid, true, validation.errors.join('; '));
});


test('Topocentric request keeps angular relationships and Panchang geocentric', async () => {
  const requestedData = {
    sunAngularSeparations: true,
    angularRelationships: true,
  };

  const geo = await engine.calculate({
    ...BASE_INPUT,
    positionType: 'geocentric',
    requestedData,
  });

  const topo = await engine.calculate({
    ...BASE_INPUT,
    positionType: 'topocentric',
    requestedData,
  });

  assert.equal(geo.status, 'success');
  assert.equal(topo.status, 'success');

  // All 36 relationships must remain geocentric.
  const geoRelationships =
    geo.planetaryData.angularRelationships;

  const topoRelationships =
    topo.planetaryData.angularRelationships;

  assert.equal(geoRelationships.length, 36);
  assert.equal(topoRelationships.length, 36);

  for (const relationship of topoRelationships) {
    assert.equal(
      relationship.coordinateSystem,
      'geocentric'
    );

    assert.equal(
      relationship.positionType,
      'geocentric'
    );
  }

  assert.deepEqual(
    topoRelationships,
    geoRelationships
  );

  // Panchang indices must not change with topocentric mode.
  assert.deepEqual(
    topo.panchangIndices,
    geo.panchangIndices
  );

  // Requested chart positions must remain topocentric.
  assert.equal(
    topo.positions.sun.positionType,
    'topocentric'
  );

  assert.equal(
    topo.positions.moon.positionType,
    'topocentric'
  );
});


// --------------------------------------------------
// 7. HOUSE CHART AND ALL NINE PLANETARY PLACEMENTS
// --------------------------------------------------

const HOUSE_PLACEMENT_BODIES = [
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

async function calculateHouseChart(positionType = 'geocentric') {
  return engine.calculate({
    ...BASE_INPUT,
    positionType,
    requestedData: {
      sunAngularSeparations: true,
      housePlacements: true,
      ascendant: true,
      midheaven: true,
      houseCusps: true,
    },
  });
}

test('Swiss returns a complete house chart', async () => {
  const result = await calculateHouseChart();

  assert.equal(result.status, 'success');
  assert.ok(result.chart, 'House chart must exist');

  assert.ok(result.chart.ascendant);
  assert.ok(result.chart.midheaven);

  assert.ok(Array.isArray(result.chart.houseCusps));
  assert.equal(result.chart.houseCusps.length, 12);

  assert.ok(Array.isArray(result.chart.tropicalHouseCusps));
  assert.equal(result.chart.tropicalHouseCusps.length, 12);
});

test('All twelve sidereal house cusps are valid normalized longitudes', async () => {
  const result = await calculateHouseChart();

  for (const [index, cusp] of result.chart.houseCusps.entries()) {
    assertFiniteNumber(cusp, `House cusp ${index + 1}`);

    assert.ok(
      cusp >= 0 && cusp < 360,
      `House cusp ${index + 1} must be normalized`
    );
  }
});

test('All twelve tropical house cusps are valid normalized longitudes', async () => {
  const result = await calculateHouseChart();

  for (
    const [index, cusp] of result.chart.tropicalHouseCusps.entries()
  ) {
    assertFiniteNumber(cusp, `Tropical house cusp ${index + 1}`);

    assert.ok(
      cusp >= 0 && cusp < 360,
      `Tropical house cusp ${index + 1} must be normalized`
    );
  }
});

test('Ascendant and Midheaven contain valid longitudes', async () => {
  const result = await calculateHouseChart();

  for (const [name, point] of [
    ['Ascendant', result.chart.ascendant],
    ['Midheaven', result.chart.midheaven],
  ]) {
    assert.ok(point, `${name} must exist`);

    assertFiniteNumber(point.longitude, `${name} longitude`);

    assert.ok(
      point.longitude >= 0 && point.longitude < 360,
      `${name} longitude must be normalized`
    );

    assert.equal(point.reference, 'Lahiri');
  }
});

test('All nine planetary house placements are present', async () => {
  const result = await calculateHouseChart();

  const placements = result.chart.housePlacements;

  assert.ok(placements, 'House placements must exist');

  assert.deepEqual(
    Object.keys(placements).sort(),
    [...HOUSE_PLACEMENT_BODIES].sort()
  );
});

test('Every planetary house placement is an integer from 1 to 12', async () => {
  const result = await calculateHouseChart();

  for (const body of HOUSE_PLACEMENT_BODIES) {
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

test('House placement availability is true only with all nine valid placements', async () => {
  const result = await calculateHouseChart();

  assert.equal(result.availableData.houseCusps, true);
  assert.equal(result.availableData.housePlacements, true);
  assert.equal(result.availableData.ascendant, true);
  assert.equal(result.availableData.midheaven, true);
});

test('House chart uses the requested Swiss house system', async () => {
  const result = await engine.calculate({
    ...BASE_INPUT,
    houseSystem: 'P',
    requestedData: {
      sunAngularSeparations: true,
      housePlacements: true,
    },
  });

  assert.equal(result.status, 'success');
  assert.equal(result.chart.houseSystem, 'P');
});

test('Topocentric request keeps all nine house placements geocentric', async () => {
  const geo = await calculateHouseChart('geocentric');
  const topo = await calculateHouseChart('topocentric');

  assert.equal(geo.status, 'success');
  assert.equal(topo.status, 'success');

  assert.deepEqual(
    topo.chart.housePlacements,
    geo.chart.housePlacements
  );

  assert.deepEqual(
    topo.chart.houseCusps,
    geo.chart.houseCusps
  );

  assert.deepEqual(
    topo.chart.tropicalHouseCusps,
    geo.chart.tropicalHouseCusps
  );

  for (const body of HOUSE_PLACEMENT_BODIES) {
    assert.ok(
      Number.isInteger(topo.chart.housePlacements[body]),
      `Missing Topocentric-request house placement for ${body}`
    );

    assert.ok(
      topo.chart.housePlacements[body] >= 1 &&
      topo.chart.housePlacements[body] <= 12,
      `Invalid house placement for ${body}`
    );

    const expectedPositionType =
  body === 'rahu' || body === 'ketu'
    ? 'geocentric'
    : 'topocentric';

assert.equal(
  topo.positions[body].positionType,
  expectedPositionType,
  `${body} chart position should use ${expectedPositionType}`
);
  }

  assert.equal(topo.availableData.housePlacements, true);
});

test('Complete house chart passes engine contract validation', async () => {
  const result = await calculateHouseChart();

  const validation = validateEngineResult(result);

  assert.equal(
    validation.valid,
    true,
    validation.errors.join('; ')
  );
});


// --------------------------------------------------
// 7. GEOCENTRIC SUN ANGULAR SEPARATIONS
// --------------------------------------------------

test('Sun angular separations contain exactly eight entries', async () => {
  const result = await getBaseResult();
  const separations = result.planetaryData.sunAngularSeparations;

  assert.ok(Array.isArray(separations));
  assert.equal(separations.length, 8);
});

test('Sun angular separations cover all eight required bodies', async () => {
  const result = await getBaseResult();
  const separations = result.planetaryData.sunAngularSeparations;

  assert.deepEqual(
    separations.map(item => item.body).sort(),
    [...SUN_SEPARATION_BODIES].sort()
  );
});

test('Sun angular separations contain no duplicate bodies', async () => {
  const result = await getBaseResult();
  const separations = result.planetaryData.sunAngularSeparations;

  assert.equal(
    new Set(separations.map(item => item.body)).size,
    8
  );
});

test('Sun angular separations match geocentric sidereal longitudes', async () => {
  const result = await getBaseResult();
  const separations = result.planetaryData.sunAngularSeparations;

  for (const item of separations) {
    const expected = expectedSeparation(
      result.positions.sun.longitude,
      result.positions[item.body].longitude
    );

    assert.ok(
      Math.abs(item.siderealSeparationDegrees - expected) < 0.000001,
      `Incorrect sidereal Sun separation for ${item.body}`
    );
  }
});

test('Sun angular separations match geocentric tropical longitudes', async () => {
  const result = await getBaseResult();
  const separations = result.planetaryData.sunAngularSeparations;

  for (const item of separations) {
    const sunLongitude =
      result.positions.sun.tropicalLongitude;

    const bodyLongitude =
      result.positions[item.body].tropicalLongitude;

    assertFiniteNumber(
      sunLongitude,
      'Sun tropical longitude'
    );

    assertFiniteNumber(
      bodyLongitude,
      `${item.body} tropical longitude`
    );

    const expected = expectedSeparation(
      sunLongitude,
      bodyLongitude
    );

    assert.ok(
      Math.abs(item.tropicalSeparationDegrees - expected) < 0.000001,
      `Incorrect tropical Sun separation for ${item.body}`
    );
  }
});

test('Every Sun angular separation is explicitly geocentric', async () => {
  const result = await getBaseResult();

  for (const item of result.planetaryData.sunAngularSeparations) {
    assert.equal(item.coordinateSystem, 'geocentric');
    assert.equal(item.positionType, 'geocentric');
  }
});

test('Every Sun angular separation is within zero to 180 degrees', async () => {
  const result = await getBaseResult();

  for (const item of result.planetaryData.sunAngularSeparations) {
    assert.ok(
      item.siderealSeparationDegrees >= 0 &&
      item.siderealSeparationDegrees <= 180
    );

    assert.ok(
      item.tropicalSeparationDegrees >= 0 &&
      item.tropicalSeparationDegrees <= 180
    );
  }
});

test('Sun angular separations are independent of topocentric positions', async () => {
  const geo = await getBaseResult();
  const topo = await getTopocentricResult();

  assert.deepEqual(
    topo.planetaryData.sunAngularSeparations,
    geo.planetaryData.sunAngularSeparations
  );
});

test('Sun angular separations pass contract validation', async () => {
  const result = await getBaseResult();
  const validation = validateEngineResult(result);

  assert.equal(validation.valid, true, validation.errors.join('; '));
});

test('Contract rejects missing Sun angular separation entries', async () => {
  const result = structuredClone(await getBaseResult());

  result.planetaryData.sunAngularSeparations.pop();

  const validation = validateEngineResult(result);

  assert.equal(validation.valid, false);
  assert.ok(
    validation.errors.some(error =>
      error.includes('exactly eight entries')
    )
  );
});

test('Contract rejects duplicate Sun angular separation bodies', async () => {
  const result = structuredClone(await getBaseResult());

  result.planetaryData.sunAngularSeparations[1].body =
    result.planetaryData.sunAngularSeparations[0].body;

  const validation = validateEngineResult(result);

  assert.equal(validation.valid, false);
  assert.ok(
    validation.errors.some(error => error.includes('Duplicate body'))
  );
});

test('Contract rejects Sun angular separation above 180 degrees', async () => {
  const result = structuredClone(await getBaseResult());

  result.planetaryData.sunAngularSeparations[0]
    .siderealSeparationDegrees = 181;

  const validation = validateEngineResult(result);

  assert.equal(validation.valid, false);
});

test('Contract rejects topocentric Sun angular separations', async () => {
  const result = structuredClone(await getBaseResult());

  result.planetaryData.sunAngularSeparations[0].positionType =
    'topocentric';

  const validation = validateEngineResult(result);

  assert.equal(validation.valid, false);
});


// --------------------------------------------------
// 7. HISTORICAL AND FUTURE DATE COVERAGE
// --------------------------------------------------

for (const timestampUtc of DATE_CASES) {
  const requestedDate = localDateOf(timestampUtc);

  test(`Swiss calculates complete Panchang data for ${timestampUtc}`, async () => {
    const result = await calculateAt(timestampUtc);

    assert.equal(result.status, 'success');
    assert.equal(result.input.timestampUtc, timestampUtc);

    assertValidPosition(
      result.positions.sun,
      'Sun',
      'geocentric'
    );

    assertValidPosition(
      result.positions.moon,
      'Moon',
      'geocentric'
    );

    assertValidIndices(result);
    assertValidEvents(result, requestedDate);
    assertValidBoundaries(result, timestampUtc);

    const validation = validateEngineResult(result);

    assert.equal(
      validation.valid,
      true,
      validation.errors.join('; ')
    );
  });
}

// --------------------------------------------------
// 8. REPEATABILITY AND DETERMINISM
// --------------------------------------------------

test('Repeated calculations return identical Sun longitude', async () => {
  const first = await getBaseResult();

  const second = await engine.calculate({
    ...BASE_INPUT,
    positionType: 'geocentric',
  });

  assert.equal(
    first.positions.sun.longitude,
    second.positions.sun.longitude
  );
});

test('Repeated calculations return identical Moon longitude', async () => {
  const first = await getBaseResult();

  const second = await engine.calculate({
    ...BASE_INPUT,
    positionType: 'geocentric',
  });

  assert.equal(
    first.positions.moon.longitude,
    second.positions.moon.longitude
  );
});

test('Repeated calculations return identical Panchang indices', async () => {
  const first = await getBaseResult();

  const second = await engine.calculate({
    ...BASE_INPUT,
    positionType: 'geocentric',
  });

  assert.deepEqual(
    first.panchangIndices,
    second.panchangIndices
  );
});

test('Repeated calculations return identical boundary timestamps', async () => {
  const first = await getBaseResult();

  const second = await engine.calculate({
    ...BASE_INPUT,
    positionType: 'geocentric',
  });

  for (const type of REQUIRED_BOUNDARIES) {
    const a = first.events.boundaries.find(item => item.type === type);
    const b = second.events.boundaries.find(item => item.type === type);

    assert.equal(a.utc, b.utc);
    assert.equal(a.targetIndex, b.targetIndex);
  }
});

// --------------------------------------------------
// 9. RESULT COMPLETENESS
// --------------------------------------------------

test('Successful result contains positions for both celestial bodies', async () => {
  const result = await getBaseResult();

  assert.ok(result.positions.sun);
  assert.ok(result.positions.moon);
});

test('Successful result contains all Panchang indices', async () => {
  const result = await getBaseResult();

  for (const key of Object.keys(INDEX_LIMITS)) {
    assert.ok(
      Object.hasOwn(result.panchangIndices, key),
      `Missing Panchang index: ${key}`
    );
  }
});

test('Successful result contains all four daily events', async () => {
  const result = await getBaseResult();

  for (const event of REQUIRED_EVENTS) {
    assert.ok(
      Object.hasOwn(result.events, event),
      `Missing event: ${event}`
    );
  }
});

test('Successful result contains all four boundary types', async () => {
  const result = await getBaseResult();

  const types = result.events.boundaries.map(item => item.type);

  for (const type of REQUIRED_BOUNDARIES) {
    assert.ok(types.includes(type), `Missing boundary: ${type}`);
  }
});

test('Successful result has valid metadata', async () => {
  const result = await getBaseResult();

  assert.ok(result.metadata);
  assert.equal(result.metadata.engine, 'SwissEphemeris');
});


// --------------------------------------------------
// 10. BHADRA / VISHTI KARANA INTERVAL
// --------------------------------------------------

const VISHTI_KARANA_INDICES = [
  7, 14, 21, 28, 35, 42, 49, 56,
];

async function calculateBhadraAt(timestampUtc) {
  return engine.calculate({
    ...BASE_INPUT,
    timestampUtc,
    positionType: 'geocentric',
    requestedData: {
      karana: true,
      bhadraStart: true,
      bhadraEnd: true,
    },
  });
}

test('Swiss calculates both Bhadra boundaries when requested', async () => {
  const result = await calculateBhadraAt(
    BASE_INPUT.timestampUtc
  );

  assert.equal(result.status, 'success');

  assert.ok(
    result.specialRuleData,
    'Special rule data must exist'
  );

  assert.equal(
    result.specialRuleData.bhadraStart?.status,
    'FOUND',
    result.specialRuleData.bhadraStart?.reason
  );

  assert.equal(
    result.specialRuleData.bhadraEnd?.status,
    'FOUND',
    result.specialRuleData.bhadraEnd?.reason
  );
});

test('Bhadra start and end contain valid UTC timestamps', async () => {
  const result = await calculateBhadraAt(
    BASE_INPUT.timestampUtc
  );

  const start = result.specialRuleData.bhadraStart;
  const end = result.specialRuleData.bhadraEnd;

  assert.ok(Number.isFinite(Date.parse(start.utc)));
  assert.ok(Number.isFinite(Date.parse(end.utc)));
});

test('Bhadra end must occur after Bhadra start', async () => {
  const result = await calculateBhadraAt(
    BASE_INPUT.timestampUtc
  );

  const startMs = Date.parse(
    result.specialRuleData.bhadraStart.utc
  );

  const endMs = Date.parse(
    result.specialRuleData.bhadraEnd.utc
  );

  assert.ok(
    endMs > startMs,
    'Bhadra end must be later than Bhadra start'
  );
});

test('Bhadra boundaries identify the correct Vishti Karana indices', async () => {
  const result = await calculateBhadraAt(
    BASE_INPUT.timestampUtc
  );

  const startIndex =
    result.specialRuleData.bhadraStart.karanaIndex;

  const endIndex =
    result.specialRuleData.bhadraEnd.karanaIndex;

  assert.ok(
    VISHTI_KARANA_INDICES.includes(startIndex),
    `Invalid Vishti Karana start index: ${startIndex}`
  );

  assert.equal(
    endIndex,
    (startIndex + 1) % 60,
    'Bhadra end must use the next Karana index'
  );
});

test('Bhadra boundaries preserve the requested timezone', async () => {
  const result = await calculateBhadraAt(
    BASE_INPUT.timestampUtc
  );

  for (const boundary of [
    result.specialRuleData.bhadraStart,
    result.specialRuleData.bhadraEnd,
  ]) {
    assert.equal(boundary.timeZone, TIMEZONE);

    assert.equal(
      boundary.localDate,
      localDateOf(boundary.utc, TIMEZONE)
    );

    assert.ok(
      typeof boundary.localTime === 'string' &&
      boundary.localTime.length > 0
    );

    assert.ok(
      typeof boundary.localDateTime === 'string' &&
      boundary.localDateTime.length > 0
    );
  }
});

test('Bhadra metadata identifies geocentric sidereal calculation', async () => {
  const result = await calculateBhadraAt(
    BASE_INPUT.timestampUtc
  );

  const metadata = result.specialRuleData.bhadraMetadata;

  assert.ok(metadata);

  assert.equal(metadata.source, 'Swiss Ephemeris');
  assert.equal(
    metadata.coordinateSystem,
    'geocentric-sidereal'
  );

  assert.equal(
    metadata.referenceTimestampUtc,
    BASE_INPUT.timestampUtc
  );

  assert.equal(
    metadata.accuracyToleranceMs,
    1000
  );
});

test('Bhadra availability flags match calculated boundary statuses', async () => {
  const result = await calculateBhadraAt(
    BASE_INPUT.timestampUtc
  );

  assert.equal(
    result.availableData.bhadraStart,
    result.specialRuleData.bhadraStart.status === 'FOUND'
  );

  assert.equal(
    result.availableData.bhadraEnd,
    result.specialRuleData.bhadraEnd.status === 'FOUND'
  );
});

// --------------------------------------------------
// 11. BHADRA ASTRONOMICAL BOUNDARY VALIDATION
// --------------------------------------------------

const KARANA_ANGLE_SPAN = 6;
const BHADRA_ANGLE_TOLERANCE = 0.001;
const BHADRA_TRANSITION_OFFSET_MS = 5000;

async function calculateAtBhadraBoundary(timestampUtc) {
  return engine.calculate({
    ...BASE_INPUT,
    timestampUtc,
    positionType: 'geocentric',
    requestedData: {
      karana: true,
    },
  });
}

function getSiderealElongation(result) {
  const sunLongitude = result.positions?.sun?.longitude;
  const moonLongitude = result.positions?.moon?.longitude;

  assertFiniteNumber(sunLongitude, 'Sun sidereal longitude');
  assertFiniteNumber(moonLongitude, 'Moon sidereal longitude');

  return normalizeAngle(moonLongitude - sunLongitude);
}

function getBhadraBoundaryTargetAngle(karanaIndex) {
  assert.ok(
    Number.isInteger(karanaIndex) &&
    karanaIndex >= 0 &&
    karanaIndex < 60,
    `Invalid Karana index: ${karanaIndex}`
  );

  return normalizeAngle(
    karanaIndex * KARANA_ANGLE_SPAN
  );
}

async function assertBhadraBoundaryAngle(boundary) {
  const result = await calculateAtBhadraBoundary(
    boundary.utc
  );

  assert.equal(
    result.status,
    'success',
    'Swiss calculation at Bhadra boundary must succeed'
  );

  const actualAngle = getSiderealElongation(result);

  const expectedAngle = getBhadraBoundaryTargetAngle(
    boundary.karanaIndex
  );

  const difference = angularDifference(
    actualAngle,
    expectedAngle
  );

  assert.ok(
    difference <= BHADRA_ANGLE_TOLERANCE,
    [
      'Bhadra boundary does not match its Karana target angle.',
      `Actual elongation: ${actualAngle}`,
      `Expected elongation: ${expectedAngle}`,
      `Difference: ${difference}`,
      `Tolerance: ${BHADRA_ANGLE_TOLERANCE}`,
    ].join('\n')
  );
}

async function getKaranaIndexAt(timestampMs) {
  const result = await calculateAtBhadraBoundary(
    new Date(timestampMs).toISOString()
  );

  assert.equal(
    result.status,
    'success',
    'Swiss calculation around Bhadra transition must succeed'
  );

  const index = result.panchangIndices?.karana;

  assert.ok(
    Number.isInteger(index) && index >= 0 && index < 60,
    `Invalid Karana index around Bhadra transition: ${index}`
  );

  return index;
}

test('Bhadra start matches its exact 6-degree sidereal Karana boundary', async () => {
  const result = await calculateBhadraAt(
    BASE_INPUT.timestampUtc
  );

  await assertBhadraBoundaryAngle(
    result.specialRuleData.bhadraStart
  );
});

test('Bhadra end matches its exact 6-degree sidereal Karana boundary', async () => {
  const result = await calculateBhadraAt(
    BASE_INPUT.timestampUtc
  );

  await assertBhadraBoundaryAngle(
    result.specialRuleData.bhadraEnd
  );
});

test('Karana index transitions into Vishti at Bhadra start', async () => {
  const result = await calculateBhadraAt(
    BASE_INPUT.timestampUtc
  );

  const start = result.specialRuleData.bhadraStart;
  const startMs = Date.parse(start.utc);

  const beforeIndex = await getKaranaIndexAt(
    startMs - BHADRA_TRANSITION_OFFSET_MS
  );

  const afterIndex = await getKaranaIndexAt(
    startMs + BHADRA_TRANSITION_OFFSET_MS
  );

  assert.equal(
    beforeIndex,
    (start.karanaIndex + 59) % 60,
    'Karana before Bhadra start must be the preceding index'
  );

  assert.equal(
    afterIndex,
    start.karanaIndex,
    'Karana after Bhadra start must be the Vishti index'
  );
});

test('Karana index transitions out of Vishti at Bhadra end', async () => {
  const result = await calculateBhadraAt(
    BASE_INPUT.timestampUtc
  );

  const start = result.specialRuleData.bhadraStart;
  const end = result.specialRuleData.bhadraEnd;
  const endMs = Date.parse(end.utc);

  const beforeIndex = await getKaranaIndexAt(
    endMs - BHADRA_TRANSITION_OFFSET_MS
  );

  const afterIndex = await getKaranaIndexAt(
    endMs + BHADRA_TRANSITION_OFFSET_MS
  );

  assert.equal(
    beforeIndex,
    start.karanaIndex,
    'Karana before Bhadra end must still be Vishti'
  );

  assert.equal(
    afterIndex,
    end.karanaIndex,
    'Karana after Bhadra end must be the next index'
  );
});


// --------------------------------------------------
// 12. SOLAR INGRESS / SANKRANTI VALIDATION
// --------------------------------------------------

const SOLAR_INGRESS_TRANSITION_OFFSET_MS = 5000;
const SOLAR_INGRESS_ANGLE_TOLERANCE = 0.01;

async function calculateSolarIngressAt(timestampUtc) {
  return engine.calculate({
    ...BASE_INPUT,
    timestampUtc,
    positionType: 'geocentric',
    requestedData: {
      solarIngress: true,
      ingressTime: true,
    },
  });
}

function assertCanonicalUtcTimestamp(value, label) {
  assert.equal(
    typeof value,
    'string',
    `${label} must be a string`
  );

  const parsed = Date.parse(value);

  assert.ok(
    Number.isFinite(parsed),
    `${label} must be a valid UTC timestamp`
  );

  assert.equal(
    new Date(parsed).toISOString(),
    value,
    `${label} must use canonical ISO UTC format`
  );
}

function getSolarIngressEvent(result, field) {
  const event = result.specialRuleData?.[field];

  assert.ok(
    event && typeof event === 'object',
    `${field} event must exist`
  );

  assert.equal(
    event.status,
    'FOUND',
    `${field} must have FOUND status: ${event.reason ?? 'No reason supplied'}`
  );

  assertCanonicalUtcTimestamp(
    event.utc,
    `${field}.utc`
  );

  return event;
}

test('Swiss calculates solar ingress and ingress time when requested', async () => {
  const result = await calculateSolarIngressAt(
    BASE_INPUT.timestampUtc
  );

  assert.equal(
    result.status,
    'success',
    'Solar ingress calculation must succeed'
  );

  const solarIngress = getSolarIngressEvent(
    result,
    'solarIngress'
  );

  const ingressTime = getSolarIngressEvent(
    result,
    'ingressTime'
  );

  assert.equal(
    solarIngress.utc,
    ingressTime.utc,
    'Solar ingress and ingress time must identify the same instant'
  );

  assert.equal(
    result.availableData.solarIngress,
    true
  );

  assert.equal(
    result.availableData.ingressTime,
    true
  );
});

test('Solar ingress is strictly after the requested calculation instant', async () => {
  const result = await calculateSolarIngressAt(
    BASE_INPUT.timestampUtc
  );

  const event = getSolarIngressEvent(
    result,
    'solarIngress'
  );

  const difference =
    Date.parse(event.utc) -
    Date.parse(BASE_INPUT.timestampUtc);

  assert.ok(
    difference > 0,
    'Next solar ingress must be after the requested instant'
  );

  assert.ok(
    difference <= 40 * 24 * 60 * 60 * 1000,
    'Next solar ingress must be found within 40 days'
  );
});

test('Solar ingress identifies a valid 30-degree sidereal sign boundary', async () => {
  const result = await calculateSolarIngressAt(
    BASE_INPUT.timestampUtc
  );

  const event = getSolarIngressEvent(
    result,
    'solarIngress'
  );

  assert.ok(
    Number.isInteger(event.fromSignIndex) &&
    event.fromSignIndex >= 0 &&
    event.fromSignIndex < 12,
    'Solar ingress fromSignIndex must be between 0 and 11'
  );

  assert.ok(
    Number.isInteger(event.toSignIndex) &&
    event.toSignIndex >= 0 &&
    event.toSignIndex < 12,
    'Solar ingress toSignIndex must be between 0 and 11'
  );

  assert.equal(
    event.toSignIndex,
    (event.fromSignIndex + 1) % 12,
    'Solar ingress must move into the next zodiac sign'
  );

  const expectedTarget = normalizeAngle(
    event.toSignIndex * 30
  );

  assert.equal(
    event.targetLongitudeDegrees,
    expectedTarget,
    'Solar ingress target must match the next 30-degree sign boundary'
  );

  assert.equal(
    event.coordinateSystem,
    'geocentric-sidereal'
  );

  assert.equal(
    event.reference,
    AYANAMSA
  );
});

test('Solar ingress timestamp matches the exact sidereal Sun longitude transition', async () => {
  const result = await calculateSolarIngressAt(
    BASE_INPUT.timestampUtc
  );

  const event = getSolarIngressEvent(
    result,
    'solarIngress'
  );

  const ingressMs = Date.parse(event.utc);

  const before = await calculateSolarIngressAt(
    new Date(
      ingressMs - SOLAR_INGRESS_TRANSITION_OFFSET_MS
    ).toISOString()
  );

  const after = await calculateSolarIngressAt(
    new Date(
      ingressMs + SOLAR_INGRESS_TRANSITION_OFFSET_MS
    ).toISOString()
  );

  assert.equal(before.status, 'success');
  assert.equal(after.status, 'success');

  const target = event.targetLongitudeDegrees;

  const beforeLongitude =
    before.positions?.sun?.longitude;

  const afterLongitude =
    after.positions?.sun?.longitude;

  assertFiniteNumber(
    beforeLongitude,
    'Sun longitude before solar ingress'
  );

  assertFiniteNumber(
    afterLongitude,
    'Sun longitude after solar ingress'
  );

  const beforeDistance = normalizeAngle(
    target - beforeLongitude
  );

  const afterDistance = normalizeAngle(
    afterLongitude - target
  );

  assert.ok(
    beforeDistance > 0 &&
    beforeDistance < SOLAR_INGRESS_ANGLE_TOLERANCE,
    `Sun must be immediately before ingress boundary. Difference: ${beforeDistance} degrees`
  );

  assert.ok(
    afterDistance > 0 &&
    afterDistance < SOLAR_INGRESS_ANGLE_TOLERANCE,
    `Sun must be immediately after ingress boundary. Difference: ${afterDistance} degrees`
  );
});

test('Solar ingress preserves the requested timezone and local time', async () => {
  const result = await calculateSolarIngressAt(
    BASE_INPUT.timestampUtc
  );

  const event = getSolarIngressEvent(
    result,
    'solarIngress'
  );

  assert.equal(event.timeZone, TIMEZONE);

  assert.equal(
    event.localDate,
    localDateOf(event.utc)
  );

  assert.ok(
    typeof event.localTime === 'string' &&
    event.localTime.length > 0
  );

  assert.ok(
    typeof event.localDateTime === 'string' &&
    event.localDateTime.length > 0
  );
});

test('Solar ingress metadata identifies Swiss geocentric sidereal calculation', async () => {
  const result = await calculateSolarIngressAt(
    BASE_INPUT.timestampUtc
  );

  const metadata =
    result.specialRuleData?.solarIngressMetadata;

  assert.ok(
    metadata,
    'Solar ingress metadata must exist'
  );

  assert.equal(
    metadata.source,
    'Swiss Ephemeris'
  );

  assert.equal(
    metadata.coordinateSystem,
    'geocentric-sidereal'
  );

  assert.equal(
    metadata.reference,
    AYANAMSA
  );

  assert.equal(
    metadata.referenceTimestampUtc,
    BASE_INPUT.timestampUtc
  );

  assert.equal(
    metadata.accuracyToleranceMs,
    1000
  );
});

test('Solar ingress availability flags match event statuses', async () => {
  const result = await calculateSolarIngressAt(
    BASE_INPUT.timestampUtc
  );

  const solarIngress = result.specialRuleData.solarIngress;
  const ingressTime = result.specialRuleData.ingressTime;

  assert.equal(
    result.availableData.solarIngress,
    solarIngress.status === 'FOUND'
  );

  assert.equal(
    result.availableData.ingressTime,
    ingressTime.status === 'FOUND'
  );
});

test('Repeated solar ingress calculations return identical timestamps', async () => {
  const first = await calculateSolarIngressAt(
    BASE_INPUT.timestampUtc
  );

  const second = await calculateSolarIngressAt(
    BASE_INPUT.timestampUtc
  );

  assert.equal(
    first.specialRuleData.solarIngress.utc,
    second.specialRuleData.solarIngress.utc
  );

  assert.equal(
    first.specialRuleData.ingressTime.utc,
    second.specialRuleData.ingressTime.utc
  );
});
