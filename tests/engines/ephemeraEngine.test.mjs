
import test from 'node:test';
import assert from 'node:assert/strict';

import {
  calculateEphemeraPositions,
  createEphemeraEngine,
} from '../../lib/engines/ephemeraEngine.js';

import {
  ASTRONOMY_BODIES,
  SUN_SEPARATION_BODIES,
  ENGINE_NAMES,
  RESULT_STATUS,
  POSITION_TYPES,
  validateEngineResult,
} from '../../lib/engines/engineContract.js';

const TEST_DATE = '2026-12-09T01:06:05Z';

const LOCATION = {
  latitude: 26.45,
  longitude: 82.55,
  elevation: 100,
};

const REQUESTED_DATA = {
  allNinePlanetPositions: true,
  angularRelationships: true,
  sunAngularSeparations: true,
  ascendant: true,
  midheaven: true,
  houseCusps: true,
  housePlacements: true,
  panchangIndices: true,
  panchangBoundaries: true,
  sunrise: true,
  sunset: true,
  moonrise: true,
  moonset: true,
  newMoon: true,
  fullMoon: true,
};

const engine = createEphemeraEngine();

function createInput(overrides = {}) {
  return {
    timestampUtc: TEST_DATE,
    timezone: 'Asia/Kolkata',
    location: LOCATION,
    ayanamsa: 'Lahiri',
    monthSystem: 'purnimanta',
    positionType: POSITION_TYPES.GEOCENTRIC,
    nodeMode: 'true',
    bodies: [...ASTRONOMY_BODIES],
    requestedData: { ...REQUESTED_DATA },
    ...overrides,
  };
}

let completeResultPromise;

function getCompleteResult() {
  if (!completeResultPromise) {
    completeResultPromise = engine.calculate(createInput());
  }

  return completeResultPromise;
}

function assertFinite(value, label) {
  assert.equal(
    Number.isFinite(value),
    true,
    `${label} must be a finite number.`
  );
}

function assertLongitude(value, label) {
  assertFinite(value, label);
  assert.ok(value >= 0 && value < 360, `${label} must be from 0 to less than 360.`);
}

function assertLatitude(value, label) {
  assertFinite(value, label);
  assert.ok(value >= -90 && value <= 90, `${label} must be from -90 to 90.`);
}


function assertPosition(position, body) {
  assert.ok(position, `${body} position must exist.`);

  assertLongitude(position.longitude, `${body}.longitude`);
  assertLongitude(position.siderealLongitude, `${body}.siderealLongitude`);
  assertLongitude(position.tropicalLongitude, `${body}.tropicalLongitude`);

  assertLatitude(position.latitude, `${body}.latitude`);

  const isNonPhysicalPoint =
    /\b(rahu|ketu|ascendant|midheaven)\b/i.test(body);

  if (!isNonPhysicalPoint) {
    assertFinite(position.distance, `${body}.distance`);
    assert.ok(
      position.distance > 0,
      `${body}.distance must be positive.`
    );
  } else {
    assert.equal(
      position.distance,
      null,
      `${body}.distance must be null because it is a mathematical point.`
    );
  }

  assert.ok(
    position.positionType === POSITION_TYPES.GEOCENTRIC ||
    position.positionType === POSITION_TYPES.TOPOCENTRIC,
    `${body}.positionType must be declared.`
  );
}

function assertTimestamp(value, label) {
  assert.ok(value, `${label} must exist.`);

  const timestamp =
    typeof value === 'string'
      ? value
      : value.utc ?? value.timestampUtc ?? value.timeUtc;

  assert.ok(
    typeof timestamp === 'string' &&
    Number.isFinite(Date.parse(timestamp)),
    `${label} must contain a valid UTC timestamp.`
  );
}

function normalizeAngleDifference(value) {
  let angle = value % 360;

  if (angle > 180) angle -= 360;
  if (angle < -180) angle += 360;

  return angle;
}

function angularDifference(first, second) {
  return normalizeAngleDifference(second - first);
}

// --------------------------------------------------
// EXISTING BASIC TESTS
// --------------------------------------------------

test('Engine identifies itself as Ephemera', () => {
  assert.equal(engine.name, ENGINE_NAMES.EPHEMERA);
  assert.equal(engine.role, 'independent');
  assert.equal(typeof engine.calculate, 'function');
});

test('Engine returns valid Julian Dates', async () => {
  const result = await calculateEphemeraPositions(TEST_DATE);

  assertFinite(result.julianDate.ut, 'Julian UT');
  assertFinite(result.julianDate.tt, 'Julian TT');

  assert.ok(result.julianDate.tt > result.julianDate.ut);
});

test('Engine returns valid Lahiri Ayanamsa', async () => {
  const result = await calculateEphemeraPositions(TEST_DATE);

  assert.equal(result.ayanamsa.system, 'Lahiri');
  assertFinite(result.ayanamsa.value, 'Lahiri Ayanamsa');

  assert.ok(result.ayanamsa.value > 20);
  assert.ok(result.ayanamsa.value < 30);
});

test('Engine returns valid Sun and Moon positions', async () => {
  const result = await calculateEphemeraPositions(TEST_DATE);

  for (const body of ['sun', 'moon']) {
    const position = result[body];

    assert.ok(position, `${body} must exist.`);

    assertLongitude(position.tropicalLongitude, `${body} tropical longitude`);
    assertLongitude(position.siderealLongitude, `${body} sidereal longitude`);

    assertLatitude(position.latitude, `${body} latitude`);

    assertFinite(position.distanceAu, `${body} distance`);
    assert.ok(position.distanceAu > 0);

    assertFinite(position.longitudeSpeed, `${body} longitude speed`);
  }
});

test('Engine returns valid angular calculations', async () => {
  const result = await calculateEphemeraPositions(TEST_DATE);

  assertLongitude(result.angularData.elongation, 'Elongation');
  assertLongitude(result.angularData.yogaLongitude, 'Yoga longitude');
});

test('Engine returns valid Panchang indices', async () => {
  const result = await calculateEphemeraPositions(TEST_DATE);
  const indices = result.derivedIndices;

  assert.ok(indices.tithi >= 0 && indices.tithi <= 29);
  assert.ok(indices.karana >= 0 && indices.karana <= 59);
  assert.ok(indices.nakshatra >= 0 && indices.nakshatra <= 26);
  assert.ok(indices.yoga >= 0 && indices.yoga <= 26);

  assert.equal(indices.tithi, 0);
  assert.equal(indices.karana, 0);
  assert.equal(indices.nakshatra, 17);
  assert.equal(indices.yoga, 7);
});

test('Engine preserves the requested UTC timestamp', async () => {
  const result = await calculateEphemeraPositions(TEST_DATE);

  assert.equal(
    result.timestampUtc,
    new Date(TEST_DATE).toISOString()
  );
});

test('Engine rejects an invalid date', async () => {
  await assert.rejects(
    calculateEphemeraPositions('not-a-valid-dateZ'),
    {
      name: 'RangeError',
      message: 'Invalid dateInput.',
    }
  );
});

test('Engine rejects a date string without timezone', async () => {
  await assert.rejects(
    calculateEphemeraPositions('2026-12-09T01:06:05'),
    {
      name: 'TypeError',
      message: 'Date string must include a timezone, such as Z or +05:30.',
    }
  );
});

// --------------------------------------------------
// ENGINE RESULT CONTRACT
// --------------------------------------------------

test('Ephemera returns the correct result contract', async () => {
  const result = await getCompleteResult();

  assert.equal(result.contractVersion, '1.1.0');
  assert.equal(result.metadata.engine, ENGINE_NAMES.EPHEMERA);
  assert.equal(result.metadata.sourceType, 'calculation');

  assert.ok(
    Object.values(RESULT_STATUS).includes(result.status)
  );

  assert.equal(validateEngineResult(result).valid, true,
    validateEngineResult(result).errors.join('\n')
  );
});

test('Ephemera preserves the requested timestamp and timezone', async () => {
  const result = await getCompleteResult();

  assert.equal(
    result.input.timestampUtc,
    new Date(TEST_DATE).toISOString()
  );

  assert.equal(result.input.timezone, 'Asia/Kolkata');
});

test('Ephemera declares the requested data', async () => {
  const result = await getCompleteResult();

  for (const [key, value] of Object.entries(REQUESTED_DATA)) {
    assert.equal(value, true);
    assert.equal(
      result.requestedData[key],
      true,
      `Requested data ${key} must be recorded in the result.`
    );
  }
});

// --------------------------------------------------
// ALL NINE ASTRONOMY BODIES
// --------------------------------------------------

test('Ephemera calculates all nine astronomy body positions', async () => {
  const result = await getCompleteResult();

  for (const body of ASTRONOMY_BODIES) {
    assertPosition(result.positions[body], body);
  }
});

test('All nine positions contain finite speeds', async () => {
  const result = await getCompleteResult();

  for (const body of ASTRONOMY_BODIES) {
    assertFinite(
      result.planetaryData.speeds[body],
      `${body} speed`
    );
  }
});

test('All nine positions contain retrograde status', async () => {
  const result = await getCompleteResult();

  for (const body of ASTRONOMY_BODIES) {
    assert.equal(
      typeof result.planetaryData.retrograde[body],
      'boolean',
      `${body} retrograde status must be boolean.`
    );
  }
});

test('All nine positions use the requested geocentric coordinate system', async () => {
  const result = await getCompleteResult();

  for (const body of ASTRONOMY_BODIES) {
    assert.equal(
      result.positions[body].positionType,
      POSITION_TYPES.GEOCENTRIC,
      `${body} must be geocentric.`
    );
  }
});

// --------------------------------------------------
// RAHU AND KETU
// --------------------------------------------------

test('Rahu and Ketu are calculated as opposite nodes', async () => {
  const result = await getCompleteResult();

  const rahu = result.positions.rahu;
  const ketu = result.positions.ketu;

  assertPosition(rahu, 'rahu');
  assertPosition(ketu, 'ketu');

  const longitudeDifference = Math.abs(
    angularDifference(rahu.siderealLongitude, ketu.siderealLongitude)
  );

  assert.ok(
    Math.abs(longitudeDifference - 180) < 0.0001,
    'Ketu must be opposite Rahu by 180 degrees.'
  );
});

test('Rahu and Ketu have opposite tropical longitudes', async () => {
  const result = await getCompleteResult();

  const difference = Math.abs(
    angularDifference(
      result.positions.rahu.tropicalLongitude,
      result.positions.ketu.tropicalLongitude
    )
  );

  assert.ok(Math.abs(difference - 180) < 0.0001);
});

test('Rahu and Ketu have opposite latitudes', async () => {
  const result = await getCompleteResult();

  assert.ok(
    Math.abs(
      result.positions.rahu.latitude +
      result.positions.ketu.latitude
    ) < 0.0001
  );
});

test('Ephemera supports Mean Node mode', async () => {
  const result = await engine.calculate(
    createInput({ nodeMode: 'mean' })
  );

  assertPosition(result.positions.rahu, 'mean Rahu');
  assertPosition(result.positions.ketu, 'mean Ketu');

  assert.equal(result.input.nodeMode, 'mean');
});

test('Ephemera supports True Node mode', async () => {
  const result = await engine.calculate(
    createInput({ nodeMode: 'true' })
  );

  assertPosition(result.positions.rahu, 'true Rahu');
  assertPosition(result.positions.ketu, 'true Ketu');

  assert.equal(result.input.nodeMode, 'true');
});

// --------------------------------------------------
// 36 ANGULAR RELATIONSHIPS
// --------------------------------------------------

test('Ephemera calculates exactly 36 unique angular relationships', async () => {
  const result = await getCompleteResult();
  const relationships = result.planetaryData.angularRelationships;

  assert.ok(Array.isArray(relationships));

  assert.equal(
    relationships.length,
    36,
    'Nine bodies must produce exactly 36 unique pairs.'
  );

  const pairs = new Set();

  for (const item of relationships) {
    assert.ok(ASTRONOMY_BODIES.includes(item.body1));
    assert.ok(ASTRONOMY_BODIES.includes(item.body2));
    assert.notEqual(item.body1, item.body2);

    const pair = [item.body1, item.body2].sort().join(':');

    assert.equal(pairs.has(pair), false, `Duplicate pair: ${pair}`);
    pairs.add(pair);

    assert.equal(item.coordinateSystem, 'geocentric');
    assert.equal(item.positionType, POSITION_TYPES.GEOCENTRIC);

    for (const system of ['sidereal', 'tropical']) {
      assert.ok(item[system]);

      const signed = item[system].signedDifferenceDegrees;
      const separation = item[system].separationDegrees;

      assertFinite(signed, `${system} signed difference`);
      assertFinite(separation, `${system} separation`);

      assert.ok(signed >= -180 && signed <= 180);
      assert.ok(separation >= 0 && separation <= 180);

      assert.ok(
        Math.abs(Math.abs(signed) - separation) < 0.0001,
        `${system} separation must agree with signed difference.`
      );
    }
  }

  assert.equal(pairs.size, 36);
});

test('All expected body pairs are present in angular relationships', async () => {
  const result = await getCompleteResult();
  const relationships = result.planetaryData.angularRelationships;

  const actualPairs = new Set(
    relationships.map(
      (item) => [item.body1, item.body2].sort().join(':')
    )
  );

  for (let first = 0; first < ASTRONOMY_BODIES.length; first += 1) {
    for (
      let second = first + 1;
      second < ASTRONOMY_BODIES.length;
      second += 1
    ) {
      const pair = [
        ASTRONOMY_BODIES[first],
        ASTRONOMY_BODIES[second],
      ].sort().join(':');

      assert.ok(actualPairs.has(pair), `Missing pair: ${pair}`);
    }
  }
});

// --------------------------------------------------
// EIGHT SUN ANGULAR SEPARATIONS
// --------------------------------------------------

test('Ephemera calculates exactly eight Sun angular separations', async () => {
  const result = await getCompleteResult();
  const separations = result.planetaryData.sunAngularSeparations;

  assert.ok(Array.isArray(separations));
  assert.equal(separations.length, 8);

  const actualBodies = new Set();

  for (const item of separations) {
    assert.ok(SUN_SEPARATION_BODIES.includes(item.body));

    assert.equal(actualBodies.has(item.body), false);
    actualBodies.add(item.body);

    assertFinite(
      item.siderealSeparationDegrees,
      `${item.body} sidereal Sun separation`
    );

    assertFinite(
      item.tropicalSeparationDegrees,
      `${item.body} tropical Sun separation`
    );

    assert.ok(item.siderealSeparationDegrees >= 0);
    assert.ok(item.siderealSeparationDegrees <= 180);

    assert.ok(item.tropicalSeparationDegrees >= 0);
    assert.ok(item.tropicalSeparationDegrees <= 180);

    assert.equal(item.coordinateSystem, 'geocentric');
    assert.equal(item.positionType, POSITION_TYPES.GEOCENTRIC);
  }

  for (const body of SUN_SEPARATION_BODIES) {
    assert.ok(actualBodies.has(body), `Missing Sun separation for ${body}`);
  }
});

// --------------------------------------------------
// ASCENDANT, MIDHEAVEN AND HOUSE CUSPS
// --------------------------------------------------

test('Ephemera calculates Ascendant', async () => {
  const result = await getCompleteResult();

  assertPosition(result.chart.ascendant, 'ascendant');
});

test('Ephemera calculates Midheaven', async () => {
  const result = await getCompleteResult();

  assertPosition(result.chart.midheaven, 'midheaven');
});

test('Ephemera calculates all twelve sidereal house cusps', async () => {
  const result = await getCompleteResult();
  const cusps = result.chart.houseCusps;

  assert.ok(Array.isArray(cusps));
  assert.equal(cusps.length, 12);

  cusps.forEach((cusp, index) => {
    assertLongitude(cusp, `Sidereal house cusp ${index + 1}`);
  });
});

test('Ephemera calculates all twelve tropical house cusps', async () => {
  const result = await getCompleteResult();
  const cusps = result.chart.tropicalHouseCusps;

  assert.ok(Array.isArray(cusps));
  assert.equal(cusps.length, 12);

  cusps.forEach((cusp, index) => {
    assertLongitude(cusp, `Tropical house cusp ${index + 1}`);
  });
});

test('Ephemera identifies the house system', async () => {
  const result = await getCompleteResult();

  assert.equal(typeof result.chart.houseSystem, 'string');
  assert.ok(result.chart.houseSystem.trim().length > 0);
});

test('Ephemera calculates house placements for all nine bodies', async () => {
  const result = await getCompleteResult();
  const placements = result.chart.housePlacements;

  assert.ok(placements);

  for (const body of ASTRONOMY_BODIES) {
    assert.ok(
      Number.isInteger(placements[body]),
      `${body} house placement must be an integer.`
    );

    assert.ok(
      placements[body] >= 1 && placements[body] <= 12,
      `${body} house placement must be between 1 and 12.`
    );
  }

  assert.equal(Object.keys(placements).length, 9);
});

// --------------------------------------------------
// GEOCENTRIC AND TOPOCENTRIC ISOLATION
// --------------------------------------------------

test('Geocentric positions are explicitly identified', async () => {
  const result = await getCompleteResult();

  for (const body of ASTRONOMY_BODIES) {
    assert.equal(
      result.positions[body].positionType,
      POSITION_TYPES.GEOCENTRIC
    );
  }
});

test('Ephemera calculates topocentric Sun and Moon positions', async () => {
  const result = await engine.calculate(
    createInput({
      positionType: POSITION_TYPES.TOPOCENTRIC,
    })
  );

  for (const body of ['sun', 'moon']) {
    assertPosition(result.positions[body], body);

    assert.equal(
      result.positions[body].positionType,
      POSITION_TYPES.TOPOCENTRIC
    );
  }
});

test('Topocentric calculation preserves observer location', async () => {
  const result = await engine.calculate(
    createInput({
      positionType: POSITION_TYPES.TOPOCENTRIC,
    })
  );

  assert.deepEqual(result.input.location, LOCATION);
});

test('Topocentric positions differ from geocentric positions', async () => {
  const geocentric = await getCompleteResult();

  const topocentric = await engine.calculate(
    createInput({
      positionType: POSITION_TYPES.TOPOCENTRIC,
    })
  );

  for (const body of ['sun', 'moon']) {
    const difference = Math.abs(
      angularDifference(
        geocentric.positions[body].tropicalLongitude,
        topocentric.positions[body].tropicalLongitude
      )
    );

    assert.ok(
      difference > 0.0000001,
      `${body} topocentric and geocentric longitudes should be distinguishable.`
    );
  }
});

// --------------------------------------------------
// PANCHANG INDICES
// --------------------------------------------------

test('Ephemera returns all four Panchang indices', async () => {
  const result = await getCompleteResult();

  for (const key of ['tithi', 'karana', 'nakshatra', 'yoga']) {
    assert.ok(
      Number.isInteger(result.panchangIndices[key]),
      `${key} must be an integer.`
    );
  }
});

test('Tithi index remains within 0 to 29', async () => {
  const result = await getCompleteResult();

  assert.ok(
    result.panchangIndices.tithi >= 0 &&
    result.panchangIndices.tithi <= 29
  );
});

test('Karana index remains within 0 to 59', async () => {
  const result = await getCompleteResult();

  assert.ok(
    result.panchangIndices.karana >= 0 &&
    result.panchangIndices.karana <= 59
  );
});

test('Nakshatra index remains within 0 to 26', async () => {
  const result = await getCompleteResult();

  assert.ok(
    result.panchangIndices.nakshatra >= 0 &&
    result.panchangIndices.nakshatra <= 26
  );
});

test('Yoga index remains within 0 to 26', async () => {
  const result = await getCompleteResult();

  assert.ok(
    result.panchangIndices.yoga >= 0 &&
    result.panchangIndices.yoga <= 26
  );
});

// --------------------------------------------------
// PANCHANG BOUNDARIES
// --------------------------------------------------


test('Ephemera returns all four Panchang boundary types', async () => {
  const result = await getCompleteResult();
  const boundaries = result.events.boundaries;

  assert.ok(Array.isArray(boundaries));

  const types = boundaries.map((item) => item.type);

  for (const type of ['tithi', 'karana', 'nakshatra', 'yoga']) {
    assert.ok(types.includes(type), `Missing ${type} boundary.`);
  }

  // Additional boundary types such as 'pada' are allowed.
  assert.ok(boundaries.length >= 4);

  // Every boundary type must be unique.
  assert.equal(new Set(types).size, types.length);
});


test('Every Panchang boundary has a valid UTC timestamp', async () => {
  const result = await getCompleteResult();

  for (const boundary of result.events.boundaries) {
    assertTimestamp(boundary, `${boundary.type} boundary`);
  }
});

test('Tithi boundary uses a twelve-degree interval', async () => {
  const result = await getCompleteResult();

  const boundary = result.events.boundaries.find(
    (item) => item.type === 'tithi'
  );

  assert.ok(boundary);

  assert.ok(
    Math.abs(
      boundary.endAngle - boundary.startAngle - 12
    ) < 0.0001
  );
});

test('Karana boundary uses a six-degree interval', async () => {
  const result = await getCompleteResult();

  const boundary = result.events.boundaries.find(
    (item) => item.type === 'karana'
  );

  assert.ok(boundary);

  assert.ok(
    Math.abs(
      boundary.endAngle - boundary.startAngle - 6
    ) < 0.0001
  );
});

test('Nakshatra boundary uses 360 divided by 27 degrees', async () => {
  const result = await getCompleteResult();

  const boundary = result.events.boundaries.find(
    (item) => item.type === 'nakshatra'
  );

  assert.ok(boundary);

  assert.ok(
    Math.abs(
      boundary.endAngle - boundary.startAngle - (360 / 27)
    ) < 0.0001
  );
});

test('Yoga boundary uses 360 divided by 27 degrees', async () => {
  const result = await getCompleteResult();

  const boundary = result.events.boundaries.find(
    (item) => item.type === 'yoga'
  );

  assert.ok(boundary);

  assert.ok(
    Math.abs(
      boundary.endAngle - boundary.startAngle - (360 / 27)
    ) < 0.0001
  );
});

// --------------------------------------------------
// SUNRISE, SUNSET, MOONRISE AND MOONSET
// --------------------------------------------------

test('Ephemera returns all four daily rise and set events', async () => {
  const result = await getCompleteResult();

  assertTimestamp(result.events.sunrise, 'Sunrise');
  assertTimestamp(result.events.sunset, 'Sunset');
  assertTimestamp(result.events.moonrise, 'Moonrise');
  assertTimestamp(result.events.moonset, 'Moonset');
});

test('Sunrise occurs before sunset', async () => {
  const result = await getCompleteResult();

  const sunriseValue = result.events.sunrise;
  const sunsetValue = result.events.sunset;

  const sunrise = Date.parse(
    typeof sunriseValue === 'string'
      ? sunriseValue
      : sunriseValue.utc ?? sunriseValue.timestampUtc ?? sunriseValue.timeUtc
  );

  const sunset = Date.parse(
    typeof sunsetValue === 'string'
      ? sunsetValue
      : sunsetValue.utc ?? sunsetValue.timestampUtc ?? sunsetValue.timeUtc
  );

  assert.ok(Number.isFinite(sunrise), 'Sunrise timestamp must be valid.');
  assert.ok(Number.isFinite(sunset), 'Sunset timestamp must be valid.');
  assert.ok(sunrise < sunset, 'Sunrise must occur before sunset.');
});

test('Rise and set events are not identical', async () => {
  const result = await getCompleteResult();

  function getTimestamp(value) {
    return typeof value === 'string'
      ? value
      : value?.utc ?? value?.timestampUtc ?? value?.timeUtc;
  }

  const sunrise = getTimestamp(result.events.sunrise);
  const sunset = getTimestamp(result.events.sunset);
  const moonrise = getTimestamp(result.events.moonrise);
  const moonset = getTimestamp(result.events.moonset);

  assert.ok(sunrise, 'Sunrise must exist.');
  assert.ok(sunset, 'Sunset must exist.');
  assert.ok(moonrise, 'Moonrise must exist.');
  assert.ok(moonset, 'Moonset must exist.');

  assert.notEqual(sunrise, sunset);
  assert.notEqual(moonrise, moonset);
});

// --------------------------------------------------
// NEW MOON AND FULL MOON
// --------------------------------------------------

test('Ephemera calculates the next New Moon event', async () => {
  const result = await getCompleteResult();

  assert.ok(result.events.newMoon);
  assertTimestamp(result.events.newMoon.next, 'Next New Moon');
});

test('Ephemera calculates the next Full Moon event', async () => {
  const result = await getCompleteResult();

  assert.ok(result.events.fullMoon);
  assertTimestamp(result.events.fullMoon.next, 'Next Full Moon');
});

test('New Moon and Full Moon timestamps are distinct', async () => {
  const result = await getCompleteResult();

  assert.notEqual(
    result.events.newMoon.next.utc,
    result.events.fullMoon.next.utc
  );
});

// --------------------------------------------------
// DATA AVAILABILITY
// --------------------------------------------------

test('Ephemera declares all requested planetary data available', async () => {
  const result = await getCompleteResult();

  for (const body of ASTRONOMY_BODIES) {
    assert.equal(
      result.availableData[body],
      true,
      `${body} availability must be true.`
    );
  }
});

test('Ephemera declares angular relationships available', async () => {
  const result = await getCompleteResult();

  assert.equal(result.availableData.angularRelationships, true);
});

test('Ephemera declares Sun angular separations available', async () => {
  const result = await getCompleteResult();

  assert.equal(result.availableData.sunAngularSeparations, true);
});

test('Ephemera declares house chart data available', async () => {
  const result = await getCompleteResult();

  assert.equal(result.availableData.ascendant, true);
  assert.equal(result.availableData.midheaven, true);
  assert.equal(result.availableData.houseCusps, true);
  assert.equal(result.availableData.housePlacements, true);
});

test('Ephemera declares Panchang indices and boundaries available', async () => {
  const result = await getCompleteResult();

  assert.equal(result.availableData.panchangIndices, true);
  assert.equal(result.availableData.panchangBoundaries, true);
});

test('Ephemera declares rise and set events available', async () => {
  const result = await getCompleteResult();

  assert.equal(result.availableData.sunrise, true);
  assert.equal(result.availableData.sunset, true);
  assert.equal(result.availableData.moonrise, true);
  assert.equal(result.availableData.moonset, true);
});

test('Ephemera declares lunation events available', async () => {
  const result = await getCompleteResult();

  assert.equal(result.availableData.newMoon, true);
  assert.equal(result.availableData.fullMoon, true);
  assert.equal(result.availableData.lunationEvents, true);
});

// --------------------------------------------------
// REPEATABILITY
// --------------------------------------------------

test('Repeated calculations return identical planetary positions', async () => {
  const first = await engine.calculate(createInput());
  const second = await engine.calculate(createInput());

  for (const body of ASTRONOMY_BODIES) {
    assert.equal(
      first.positions[body]?.siderealLongitude,
      second.positions[body]?.siderealLongitude,
      `${body} sidereal longitude must be repeatable.`
    );

    assert.equal(
      first.positions[body]?.tropicalLongitude,
      second.positions[body]?.tropicalLongitude,
      `${body} tropical longitude must be repeatable.`
    );
  }
});

test('Repeated calculations return identical Panchang indices', async () => {
  const first = await engine.calculate(createInput());
  const second = await engine.calculate(createInput());

  assert.deepEqual(
    first.panchangIndices,
    second.panchangIndices
  );
});
