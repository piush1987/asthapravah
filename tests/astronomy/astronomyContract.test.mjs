
import test from 'node:test';
import assert from 'node:assert/strict';

import {
  ASTRONOMY_STATUS,
  CALCULATION_PROFILES,
  createEmptyAstronomyResult,
  normalizeAstronomyRequest,
  validateAstronomyResult,
} from '../../lib/astronomy/astronomyContract.js';

import {
  qualifyAstronomyResult,
} from '../../lib/astronomy/astronomyQualification.js';

const validRequest = {
  profile: CALCULATION_PROFILES.PANCHANG,
  timestampUtc: '2026-12-11T06:00:00.000Z',
  timezone: 'Asia/Kolkata',
  location: {
    latitude: 26.4,
    longitude: 82.5,
    elevation: 100,
  },
};

function createSuccessfulResult(overrides = {}) {
  const request = normalizeAstronomyRequest(validRequest);

  const result = createEmptyAstronomyResult({
    engine: 'SwissEphemeris',
    version: 'test',
    request,
  });

  result.status = ASTRONOMY_STATUS.SUCCESS;

  result.ayanamsa.degrees = 24;

  result.positions.sun = {
    longitude: 250,
    latitude: 0,
    distance: 1,
    longitudeSpeed: 1,
    coordinateSystem: 'sidereal',
    positionType: 'geocentric',
    reference: 'Lahiri',
  };

  result.positions.moon = {
    longitude: 120,
    latitude: 2,
    distance: 0.0025,
    longitudeSpeed: 13,
    coordinateSystem: 'sidereal',
    positionType: 'geocentric',
    reference: 'Lahiri',
  };

  return {
    ...result,
    ...overrides,
  };
}

test('normalizes a valid Panchang request', () => {
  const request = normalizeAstronomyRequest(validRequest);

  assert.equal(
    request.profile,
    CALCULATION_PROFILES.PANCHANG
  );

  assert.equal(
    request.ayanamsa,
    'Lahiri'
  );

  assert.equal(
    request.coordinateSystem,
    'sidereal'
  );

  assert.equal(
    request.positionType,
    'geocentric'
  );

  assert.deepEqual(
    request.requestedBodies,
    ['sun', 'moon']
  );
});

test('rejects an unsupported calculation profile', () => {
  assert.throws(
    () => normalizeAstronomyRequest({
      ...validRequest,
      profile: 'UNKNOWN_PROFILE',
    }),
    /Unsupported calculation profile/
  );
});

test('rejects a timestamp without a valid date value', () => {
  assert.throws(
    () => normalizeAstronomyRequest({
      ...validRequest,
      timestampUtc: 'not-a-date',
    }),
    /valid timestamp/
  );
});

test('rejects an invalid IANA timezone', () => {
  assert.throws(
    () => normalizeAstronomyRequest({
      ...validRequest,
      timezone: 'Invalid/Timezone',
    }),
    /Invalid timezone/
  );
});

test('requires observer location for Panchang', () => {
  assert.throws(
    () => normalizeAstronomyRequest({
      ...validRequest,
      location: null,
    }),
    /Observer location is required/
  );
});

test('rejects invalid geographic coordinates', () => {
  assert.throws(
    () => normalizeAstronomyRequest({
      ...validRequest,
      location: {
        latitude: 95,
        longitude: 82.5,
      },
    }),
    /latitude must be between/
  );
});

test('requires explicit node mode when Rahu is requested', () => {
  assert.throws(
    () => normalizeAstronomyRequest({
      profile: CALCULATION_PROFILES.PLANETARY_POSITIONS,
      timestampUtc: validRequest.timestampUtc,
      requestedBodies: ['sun', 'rahu'],
    }),
    /explicit nodeMode/
  );
});

test('accepts an explicit True node mode', () => {
  const request = normalizeAstronomyRequest({
    profile: CALCULATION_PROFILES.PLANETARY_POSITIONS,
    timestampUtc: validRequest.timestampUtc,
    requestedBodies: ['sun', 'rahu', 'ketu'],
    nodeMode: 'true',
  });

  assert.equal(request.nodeMode, 'true');
});

test('rejects duplicate requested bodies', () => {
  assert.throws(
    () => normalizeAstronomyRequest({
      ...validRequest,
      requestedBodies: ['sun', 'moon', 'sun'],
    }),
    /cannot contain duplicates/
  );
});

test('validates a complete successful astronomy result', () => {
  const result = createSuccessfulResult();

  const validation = validateAstronomyResult(result);

  assert.equal(validation.valid, true);
  assert.deepEqual(validation.errors, []);
});

test('rejects a successful result missing a requested planet position', () => {
  const result = createSuccessfulResult();

  result.positions.moon = null;

  const validation = validateAstronomyResult(result);

  assert.equal(validation.valid, false);
  assert.ok(
    validation.errors.some((error) =>
      error.includes('missing moon position')
    )
  );
});

test('rejects a result with the wrong position type', () => {
  const result = createSuccessfulResult();

  result.positions.sun.positionType = 'topocentric';

  const validation = validateAstronomyResult(result);

  assert.equal(validation.valid, false);
  assert.ok(
    validation.errors.some((error) =>
      error.includes('positionType must match')
    )
  );
});

test('rejects a result with the wrong ayanamsa reference', () => {
  const result = createSuccessfulResult();

  result.positions.sun.reference = 'Unknown';

  const validation = validateAstronomyResult(result);

  assert.equal(validation.valid, false);
  assert.ok(
    validation.errors.some((error) =>
      error.includes('reference must be Lahiri')
    )
  );
});

test('qualifies a complete result from the expected engine', () => {
  const result = createSuccessfulResult();

  const qualification = qualifyAstronomyResult(result, {
    expectedEngine: 'SwissEphemeris',
    expectedRequest: validRequest,
  });

  assert.equal(qualification.qualified, true);
  assert.equal(qualification.engine, 'SwissEphemeris');
  assert.equal(qualification.result, result);
});

test('rejects a result from an unexpected engine', () => {
  const result = createSuccessfulResult();

  const qualification = qualifyAstronomyResult(result, {
    expectedEngine: 'Ephemera',
    expectedRequest: validRequest,
  });

  assert.equal(qualification.qualified, false);
  assert.equal(qualification.result, null);
  assert.ok(
    qualification.errors.some((error) =>
      error.includes('Engine identity mismatch')
    )
  );
});

test('rejects a result calculated with different options', () => {
  const request = {
    ...validRequest,
    options: {
      houseSystem: 'whole-sign',
    },
  };

  const result = createSuccessfulResult({
    request: normalizeAstronomyRequest(request),
  });

  const qualification = qualifyAstronomyResult(result, {
    expectedEngine: 'SwissEphemeris',
    expectedRequest: {
      ...validRequest,
      options: {
        houseSystem: 'placidus',
      },
    },
  });

  assert.equal(qualification.qualified, false);
  assert.ok(
    qualification.errors.some((error) =>
      error.includes('calculation options do not match')
    )
  );
});

test('does not qualify partial results as complete results', () => {
  const result = createSuccessfulResult();

  result.status = ASTRONOMY_STATUS.PARTIAL;

  const qualification = qualifyAstronomyResult(result, {
    expectedEngine: 'SwissEphemeris',
    expectedRequest: validRequest,
  });

  assert.equal(qualification.qualified, false);
  assert.equal(qualification.result, null);
});
