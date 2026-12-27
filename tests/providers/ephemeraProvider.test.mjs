
import test from 'node:test';
import assert from 'node:assert/strict';

import {
  ASTRONOMY_CONTRACT_VERSION,
  ASTRONOMY_STATUS,
  CALCULATION_PROFILES,
} from '../../lib/astronomy/astronomyContract.js';

import {
  createEphemeraProvider,
  EPHEMERA_PROVIDER_NAME,
} from '../../lib/astronomy/providers/ephemeraProvider.js';

import {
  createAstronomyProviderRegistry,
} from '../../lib/astronomy/astronomyProviderRegistry.js';

const BODIES = [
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

const LOCATION = {
  latitude: 26.45,
  longitude: 82.55,
  elevation: 100,
};

function createRequest(overrides = {}) {
  return {
    profile: CALCULATION_PROFILES.PANCHANG,
    timestampUtc: '2026-12-13T06:00:00.000Z',
    timezone: 'Asia/Kolkata',
    location: LOCATION,
    ayanamsa: 'Lahiri',
    coordinateSystem: 'sidereal',
    positionType: 'geocentric',
    requestedBodies: ['sun', 'moon'],
    nodeMode: null,
    options: {
      monthSystem: 'purnimanta',
      requestedData: {},
    },
    ...overrides,
  };
}

function createPosition(longitude, positionType = 'geocentric') {
  return {
    longitude,
    siderealLongitude: longitude,
    tropicalLongitude: (longitude + 24) % 360,
    latitude: 1.5,
    distance: 1.2,
    siderealSpeed: -0.5,
    longitudeSpeed: -0.5,
    latitudeSpeed: 0.01,
    distanceSpeed: 0.001,
    coordinateSystem: 'sidereal',
    positionType,
    reference: 'Lahiri',
  };
}

function createRawResult(overrides = {}) {
  const positions = {};
  const geocentricPositions = {};

  BODIES.forEach((body, index) => {
    positions[body] = createPosition(
      10 + index,
      'geocentric'
    );

    geocentricPositions[body] = createPosition(
      10 + index,
      'geocentric'
    );
  });

  const boundaries = [
    'tithi',
    'karana',
    'nakshatra',
    'pada',
    'yoga',
  ].map((type) => ({
    type,
    found: true,
    status: 'FOUND',
    utc: '2026-12-13T07:00:00.000Z',
  }));

  return {
    contractVersion: '1.1.0',
    engine: 'Ephemera',
    engineRole: 'independent',
    status: 'SUCCESS',

    positions,
    geocentricPositions,

    ayanamsa: {
      system: 'Lahiri',
      value: 24.123,
    },

    derivedIndices: {
      tithi: 5,
      karana: 10,
      nakshatra: 12,
      yoga: 8,
    },

    panchang: {
      tithi: { index: 5, name: 'Test Tithi' },
      karana: { index: 10, name: 'Test Karana' },
      nakshatra: {
        index: 12,
        name: 'Test Nakshatra',
        pada: 2,
      },
      yoga: { index: 8, name: 'Test Yoga' },
    },

    chart: {
      houseSystem: 'whole-sign',
      ascendant: { longitude: 120 },
      midheaven: { longitude: 210 },
      houseCusps: Array.from(
        { length: 12 },
        (_, index) => index * 30
      ),
      tropicalHouseCusps: Array.from(
        { length: 12 },
        (_, index) => index * 30
      ),
      housePlacements: Object.fromEntries(
        BODIES.map((body, index) => [
          body,
          (index % 12) + 1,
        ])
      ),
    },

    planetaryData: {
      aspects: [],
      angularRelationships: Array.from(
        { length: 36 },
        (_, index) => ({ id: index + 1 })
      ),
      sunAngularSeparations: Array.from(
        { length: 8 },
        (_, index) => ({ id: index + 1 })
      ),
      combustion: {
        mercury: false,
      },
    },

    events: {
      sunrise: { utc: '2026-12-13T00:30:00.000Z' },
      sunset: { utc: '2026-12-13T12:30:00.000Z' },
      moonrise: { utc: '2026-12-13T02:00:00.000Z' },
      moonset: { utc: '2026-12-13T14:00:00.000Z' },
      newMoon: null,
      fullMoon: null,
      boundaries,
      riseSet: {
        available: true,
        eventStatus: {},
      },
    },

    capabilities: {
      ascendant: 'supported',
      midheaven: 'supported',
      houses: 'supported',
      angularRelationships: 'supported',
      sunAngularSeparations: 'supported',
      combustion: 'supported',
      newMoonEvents: 'supported',
      fullMoonEvents: 'supported',
      sunrise: 'supported',
      sunset: 'supported',
      moonrise: 'supported',
      moonset: 'supported',
    },

    availableData: {},

    requestedData: {},
    warnings: [],
    errors: [],

    ...overrides,
  };
}

function createFakeEngine(rawResult, onCalculate) {
  return {
    async calculate(input) {
      onCalculate?.(input);

      if (rawResult instanceof Error) {
        throw rawResult;
      }

      return typeof rawResult === 'function'
        ? rawResult(input)
        : rawResult;
    },
  };
}

// --------------------------------------------------
// PROVIDER IDENTITY AND REGISTRATION
// --------------------------------------------------

test('Ephemera provider exposes the correct identity and priority', () => {
  const provider = createEphemeraProvider({
    engine: createFakeEngine(createRawResult()),
  });

  assert.equal(provider.name, EPHEMERA_PROVIDER_NAME);
  assert.equal(provider.name, 'Ephemera');
  assert.equal(provider.role, 'production');
  assert.equal(provider.enabled, true);
  assert.equal(provider.priority, 20);
});

test('Ephemera provider advertises all four calculation profiles', () => {
  const provider = createEphemeraProvider({
    engine: createFakeEngine(createRawResult()),
  });

  assert.deepEqual(
    provider.capabilities.profiles,
    [
      CALCULATION_PROFILES.PANCHANG,
      CALCULATION_PROFILES.PLANETARY_POSITIONS,
      CALCULATION_PROFILES.BIRTH_CHART,
      CALCULATION_PROFILES.MUHURTA,
    ]
  );
});

test('Ephemera provider registers successfully in provider registry', () => {
  const registry = createAstronomyProviderRegistry();

  const provider = createEphemeraProvider({
    engine: createFakeEngine(createRawResult()),
  });

  const registered = registry.register(provider);

  assert.equal(registered.name, EPHEMERA_PROVIDER_NAME);
  assert.equal(
    registry.getProvider(EPHEMERA_PROVIDER_NAME).priority,
    20
  );
});

// --------------------------------------------------
// PROVIDER CONFIGURATION
// --------------------------------------------------

test('Provider rejects an invalid injected engine', () => {
  assert.throws(
    () => createEphemeraProvider({ engine: {} }),
    /valid Ephemera engine/
  );
});

test('Disabled provider returns NOT_AVAILABLE without calculation', async () => {
  let called = false;

  const provider = createEphemeraProvider({
    enabled: false,
    engine: createFakeEngine(createRawResult(), () => {
      called = true;
    }),
  });

  const result = await provider.calculate(createRequest());

  assert.equal(result.status, ASTRONOMY_STATUS.NOT_AVAILABLE);
  assert.equal(called, false);
});

// --------------------------------------------------
// ENGINE INPUT MAPPING
// --------------------------------------------------

test('Provider maps normalized request fields to Ephemera input', async () => {
  let capturedInput;

  const provider = createEphemeraProvider({
    engine: createFakeEngine(
      createRawResult(),
      (input) => {
        capturedInput = input;
      }
    ),
  });

  const request = createRequest();

  await provider.calculate(request);

  assert.equal(
    capturedInput.timestampUtc,
    request.timestampUtc
  );

  assert.equal(capturedInput.timezone, request.timezone);
  assert.equal(capturedInput.ayanamsa, 'Lahiri');
  assert.equal(capturedInput.positionType, 'geocentric');
  assert.equal(capturedInput.monthSystem, 'purnimanta');

  assert.deepEqual(capturedInput.location, LOCATION);
  assert.deepEqual(capturedInput.bodies, ['sun', 'moon']);
});

test('Provider forwards requestedData without losing existing flags', async () => {
  let capturedInput;

  const requestedData = {
    tithi: true,
    nakshatra: true,
    sunrise: true,
  };

  const provider = createEphemeraProvider({
    engine: createFakeEngine(
      createRawResult(),
      (input) => {
        capturedInput = input;
      }
    ),
  });

  await provider.calculate(
    createRequest({
      options: { requestedData },
    })
  );

  assert.deepEqual(
    capturedInput.requestedData,
    requestedData
  );
});

test('Requesting non-Sun/Moon bodies enables all-nine-position calculation', async () => {
  let capturedInput;

  const provider = createEphemeraProvider({
    engine: createFakeEngine(
      createRawResult(),
      (input) => {
        capturedInput = input;
      }
    ),
  });

  await provider.calculate(
    createRequest({
      profile: CALCULATION_PROFILES.PLANETARY_POSITIONS,
      requestedBodies: BODIES,
      nodeMode: 'true',
    })
  );

  assert.equal(
    capturedInput.requestedData.allNinePlanetPositions,
    true
  );

  assert.deepEqual(capturedInput.bodies, BODIES);
  assert.equal(capturedInput.nodeMode, 'true');
});

test('Provider forwards topocentric position type without changing it', async () => {
  let capturedInput;

  const provider = createEphemeraProvider({
    engine: createFakeEngine(
      createRawResult(),
      (input) => {
        capturedInput = input;
      }
    ),
  });

  await provider.calculate(
    createRequest({
      positionType: 'topocentric',
    })
  );

  assert.equal(capturedInput.positionType, 'topocentric');
});

// --------------------------------------------------
// COMMON RESULT CONTRACT
// --------------------------------------------------

test('Provider maps engine result into Common Astronomy contract', async () => {
  const provider = createEphemeraProvider({
    engine: createFakeEngine(createRawResult()),
  });

  const result = await provider.calculate(createRequest());

  assert.equal(
    result.contractVersion,
    ASTRONOMY_CONTRACT_VERSION
  );

  assert.equal(result.metadata.engine, EPHEMERA_PROVIDER_NAME);
  assert.equal(result.metadata.sourceType, 'calculation');
  assert.equal(result.status, ASTRONOMY_STATUS.SUCCESS);

  assert.equal(result.request.profile, CALCULATION_PROFILES.PANCHANG);
  assert.equal(result.ayanamsa.system, 'Lahiri');
  assert.equal(result.ayanamsa.degrees, 24.123);

  assert.ok(Array.isArray(result.warnings));
  assert.ok(Array.isArray(result.errors));
});

test('Provider maps only requested planetary positions', async () => {
  const provider = createEphemeraProvider({
    engine: createFakeEngine(createRawResult()),
  });

  const result = await provider.calculate(
    createRequest({
      requestedBodies: ['sun', 'moon'],
    })
  );

  assert.deepEqual(
    Object.keys(result.positions),
    ['sun', 'moon']
  );

  assert.ok(result.positions.sun);
  assert.ok(result.positions.moon);
  assert.equal(result.positions.mars, undefined);
});

// --------------------------------------------------
// GEOCENTRIC AND TOPOCENTRIC SEPARATION
// --------------------------------------------------

test('Topocentric positions remain separate from geocentric measurements', async () => {
  const raw = createRawResult();

  raw.positions.sun = createPosition(101, 'topocentric');
  raw.positions.moon = createPosition(151, 'topocentric');

  raw.geocentricPositions.sun = createPosition(100);
  raw.geocentricPositions.moon = createPosition(150);

  const provider = createEphemeraProvider({
    engine: createFakeEngine(raw),
  });

  const result = await provider.calculate(
    createRequest({
      positionType: 'topocentric',
    })
  );

  assert.equal(result.positions.sun.longitude, 101);
  assert.equal(result.positions.sun.positionType, 'topocentric');

  assert.equal(result.geocentricPositions.sun.longitude, 100);
  assert.equal(
    result.geocentricPositions.sun.positionType,
    'geocentric'
  );

  assert.equal(result.positions.moon.longitude, 151);
  assert.equal(result.geocentricPositions.moon.longitude, 150);
});

test('Missing geocentric positions are not replaced by topocentric positions', async () => {
  const raw = createRawResult();

  raw.positions.sun = createPosition(101, 'topocentric');
  raw.geocentricPositions.sun = undefined;

  const provider = createEphemeraProvider({
    engine: createFakeEngine(raw),
  });

  const result = await provider.calculate(
    createRequest({
      positionType: 'topocentric',
    })
  );

  assert.equal(result.positions.sun.longitude, 101);
  assert.equal(result.geocentricPositions.sun, undefined);
});

// --------------------------------------------------
// PANCHANG MAPPING
// --------------------------------------------------

test('Provider maps all four primary Panchang indices', async () => {
  const provider = createEphemeraProvider({
    engine: createFakeEngine(createRawResult()),
  });

  const result = await provider.calculate(createRequest());

  assert.equal(result.panchangIndices.tithi, 5);
  assert.equal(result.panchangIndices.karana, 10);
  assert.equal(result.panchangIndices.nakshatra, 12);
  assert.equal(result.panchangIndices.yoga, 8);
});

test('Provider maps Nakshatra Pada separately', async () => {
  const provider = createEphemeraProvider({
    engine: createFakeEngine(createRawResult()),
  });

  const result = await provider.calculate(createRequest());

  assert.equal(result.panchangIndices.pada, 2);
});

test('Provider rejects invalid Nakshatra Pada values during mapping', async () => {
  const raw = createRawResult();
  raw.panchang.nakshatra.pada = 5;

  const provider = createEphemeraProvider({
    engine: createFakeEngine(raw),
  });

  const result = await provider.calculate(createRequest());

  assert.equal(result.panchangIndices.pada, null);
});

test('Provider preserves all engine boundary records including Pada', async () => {
  const provider = createEphemeraProvider({
    engine: createFakeEngine(createRawResult()),
  });

  const result = await provider.calculate(createRequest());

  assert.equal(result.events.boundaries.length, 5);

  assert.deepEqual(
    result.events.boundaries.map((item) => item.type),
    ['tithi', 'karana', 'nakshatra', 'pada', 'yoga']
  );
});

// --------------------------------------------------
// PLANETARY DERIVED DATA
// --------------------------------------------------

test('Provider maps all 36 angular relationships', async () => {
  const provider = createEphemeraProvider({
    engine: createFakeEngine(createRawResult()),
  });

  const result = await provider.calculate(createRequest());

  assert.equal(
    result.planetaryData.angularRelationships.length,
    36
  );
});

test('Provider maps all eight Sun angular separations', async () => {
  const provider = createEphemeraProvider({
    engine: createFakeEngine(createRawResult()),
  });

  const result = await provider.calculate(createRequest());

  assert.equal(
    result.planetaryData.sunAngularSeparations.length,
    8
  );
});

test('Provider maps planetary speeds and retrograde states from geocentric positions', async () => {
  const raw = createRawResult();

  raw.geocentricPositions.mars = {
    ...createPosition(120),
    siderealSpeed: -0.8,
  };

  raw.geocentricPositions.jupiter = {
    ...createPosition(220),
    siderealSpeed: 0.2,
  };

  const provider = createEphemeraProvider({
    engine: createFakeEngine(raw),
  });

  const result = await provider.calculate(
    createRequest({
      profile: CALCULATION_PROFILES.PLANETARY_POSITIONS,
      requestedBodies: BODIES,
      nodeMode: 'true',
    })
  );

  assert.equal(result.planetaryData.speeds.mars, -0.8);
  assert.equal(result.planetaryData.retrograde.mars, true);

  assert.equal(result.planetaryData.speeds.jupiter, 0.2);
  assert.equal(result.planetaryData.retrograde.jupiter, false);
});

test('Provider maps combustion data', async () => {
  const provider = createEphemeraProvider({
    engine: createFakeEngine(createRawResult()),
  });

  const result = await provider.calculate(createRequest());

  assert.deepEqual(
    result.planetaryData.combustion,
    { mercury: false }
  );
});

// --------------------------------------------------
// CHART AND HOUSE DATA
// --------------------------------------------------

test('Provider maps ascendant and midheaven', async () => {
  const provider = createEphemeraProvider({
    engine: createFakeEngine(createRawResult()),
  });

  const result = await provider.calculate(
    createRequest({
      profile: CALCULATION_PROFILES.BIRTH_CHART,
      requestedBodies: BODIES,
      nodeMode: 'true',
    })
  );

  assert.equal(result.ascendant.longitude, 120);
  assert.equal(result.midheaven.longitude, 210);
});

test('Provider maps all twelve house cusps', async () => {
  const provider = createEphemeraProvider({
    engine: createFakeEngine(createRawResult()),
  });

  const result = await provider.calculate(
    createRequest({
      profile: CALCULATION_PROFILES.BIRTH_CHART,
      requestedBodies: BODIES,
      nodeMode: 'true',
    })
  );

  assert.equal(result.houseCusps.length, 12);
  assert.equal(result.chart.houseCusps.length, 12);
});

test('Provider maps all nine planetary house placements', async () => {
  const provider = createEphemeraProvider({
    engine: createFakeEngine(createRawResult()),
  });

  const result = await provider.calculate(
    createRequest({
      profile: CALCULATION_PROFILES.BIRTH_CHART,
      requestedBodies: BODIES,
      nodeMode: 'true',
    })
  );

  for (const body of BODIES) {
    assert.ok(
      Number.isInteger(result.housePlacements[body]),
      `Missing house placement for ${body}`
    );
  }
});

// --------------------------------------------------
// EVENTS AND AVAILABILITY
// --------------------------------------------------

test('Provider maps sunrise, sunset, moonrise and moonset', async () => {
  const provider = createEphemeraProvider({
    engine: createFakeEngine(createRawResult()),
  });

  const result = await provider.calculate(createRequest());

  assert.ok(result.events.sunrise);
  assert.ok(result.events.sunset);
  assert.ok(result.events.moonrise);
  assert.ok(result.events.moonset);
});

test('Provider maps actual available Panchang indices', async () => {
  const provider = createEphemeraProvider({
    engine: createFakeEngine(createRawResult()),
  });

  const result = await provider.calculate(createRequest());

  assert.equal(result.availableData.panchangIndices, true);
});

test('Provider must not mark empty Panchang indices as available', async () => {
  const raw = createRawResult();

  raw.derivedIndices = {};
  raw.panchang = {};

  const provider = createEphemeraProvider({
    engine: createFakeEngine(raw),
  });

  const result = await provider.calculate(createRequest());

  assert.equal(
    result.availableData.panchangIndices,
    false,
    'Empty Panchang indices must not be reported as available.'
  );
});

test('Provider reports all-nine positions only when all nine exist', async () => {
  const raw = createRawResult();

  delete raw.positions.ketu;

  const provider = createEphemeraProvider({
    engine: createFakeEngine(raw),
  });

  const result = await provider.calculate(
    createRequest({
      profile: CALCULATION_PROFILES.PLANETARY_POSITIONS,
      requestedBodies: BODIES,
      nodeMode: 'true',
    })
  );

  assert.equal(
    result.availableData.allNinePlanetPositions,
    false
  );
});

// --------------------------------------------------
// STATUS AND ERROR HANDLING
// --------------------------------------------------

test('Engine NOT_AVAILABLE is returned as Common NOT_AVAILABLE', async () => {
  const provider = createEphemeraProvider({
    engine: createFakeEngine({
      status: 'NOT_AVAILABLE',
      message: 'Calculation unavailable.',
    }),
  });

  const result = await provider.calculate(createRequest());

  assert.equal(result.status, ASTRONOMY_STATUS.NOT_AVAILABLE);
  assert.equal(result.message, 'Calculation unavailable.');
});

test('Engine FAILED is propagated as a provider error', async () => {
  const provider = createEphemeraProvider({
    engine: createFakeEngine({
      status: 'FAILED',
      errors: ['Ephemera calculation failed.'],
    }),
  });

  await assert.rejects(
    provider.calculate(createRequest()),
    /Ephemera calculation failed/
  );
});

test('Thrown engine errors are propagated', async () => {
  const provider = createEphemeraProvider({
    engine: createFakeEngine(
      new Error('Engine internal failure.')
    ),
  });

  await assert.rejects(
    provider.calculate(createRequest()),
    /Engine internal failure/
  );
});

test('Invalid engine output is rejected', async () => {
  const provider = createEphemeraProvider({
    engine: createFakeEngine(null),
  });

  await assert.rejects(
    provider.calculate(createRequest()),
    /invalid result/
  );
});
