
import test from 'node:test';
import assert from 'node:assert/strict';

import {
  ASTRONOMY_STATUS,
  CALCULATION_PROFILES,
} from '../../lib/astronomy/astronomyContract.js';

import {
  createAstronomyEngineProvider,
} from '../../lib/astronomy/providers/astronomyEngineProvider.js';

import {
  createCommonAstronomy,
} from '../../lib/astronomy/createCommonAstronomy.js';

const BODIES = [
  'sun',
  'moon',
  'mars',
  'mercury',
  'jupiter',
  'venus',
  'saturn',
  'rahu',
  'ketu',
];

function createPosition(body, longitude, positionType = 'topocentric') {
  return {
    body,
    longitude,
    siderealLongitude: longitude,
    tropicalLongitude: (longitude + 24) % 360,
    latitude: 1,
    distance: 1,
    coordinateSystem: 'sidereal',
    reference: 'Lahiri',
    positionType,
  };
}

function createRawResult(overrides = {}) {
  const positions = Object.fromEntries(
    BODIES.map((body, index) => [
      body,
      createPosition(body, index * 30 + 10),
    ])
  );

  positions.ascendant = createPosition('ascendant', 15);
  positions.midheaven = createPosition('midheaven', 105);

  const geocentricPositions = Object.fromEntries(
    BODIES.map((body, index) => [
      body,
      createPosition(body, index * 30 + 20, 'geocentric'),
    ])
  );

  const housePlacements = Object.fromEntries(
    BODIES.map((body, index) => [
      body,
      {
        body,
        house: index + 1,
      },
    ])
  );

  const boundaries = [
    'tithi',
    'karana',
    'nakshatra',
    'pada',
    'yoga',
  ].map((type) => ({
    type,
    found: true,
    utc: '2026-12-13T00:00:00.000Z',
  }));

  return {
    status: 'success',

    metadata: {
      houseSystem: 'equal',
    },

    positions,
    geocentricPositions,

    ayanamsa: {
      system: 'Lahiri',
      value: 24,
      status: 'calculated',
      julianDateUt: 2461388,
      julianDateTt: 2461388,
    },

    panchangIndices: {
      tithi: 5,
      karana: 10,
      nakshatra: 12,
      pada: 2,
      yoga: 8,
    },

    panchang: {
      tithi: { index: 5 },
      karana: { index: 10 },
      nakshatra: { index: 12 },
      yoga: { index: 8 },
    },

    planetaryData: {
      speeds: {
        sun: 1,
        moon: 13,
      },
      retrograde: {
        mercury: true,
      },
      aspects: [{ type: 'conjunction' }],
      angularRelationships: Array.from(
        { length: 36 },
        (_, index) => ({ id: index + 1 })
      ),
      sunAngularSeparations: Array.from(
        { length: 8 },
        (_, index) => ({ body: BODIES[index + 1] })
      ),
      combustion: {
        mercury: true,
      },
    },

    chart: {
      houseSystem: 'equal',
      ascendant: positions.ascendant,
      midheaven: positions.midheaven,
      houseCusps: Array.from(
        { length: 12 },
        (_, index) => index * 30
      ),
      tropicalHouseCusps: Array.from(
        { length: 12 },
        (_, index) => index * 30
      ),
      housePlacements,
    },

    events: {
      sunrise: '2026-12-13T00:30:00.000Z',
      sunset: '2026-12-13T12:30:00.000Z',
      moonrise: '2026-12-13T02:00:00.000Z',
      moonset: '2026-12-13T14:00:00.000Z',
      newMoon: null,
      fullMoon: null,
      lunarPhases: {},
      boundaries,
      eventStatus: {
        moonrise: { status: 'FOUND' },
        moonset: { status: 'FOUND' },
      },
    },

    capabilities: {
      sunPosition: 'supported',
      moonPosition: 'supported',
      planetaryPositions: 'supported',
      tithiBoundary: 'supported',
      karanaBoundary: 'supported',
      nakshatraBoundary: 'supported',
      padaBoundary: 'supported',
      yogaBoundary: 'supported',
    },

    availableData: {
      sunPosition: true,
      moonPosition: true,
      planetaryPositions: true,
      tithiBoundary: true,
      karanaBoundary: true,
      nakshatraBoundary: true,
      padaBoundary: true,
      yogaBoundary: true,
    },

    requestedData: {},

    warnings: [],
    errors: [],

    accuracy: {},
    derivedAngles: {},

    ...overrides,
  };
}

function createRequest(overrides = {}) {
  return {
    timestampUtc: '2026-12-13T00:00:00.000Z',
    timezone: 'Asia/Kolkata',
    location: {
      latitude: 26.5,
      longitude: 82.6,
    },
    ayanamsa: 'Lahiri',
    positionType: 'topocentric',
    nodeMode: 'true',
    requestedBodies: [...BODIES],
    options: {
      monthSystem: 'purnimanta',
      requestedData: {
        allAngularRelationships: true,
        sunAngularSeparations: true,
      },
    },
    ...overrides,
  };
}

function createProvider(raw = createRawResult(), options = {}) {
  const calls = [];

  const engine = {
    async calculate(input) {
      calls.push(input);

      if (options.error) {
        throw options.error;
      }

      return typeof raw === 'function' ? raw(input) : raw;
    },
  };

  return {
    provider: createAstronomyEngineProvider({
      engine,
      ...options.providerOptions,
    }),
    calls,
  };
}

test('Common Astronomy registers all three production providers in priority order', () => {
  const common = createCommonAstronomy();

  const candidates = common.registry.getCandidates({
    profile: Object.values(CALCULATION_PROFILES)[0],
    includeReference: false,
  });

  const swiss = candidates.find(
    (provider) => provider.name === 'SwissEphemeris'
  );

  const ephemera = candidates.find(
    (provider) => provider.name === 'Ephemera'
  );

  const astronomyEngine = candidates.find(
    (provider) => provider.name === 'Astronomy Engine'
  );

  assert.ok(swiss);
  assert.ok(ephemera);
  assert.ok(astronomyEngine);

  assert.equal(swiss.role, 'production');
  assert.equal(ephemera.role, 'production');
  assert.equal(astronomyEngine.role, 'production');

  assert.equal(swiss.priority, 10);
  assert.equal(ephemera.priority, 20);
  assert.equal(astronomyEngine.priority, 30);

  assert.ok(
    candidates.indexOf(swiss) < candidates.indexOf(ephemera)
  );

  assert.ok(
    candidates.indexOf(ephemera) <
      candidates.indexOf(astronomyEngine)
  );
});

test('Astronomy Engine Provider exposes production identity and capabilities', () => {
  const { provider } = createProvider();

  assert.equal(provider.name, 'Astronomy Engine');
  assert.equal(provider.role, 'production');
  assert.equal(provider.priority, 30);
  assert.equal(provider.enabled, true);

  assert.deepEqual(provider.capabilities.bodies, BODIES);

  assert.ok(
    provider.capabilities.profiles.includes(
      CALCULATION_PROFILES.PANCHANG
    )
  );

  assert.ok(
    provider.capabilities.positionTypes.includes('geocentric')
  );

  assert.ok(
    provider.capabilities.positionTypes.includes('topocentric')
  );
});

test('Provider forwards normalized request fields to the engine', async () => {
  const { provider, calls } = createProvider();

  const request = createRequest();

  await provider.calculate(request);

  assert.equal(calls.length, 1);

  assert.equal(calls[0].timestampUtc, request.timestampUtc);
  assert.equal(calls[0].timezone, request.timezone);
  assert.deepEqual(calls[0].location, request.location);
  assert.equal(calls[0].ayanamsa, 'Lahiri');
  assert.equal(calls[0].monthSystem, 'purnimanta');
  assert.equal(calls[0].positionType, 'topocentric');
  assert.equal(calls[0].nodeMode, 'true');

  assert.deepEqual(calls[0].bodies, BODIES);

  assert.deepEqual(
    calls[0].requestedData,
    request.options.requestedData
  );
});

test('Provider maps all nine planetary positions', async () => {
  const { provider } = createProvider();

  const result = await provider.calculate(createRequest());

  for (const body of BODIES) {
    assert.ok(result.positions[body], `${body} position missing`);
    assert.ok(Number.isFinite(result.positions[body].longitude));
    assert.equal(result.positions[body].body, body);
    assert.equal(result.positions[body].coordinateSystem, 'sidereal');
  }

  assert.equal(result.availableData.allNinePlanetPositions, true);
});

test('Provider maps only requested planetary bodies', async () => {
  const { provider } = createProvider();

  const result = await provider.calculate(
    createRequest({
      requestedBodies: ['sun', 'moon'],
    })
  );

  assert.ok(result.positions.sun);
  assert.ok(result.positions.moon);
  assert.equal(result.positions.mars, undefined);
  assert.equal(result.availableData.allNinePlanetPositions, false);
});

test('Geocentric positions remain separate from topocentric positions', async () => {
  const { provider } = createProvider();

  const result = await provider.calculate(createRequest());

  assert.equal(result.positions.sun.positionType, 'topocentric');
  assert.equal(
    result.geocentricPositions.sun.positionType,
    'geocentric'
  );

  assert.notEqual(
    result.positions.sun.longitude,
    result.geocentricPositions.sun.longitude
  );
});

test('Missing geocentric positions are not inferred from topocentric positions', async () => {
  const raw = createRawResult({
    geocentricPositions: undefined,
  });

  const { provider } = createProvider(raw);

  const result = await provider.calculate(createRequest());

  assert.deepEqual(result.geocentricPositions, {});
  assert.ok(result.positions.sun);
});

test('Provider maps all five Panchang indices using canonical pada field', async () => {
  const { provider } = createProvider();

  const result = await provider.calculate(createRequest());

  assert.deepEqual(result.panchangIndices, {
    tithi: 5,
    karana: 10,
    nakshatra: 12,
    pada: 2,
    yoga: 8,
  });

  assert.equal(result.availableData.panchangIndices, true);
  assert.equal(result.availableData.pada, true);
});

test('Provider does not mark incomplete Panchang indices as available', async () => {
  const raw = createRawResult({
    panchangIndices: {
      tithi: 5,
      karana: 10,
      nakshatra: 12,
      pada: null,
      yoga: 8,
    },
  });

  const { provider } = createProvider(raw);

  const result = await provider.calculate(createRequest());

  assert.equal(result.panchangIndices.pada, null);
  assert.equal(result.availableData.panchangIndices, false);
});

test('Provider maps all 36 angular relationships', async () => {
  const { provider } = createProvider();

  const result = await provider.calculate(createRequest());

  assert.equal(
    result.planetaryData.angularRelationships.length,
    36
  );

  assert.equal(result.availableData.angularRelationships, true);
});

test('Provider maps all eight Sun angular separations', async () => {
  const { provider } = createProvider();

  const result = await provider.calculate(createRequest());

  assert.equal(
    result.planetaryData.sunAngularSeparations.length,
    8
  );

  assert.equal(result.availableData.sunAngularSeparations, true);
});

test('Provider does not mark incomplete angular datasets as available', async () => {
  const raw = createRawResult({
    planetaryData: {
      angularRelationships: [{ id: 1 }],
      sunAngularSeparations: [{ body: 'moon' }],
    },
  });

  const { provider } = createProvider(raw);

  const result = await provider.calculate(createRequest());

  assert.equal(result.availableData.angularRelationships, false);
  assert.equal(result.availableData.sunAngularSeparations, false);
});

test('Provider maps all nine planetary house placements', async () => {
  const { provider } = createProvider();

  const result = await provider.calculate(createRequest());

  assert.equal(
    Object.keys(result.chart.housePlacements).length,
    9
  );

  assert.equal(result.availableData.housePlacements, true);
});

test('Provider maps all twelve house cusps', async () => {
  const { provider } = createProvider();

  const result = await provider.calculate(createRequest());

  assert.equal(result.chart.houseCusps.length, 12);
  assert.equal(result.chart.tropicalHouseCusps.length, 12);
  assert.equal(result.availableData.houseCusps, true);
});

test('Provider maps ascendant and midheaven', async () => {
  const { provider } = createProvider();

  const result = await provider.calculate(createRequest());

  assert.ok(result.chart.ascendant);
  assert.ok(result.chart.midheaven);

  assert.equal(result.availableData.ascendant, true);
  assert.equal(result.availableData.midheaven, true);
});

test('Provider maps sunrise, sunset, moonrise and moonset', async () => {
  const { provider } = createProvider();

  const result = await provider.calculate(createRequest());

  assert.ok(result.events.sunrise);
  assert.ok(result.events.sunset);
  assert.ok(result.events.moonrise);
  assert.ok(result.events.moonset);

  assert.equal(result.availableData.sunriseSunset, true);
  assert.equal(result.availableData.moonriseMoonset, true);
});

test('Provider preserves all five Panchang boundary records', async () => {
  const { provider } = createProvider();

  const result = await provider.calculate(createRequest());

  assert.equal(result.events.boundaries.length, 5);

  for (const type of [
    'tithi',
    'karana',
    'nakshatra',
    'pada',
    'yoga',
  ]) {
    assert.ok(
      result.events.boundaries.some(
        (item) => item.type === type
      ),
      `${type} boundary missing`
    );
  }

  assert.equal(result.availableData.panchangBoundaries, true);
});

test('Disabled Provider returns NOT_AVAILABLE without calculating', async () => {
  const { provider, calls } = createProvider(
    createRawResult(),
    {
      providerOptions: {
        enabled: false,
      },
    }
  );

  const result = await provider.calculate(createRequest());

  assert.equal(result.status, ASTRONOMY_STATUS.NOT_AVAILABLE);
  assert.equal(calls.length, 0);
});

test('Engine NOT_AVAILABLE status is propagated', async () => {
  const { provider } = createProvider(
    createRawResult({
      status: 'not_available',
      warnings: ['Engine unavailable'],
    })
  );

  const result = await provider.calculate(createRequest());

  assert.equal(result.status, ASTRONOMY_STATUS.NOT_AVAILABLE);
  assert.deepEqual(result.warnings, ['Engine unavailable']);
});

test('Engine FAILED status throws a provider error', async () => {
  const { provider } = createProvider(
    createRawResult({
      status: 'failed',
      errors: ['Calculation failed'],
    })
  );

  await assert.rejects(
    provider.calculate(createRequest()),
    /Calculation failed/
  );
});

test('Thrown engine errors are propagated', async () => {
  const { provider } = createProvider(
    createRawResult(),
    {
      error: new Error('Injected engine failure'),
    }
  );

  await assert.rejects(
    provider.calculate(createRequest()),
    /Injected engine failure/
  );
});

test('Invalid engine output is rejected', async () => {
  const { provider } = createProvider(null);

  await assert.rejects(
    provider.calculate(createRequest()),
    /invalid result/i
  );
});

test('Provider accepts custom priority and disabled configuration', () => {
  const { provider } = createProvider(
    createRawResult(),
    {
      providerOptions: {
        priority: 40,
        enabled: false,
      },
    }
  );

  assert.equal(provider.priority, 40);
  assert.equal(provider.enabled, false);
});
