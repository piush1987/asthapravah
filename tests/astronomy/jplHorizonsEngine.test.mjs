
import test from 'node:test';
import assert from 'node:assert/strict';

import {
  createJplHorizonsEngine,
  normalizeLongitude,
  extractVector,
} from '../../lib/engines/jplHorizonsEngine.js';

import {
  validateEngineResult,
  RESULT_STATUS,
} from '../../lib/engines/engineContract.js';

const TEST_TIMESTAMP = '2026-12-09T12:00:00.000Z';
const TEST_TIMEZONE = 'Asia/Kolkata';

const INPUT = {
  timestampUtc: TEST_TIMESTAMP,
  timezone: TEST_TIMEZONE,
  positionType: 'geocentric',
};

const SUN_VECTOR = {
  x: 0.5,
  y: 0.8,
  z: 0.1,
  vx: -0.014,
  vy: 0.009,
  vz: 0.001,
};

const MOON_VECTOR = {
  x: -0.002,
  y: 0.001,
  z: -0.0002,
  vx: -0.0002,
  vy: -0.0004,
  vz: 0.00001,
};

function vectorText(v, body) {
  const targetName =
    body === 'sun' ? 'Sun (10)' : 'Moon (301)';

  return [
    `Target body name: ${targetName}`,
    '$$SOE',
    '2450000.500000000 = A.D. 2026-Dec-09 12:00:00.0000 TDB',
    ` X = ${v.x.toExponential(12)} Y = ${v.y.toExponential(12)} Z = ${v.z.toExponential(12)}`,
    ` VX = ${v.vx.toExponential(12)} VY = ${v.vy.toExponential(12)} VZ = ${v.vz.toExponential(12)}`,
    '$$EOE',
  ].join('\n');
}

function makePayload(v, body) {
  return {
    result: vectorText(v, body),
  };
}

function makeResponse(payload, options = {}) {
  return {
    ok: options.ok ?? true,
    status: options.status ?? 200,
    json: async () => payload,
  };
}

function createFetchMock(options = {}) {
  const calls = [];

  const fetchImpl = async (url, init = {}) => {
    calls.push({ url: String(url), init });

    if (options.reject) {
      throw options.reject;
    }

    if (options.delay) {
      await new Promise((resolve) =>
        setTimeout(resolve, options.delay)
      );
    }

    if (options.responseFactory) {
      return options.responseFactory(String(url), init);
    }

    const parsedUrl = new URL(String(url));

    const command = parsedUrl.searchParams
      .get('COMMAND')
      ?.replace(/^['"]|['"]$/g, '');

    if (options.httpError) {
      return makeResponse(
        { error: options.apiError || 'Simulated HTTP error' },
        { ok: false, status: options.httpError }
      );
    }

    if (options.invalidJson) {
      return {
        ok: true,
        status: 200,
        json: async () => {
          throw new Error('Malformed JSON');
        },
      };
    }

    if (options.payload !== undefined) {
      return makeResponse(options.payload);
    }

    if (command === '10') {
      return makeResponse(
        makePayload(options.sunVector || SUN_VECTOR, 'sun')
      );
    }

    if (command === '301') {
      return makeResponse(
        makePayload(options.moonVector || MOON_VECTOR, 'moon')
      );
    }

    return makeResponse({ error: 'Unexpected command' });
  };

  return { fetchImpl, calls };
}

function createEngine(options = {}) {
  const mock = createFetchMock(options);

  const engine = createJplHorizonsEngine({
    enabled: true,
    timeoutMs: options.timeoutMs ?? 30000,
    fetchImpl: mock.fetchImpl,
  });

  return { engine, ...mock };
}

async function calculate(engine, input = INPUT) {
  return engine.calculate(input);
}

function assertFinitePosition(position) {
  assert.ok(position);
  assert.ok(Number.isFinite(position.longitude));
  assert.ok(Number.isFinite(position.latitude));
  assert.ok(Number.isFinite(position.distance));
  assert.ok(Number.isFinite(position.longitudeSpeed));
  assert.ok(Number.isFinite(position.latitudeSpeed));
  assert.ok(Number.isFinite(position.distanceSpeed));
}

function assertReferenceOnly(result) {
  assert.equal(result.status, RESULT_STATUS.PARTIAL);
  assert.equal(result.metadata.sourceType, 'reference');
  assert.equal(result.input.positionType, 'geocentric');
  assert.equal(result.input.ayanamsa, null);

  assert.ok(Array.isArray(result.warnings));
  assert.ok(result.warnings.length > 0);

  assert.deepEqual(result.events, {
    sunrise: null,
    sunset: null,
    moonrise: null,
    moonset: null,
    eventStatus: {},
    boundaries: [],
  });
}

// ============================================================
// 1. ENGINE IDENTITY AND CONFIGURATION
// ============================================================

test('JPL identifies itself correctly', () => {
  const { engine } = createEngine();

  assert.equal(engine.name, 'JPLHorizons');
  assert.equal(engine.version, '1.2');
  assert.equal(engine.role, 'reference');
  assert.equal(engine.enabled, true);
});

test('JPL disabled configuration is respected', () => {
  const engine = createJplHorizonsEngine({
    enabled: false,
  });

  assert.equal(engine.enabled, false);
});

test('JPL exposes longitude normalization helper', () => {
  assert.equal(typeof normalizeLongitude, 'function');
});

test('JPL exposes vector extraction helper', () => {
  assert.equal(typeof extractVector, 'function');
});

// ============================================================
// 2. DISABLED ENGINE
// ============================================================

test('Disabled JPL returns NOT_AVAILABLE', async () => {
  let apiCalls = 0;

  const engine = createJplHorizonsEngine({
    enabled: false,
    fetchImpl: async () => {
      apiCalls++;
      throw new Error('Disabled engine must not call API');
    },
  });

  const result = await calculate(engine);

  assert.equal(result.status, RESULT_STATUS.NOT_AVAILABLE);
  assert.equal(apiCalls, 0);
  assert.equal(result.metadata.engine, 'JPLHorizons');
  assert.equal(validateEngineResult(result).valid, true);
});

test('Disabled JPL does not require network access', async () => {
  const engine = createJplHorizonsEngine({
    enabled: false,
    fetchImpl: null,
  });

  const result = await calculate(engine);

  assert.equal(result.status, RESULT_STATUS.NOT_AVAILABLE);
});

// ============================================================
// 3. SUCCESSFUL REFERENCE CALCULATION
// ============================================================

test('JPL returns Sun and Moon positions', async () => {
  const { engine } = createEngine();
  const result = await calculate(engine);

  assert.ok(result.positions.sun);
  assert.ok(result.positions.moon);
});

test('JPL result is explicitly reference-only', async () => {
  const { engine } = createEngine();
  const result = await calculate(engine);

  assertReferenceOnly(result);
});

test('JPL result passes engine contract validation', async () => {
  const { engine } = createEngine();
  const result = await calculate(engine);

  const validation = validateEngineResult(result);

  assert.equal(validation.valid, true, JSON.stringify(validation.errors));
});

test('JPL metadata identifies NASA Horizons', async () => {
  const { engine } = createEngine();
  const result = await calculate(engine);

  assert.equal(result.metadata.engine, 'JPLHorizons');
  assert.equal(result.metadata.version, '1.2');
  assert.equal(result.metadata.sourceType, 'reference');
});

test('JPL preserves requested UTC timestamp', async () => {
  const { engine } = createEngine();
  const result = await calculate(engine);

  assert.equal(result.input.timestampUtc, TEST_TIMESTAMP);
});

test('JPL preserves requested timezone', async () => {
  const { engine } = createEngine();
  const result = await calculate(engine);

  assert.equal(result.input.timezone, TEST_TIMEZONE);
});

test('JPL does not invent Lahiri ayanamsa', async () => {
  const { engine } = createEngine();
  const result = await calculate(engine);

  assert.equal(result.input.ayanamsa, null);
});

test('JPL does not fabricate Panchang indices', async () => {
  const { engine } = createEngine();
  const result = await calculate(engine);

  assert.deepEqual(result.panchangIndices, {
    tithi: null,
    karana: null,
    nakshatra: null,
    yoga: null,
  });
});

test('JPL does not fabricate rise and set events', async () => {
  const { engine } = createEngine();
  const result = await calculate(engine);

  assert.deepEqual(result.events, {
    sunrise: null,
    sunset: null,
    moonrise: null,
    moonset: null,
    eventStatus: {},
    boundaries: [],
  });
});

// ============================================================
// 4. POSITION DATA VALIDATION
// ============================================================

test('Sun position contains finite astronomical values', async () => {
  const { engine } = createEngine();
  const result = await calculate(engine);

  assertFinitePosition(result.positions.sun);
});

test('Moon position contains finite astronomical values', async () => {
  const { engine } = createEngine();
  const result = await calculate(engine);

  assertFinitePosition(result.positions.moon);
});

test('Sun distance is positive', async () => {
  const { engine } = createEngine();
  const result = await calculate(engine);

  assert.ok(result.positions.sun.distance > 0);
});

test('Moon distance is positive', async () => {
  const { engine } = createEngine();
  const result = await calculate(engine);

  assert.ok(result.positions.moon.distance > 0);
});

test('Sun latitude remains within physical angular range', async () => {
  const { engine } = createEngine();
  const result = await calculate(engine);

  assert.ok(Math.abs(result.positions.sun.latitude) <= 90);
});

test('Moon latitude remains within physical angular range', async () => {
  const { engine } = createEngine();
  const result = await calculate(engine);

  assert.ok(Math.abs(result.positions.moon.latitude) <= 90);
});

test('Sun and Moon positions are not accidentally identical', async () => {
  const { engine } = createEngine();
  const result = await calculate(engine);

  assert.notEqual(
    result.positions.sun.longitude,
    result.positions.moon.longitude
  );
});

test('Sun and Moon distances are not accidentally identical', async () => {
  const { engine } = createEngine();
  const result = await calculate(engine);

  assert.notEqual(
    result.positions.sun.distance,
    result.positions.moon.distance
  );
});

test('Positions declare ecliptic coordinate system', async () => {
  const { engine } = createEngine();
  const result = await calculate(engine);

  assert.equal(result.positions.sun.coordinateSystem, 'ecliptic');
  assert.equal(result.positions.moon.coordinateSystem, 'ecliptic');
});

test('Positions declare geocentric reference', async () => {
  const { engine } = createEngine();
  const result = await calculate(engine);

  assert.equal(result.positions.sun.positionType, 'geocentric');
  assert.equal(result.positions.moon.positionType, 'geocentric');
});

test('Positions identify NASA JPL Horizons as source', async () => {
  const { engine } = createEngine();
  const result = await calculate(engine);

  assert.equal(result.positions.sun.source, 'NASA JPL Horizons');
  assert.equal(result.positions.moon.source, 'NASA JPL Horizons');
});

// ============================================================
// 5. REQUEST PARAMETER VALIDATION
// ============================================================

test('JPL makes separate requests for Sun and Moon', async () => {
  const { engine, calls } = createEngine();

  await calculate(engine);

  assert.equal(calls.length, 2);
});

test('JPL requests Sun using command 10', async () => {
  const { engine, calls } = createEngine();

  await calculate(engine);

  const commands = calls.map((call) =>
    new URL(call.url)
      .searchParams
      .get('COMMAND')
      ?.replace(/^['"]|['"]$/g, '')
  );

  assert.ok(commands.includes('10'));
});

test('JPL requests Moon using command 301', async () => {
  const { engine, calls } = createEngine();

  await calculate(engine);

  const commands = calls.map((call) =>
    new URL(call.url)
      .searchParams
      .get('COMMAND')
      ?.replace(/^['"]|['"]$/g, '')
  );

  assert.ok(commands.includes('301'));
});

test('JPL uses Earth geocenter as center', async () => {
  const { engine, calls } = createEngine();

  await calculate(engine);

  for (const call of calls) {
    assert.equal(
      new URL(call.url).searchParams.get('CENTER'),
      "'500@399'"
    );
  }
});

test('JPL requests vector ephemeris', async () => {
  const { engine, calls } = createEngine();

  await calculate(engine);

  for (const call of calls) {
    const value = new URL(call.url)
      .searchParams
      .get('EPHEM_TYPE')
      ?.replace(/^['"]|['"]$/g, '');

    assert.equal(value, 'VECTORS');
  }
});

test('JPL requests AU-D distance and velocity units', async () => {
  const { engine, calls } = createEngine();

  await calculate(engine);

  for (const call of calls) {
    const value = new URL(call.url)
      .searchParams
      .get('OUT_UNITS')
      ?.replace(/^['"]|['"]$/g, '');

    assert.equal(value, 'AU-D');
  }
});

test('JPL requests ICRF reference system', async () => {
  const { engine, calls } = createEngine();

  await calculate(engine);

  for (const call of calls) {
    const value = new URL(call.url)
      .searchParams
      .get('REF_SYSTEM')
      ?.replace(/^['"]|['"]$/g, '');

    assert.equal(value, 'ICRF');
  }
});

test('JPL requests ecliptic reference plane', async () => {
  const { engine, calls } = createEngine();

  await calculate(engine);

  for (const call of calls) {
    const value = new URL(call.url)
      .searchParams
      .get('REF_PLANE')
      ?.replace(/^['"]|['"]$/g, '');

    assert.equal(value, 'ECLIPTIC');
  }
});

test('JPL requests vector table 2', async () => {
  const { engine, calls } = createEngine();

  await calculate(engine);

  for (const call of calls) {
    assert.equal(
      new URL(call.url).searchParams.get('VEC_TABLE'),
      "'2'"
    );
  }
});

test('JPL requests JSON format', async () => {
  const { engine, calls } = createEngine();

  await calculate(engine);

  for (const call of calls) {
    assert.equal(
      new URL(call.url).searchParams.get('format'),
      'json'
    );
  }
});

// ============================================================
// 6. LONGITUDE NORMALIZATION
// ============================================================

test('Longitude zero remains zero', () => {
  assert.equal(normalizeLongitude(0), 0);
});

test('Longitude 360 wraps to zero', () => {
  assert.equal(normalizeLongitude(360), 0);
});

test('Longitude 720 wraps to zero', () => {
  assert.equal(normalizeLongitude(720), 0);
});

test('Negative longitude normalizes correctly', () => {
  assert.equal(normalizeLongitude(-10), 350);
});

test('Longitude above 360 normalizes correctly', () => {
  assert.equal(normalizeLongitude(370), 10);
});

test('Large positive longitude normalizes correctly', () => {
  assert.equal(normalizeLongitude(3600), 0);
});

test('Large negative longitude normalizes correctly', () => {
  assert.equal(normalizeLongitude(-3610), 350);
});

test('Longitude 180 remains 180', () => {
  assert.equal(normalizeLongitude(180), 180);
});

test('Longitude 359 remains within range', () => {
  assert.equal(normalizeLongitude(359), 359);
});

test('Longitude normalization rejects NaN', () => {
  assert.throws(() => normalizeLongitude(NaN));
});

test('Longitude normalization rejects Infinity', () => {
  assert.throws(() => normalizeLongitude(Infinity));
});

// ============================================================
// 7. INPUT VALIDATION
// ============================================================

test('Missing input is rejected safely', async () => {
  const { engine } = createEngine();
  const result = await calculate(engine, null);

  assert.equal(result.status, RESULT_STATUS.FAILED);
});

test('Missing timestamp is rejected safely', async () => {
  const { engine } = createEngine();

  const result = await calculate(engine, {
    timezone: TEST_TIMEZONE,
    positionType: 'geocentric',
  });

  assert.equal(result.status, RESULT_STATUS.FAILED);
});

test('Invalid timestamp is rejected safely', async () => {
  const { engine } = createEngine();

  const result = await calculate(engine, {
    ...INPUT,
    timestampUtc: 'not-a-date',
  });

  assert.equal(result.status, RESULT_STATUS.FAILED);
});

test('Timestamp without timezone is rejected', async () => {
  const { engine } = createEngine();

  const result = await calculate(engine, {
    ...INPUT,
    timestampUtc: '2026-12-09T12:00:00',
  });

  assert.equal(result.status, RESULT_STATUS.FAILED);
});

test('Invalid position type is rejected', async () => {
  const { engine } = createEngine();

  const result = await calculate(engine, {
    ...INPUT,
    positionType: 'unknown',
  });

  assert.equal(result.status, RESULT_STATUS.FAILED);
});

test('Topocentric input is rejected instead of being misrepresented', async () => {
  const { engine } = createEngine();

  const result = await calculate(engine, {
    ...INPUT,
    positionType: 'topocentric',
  });

  assert.equal(result.status, RESULT_STATUS.FAILED);
});

// ============================================================
// 8. HTTP AND NETWORK FAILURES
// ============================================================

for (const status of [400, 401, 403, 404, 408, 429, 500, 502, 503, 504]) {
  test(`HTTP ${status} does not produce SUCCESS`, async () => {
    const { engine } = createEngine({
      httpError: status,
    });

    const result = await calculate(engine);

    assert.notEqual(result.status, RESULT_STATUS.SUCCESS);
  });
}

test('Network failure does not produce SUCCESS', async () => {
  const { engine } = createEngine({
    reject: new Error('Network unavailable'),
  });

  const result = await calculate(engine);

  assert.notEqual(result.status, RESULT_STATUS.SUCCESS);
});

test('DNS failure does not produce SUCCESS', async () => {
  const { engine } = createEngine({
    reject: new Error('getaddrinfo ENOTFOUND example.invalid'),
  });

  const result = await calculate(engine);

  assert.notEqual(result.status, RESULT_STATUS.SUCCESS);
});

test('Connection refused does not produce SUCCESS', async () => {
  const { engine } = createEngine({
    reject: new Error('ECONNREFUSED'),
  });

  const result = await calculate(engine);

  assert.notEqual(result.status, RESULT_STATUS.SUCCESS);
});

// ============================================================
// 9. MALFORMED API RESPONSES
// ============================================================

test('Malformed JSON does not produce SUCCESS', async () => {
  const { engine } = createEngine({
    invalidJson: true,
  });

  const result = await calculate(engine);

  assert.notEqual(result.status, RESULT_STATUS.SUCCESS);
});

test('Empty API payload does not produce SUCCESS', async () => {
  const { engine } = createEngine({
    payload: {},
  });

  const result = await calculate(engine);

  assert.notEqual(result.status, RESULT_STATUS.SUCCESS);
});

test('API error payload does not produce SUCCESS', async () => {
  const { engine } = createEngine({
    payload: {
      error: 'Invalid command',
    },
  });

  const result = await calculate(engine);

  assert.notEqual(result.status, RESULT_STATUS.SUCCESS);
});

test('Missing result text does not produce SUCCESS', async () => {
  const { engine } = createEngine({
    payload: {
      signature: 'Horizons API',
    },
  });

  const result = await calculate(engine);

  assert.notEqual(result.status, RESULT_STATUS.SUCCESS);
});

test('Malformed vector text does not produce SUCCESS', async () => {
  const { engine } = createEngine({
    payload: {
      result: '$$SOE\nINVALID DATA\n$$EOE',
    },
  });

  const result = await calculate(engine);

  assert.notEqual(result.status, RESULT_STATUS.SUCCESS);
});

test('Missing SOE marker does not produce SUCCESS', async () => {
  const { engine } = createEngine({
    payload: {
      result: 'X = 1 Y = 2 Z = 3',
    },
  });

  const result = await calculate(engine);

  assert.notEqual(result.status, RESULT_STATUS.SUCCESS);
});

test('Missing EOE marker does not produce SUCCESS', async () => {
  const { engine } = createEngine({
    payload: {
      result: '$$SOE\nX = 1 Y = 2 Z = 3',
    },
  });

  const result = await calculate(engine);

  assert.notEqual(result.status, RESULT_STATUS.SUCCESS);
});

// ============================================================
// 10. VECTOR EXTRACTION
// ============================================================

test('Vector extraction reads valid position and velocity', () => {
  const vector = extractVector(vectorText(SUN_VECTOR));

  assert.ok(vector);
});

test('Vector extraction rejects empty text', () => {
  assert.throws(() => extractVector(''));
});

test('Vector extraction rejects missing markers', () => {
  assert.throws(() => extractVector('X = 1 Y = 2 Z = 3'));
});

test('Vector extraction rejects non-vector response', () => {
  assert.throws(() => extractVector('No vector data available'));
});

// ============================================================
// 11. REPEATABILITY AND CONCURRENCY
// ============================================================

test('Repeated calculations return consistent Sun longitude', async () => {
  const { engine } = createEngine();

  const first = await calculate(engine);
  const second = await calculate(engine);

  assert.equal(
    first.positions.sun.longitude,
    second.positions.sun.longitude
  );
});

test('Repeated calculations return consistent Moon longitude', async () => {
  const { engine } = createEngine();

  const first = await calculate(engine);
  const second = await calculate(engine);

  assert.equal(
    first.positions.moon.longitude,
    second.positions.moon.longitude
  );
});

test('Concurrent calculations do not corrupt results', async () => {
  const { engine } = createEngine();

  const results = await Promise.all(
    Array.from({ length: 5 }, () => calculate(engine))
  );

  for (const result of results) {
    assert.equal(result.status, RESULT_STATUS.PARTIAL);
    assertFinitePosition(result.positions.sun);
    assertFinitePosition(result.positions.moon);
  }
});

// ============================================================
// 12. PANCHANG ENGINE ISOLATION
// ============================================================

test('JPL cannot claim complete Panchang success', async () => {
  const { engine } = createEngine();
  const result = await calculate(engine);

  assert.notEqual(result.status, RESULT_STATUS.SUCCESS);
});

test('JPL cannot claim Lahiri sidereal coordinates', async () => {
  const { engine } = createEngine();
  const result = await calculate(engine);

  assert.equal(result.input.ayanamsa, null);
  assert.equal(result.positions.sun.reference, 'ICRF / ECLIPTIC');
  assert.equal(result.positions.moon.reference, 'ICRF / ECLIPTIC');
});

test('JPL remains an external reference engine', () => {
  const { engine } = createEngine();

  assert.equal(engine.role, 'reference');
});
