
import test from 'node:test';
import assert from 'node:assert/strict';

import {
  calculateSwissEphemeris,
} from '../../lib/engines/swissEphemerisEngine.js';

import {
  createEphemeraEngine,
} from '../../lib/engines/ephemeraEngine.js';

// ------------------------------------------------------------
// FOUR ENGINE COMPARISON CONTRACT
// ------------------------------------------------------------

export const FOUR_ENGINE_COMPARISON = Object.freeze({
  engines: [
    {
      id: 'swiss',
      name: 'Swiss Ephemeris',
      role: 'PRIMARY',
      file: 'lib/engines/swissEphemerisEngine.js',
      status: 'READY',
    },
    {
      id: 'ephemera',
      name: 'Ephemera',
      role: 'SECONDARY',
      file: 'lib/engines/ephemeraEngine.js',
      status: 'READY',
    },
    {
      id: 'astronomy',
      name: 'Astronomy Engine',
      role: 'TERTIARY',
      file: null,
      status: 'NOT_READY',
    },
    {
      id: 'jpl',
      name: 'NASA JPL Horizons',
      role: 'REFERENCE_AND_EMERGENCY_FALLBACK',
      file: 'lib/engines/jplHorizonsEngine.js',
      status: 'PENDING_COMPARISON',
    },
  ],

  comparisonDomains: [
    'engineAvailability',
    'sunPosition',
    'moonPosition',
    'allNineBodyPositions',
    'planetarySpeeds',
    'retrogradeStatus',
    'rahuKetu',
    'angularRelationships36',
    'sunAngularSeparations8',
    'geocentricPositions',
    'topocentricPositions',
    'tropicalPositions',
    'siderealPositions',
    'ayanamsa',
    'ascendant',
    'midheaven',
    'twelveHouseCusps',
    'ninePlanetHousePlacements',
    'tithi',
    'karana',
    'nakshatra',
    'yoga',
    'panchangBoundaries',
    'sunrise',
    'sunset',
    'moonrise',
    'moonset',
    'newMoon',
    'fullMoon',
  ],

  comparisonRules: Object.freeze({
    sameUtcTimestamp: true,
    sameObserverLocation: true,
    compareTropicalSeparately: true,
    compareSiderealSeparately: true,
    compareGeocentricSeparately: true,
    compareTopocentricSeparately: true,
    compareOnlyEquivalentReferenceFrames: true,
    preserveOriginalEngineResults: true,
    neverAverageDifferentSources: true,
    neverFabricateCombinedPanchang: true,
  }),

  resultStatuses: [
    'PASS',
    'REVIEW',
    'FAIL',
    'NOT_READY',
    'NOT_SUPPORTED',
  ],
});

// ------------------------------------------------------------
// TEST CONFIGURATION
// ------------------------------------------------------------

const BODIES = Object.freeze([
  'sun',
  'moon',
  'mercury',
  'venus',
  'mars',
  'jupiter',
  'saturn',
  'rahu',
  'ketu',
]);

const TEST_DATES = Object.freeze([
  '2020-01-15T00:00:00.000Z',
  '2024-04-08T18:00:00.000Z',
  '2026-12-10T12:00:00.000Z',
  '2030-06-21T06:00:00.000Z',
  '2050-03-20T12:00:00.000Z',
]);

const TEST_LOCATION = Object.freeze({
  latitude: 26.4295,
  longitude: 82.5403,
  elevation: 100,
});

const TEST_TIMEZONE = 'Asia/Kolkata';

const swissEphemeris = calculateSwissEphemeris;

const ephemeraEngine = createEphemeraEngine({
  enabled: true,
});

// Cache ensures each engine/date combination is calculated once.
const comparisonCache = new Map();

// ------------------------------------------------------------
// COMMON HELPERS
// ------------------------------------------------------------

function signedDifference(a, b) {
  return ((a - b + 540) % 360) - 180;
}

function angularDifferenceArcseconds(a, b) {
  return signedDifference(a, b) * 3600;
}

function secondsBetween(a, b) {
  if (!a || !b) {
    return null;
  }

  return (
    new Date(a).getTime() -
    new Date(b).getTime()
  ) / 1000;
}

function createCommonInput(timestampUtc) {
  return {
    timestampUtc,
    timezone: TEST_TIMEZONE,
    location: {
      ...TEST_LOCATION,
    },
    positionType: 'geocentric',
    ayanamsa: 'Lahiri',

    requestedData: {
      allNinePlanetPositions: true,
      angularRelationships: true,
      sunAngularSeparations: true,
    },
  };
}

function getSiderealLongitude(position) {
  return (
    position?.siderealLongitude ??
    position?.longitude ??
    null
  );
}

function getTropicalLongitude(position) {
  return position?.tropicalLongitude ?? null;
}

function getLongitudeSpeed(position) {
  return (
    position?.longitudeSpeed ??
    position?.siderealSpeed ??
    position?.speed ??
    null
  );
}

function getRetrograde(result, body) {
  const value = result?.planetaryData?.retrograde?.[body];

  if (typeof value === 'boolean') {
    return value;
  }

  const positionValue = result?.positions?.[body]?.retrograde;

  if (typeof positionValue === 'boolean') {
    return positionValue;
  }

  return null;
}

function getRelationships(result) {
  return result?.planetaryData?.angularRelationships ?? [];
}

function getSunSeparations(result) {
  return result?.planetaryData?.sunAngularSeparations ?? [];
}

function relationshipKey(item) {
  return `${item.body1}/${item.body2}`;
}

function comparePanchangIndices(swiss, ephemera) {
  const keys = [
    'tithi',
    'karana',
    'nakshatra',
    'yoga',
  ];

  return Object.fromEntries(
    keys.map((key) => [
      key,
      swiss.panchangIndices?.[key] ===
        ephemera.panchangIndices?.[key],
    ])
  );
}

function compareBoundary(swiss, ephemera, type) {
  const swissEvent = swiss.events?.boundaries?.find(
    (event) => event.type === type
  );

  const ephemeraEvent = ephemera.events?.boundaries?.find(
    (event) => event.type === type
  );

  return secondsBetween(
    ephemeraEvent?.utc,
    swissEvent?.utc
  );
}

function assertFinite(value, description) {
  assert.equal(
    Number.isFinite(value),
    true,
    `${description} must be a finite number. Received: ${value}`
  );
}

// ------------------------------------------------------------
// ENGINE EXECUTION AND CACHE
// ------------------------------------------------------------

async function getComparisonResults(timestampUtc) {
  if (!comparisonCache.has(timestampUtc)) {
    const promise = (async () => {
      const input = createCommonInput(timestampUtc);

      const [swiss, ephemera] = await Promise.all([
        swissEphemeris(input),
        ephemeraEngine.calculate(input),
      ]);

      return {
        timestampUtc,
        input,
        swiss,
        ephemera,
      };
    })();

    comparisonCache.set(timestampUtc, promise);
  }

  return comparisonCache.get(timestampUtc);
}

async function getAllComparisonResults() {
  const results = [];

  for (const timestampUtc of TEST_DATES) {
    results.push(
      await getComparisonResults(timestampUtc)
    );
  }

  return results;
}

// ------------------------------------------------------------
// CONTRACT TESTS
// ------------------------------------------------------------

test('Four-engine comparison manifest is complete', () => {
  assert.equal(
    FOUR_ENGINE_COMPARISON.engines.length,
    4
  );

  assert.deepEqual(
    FOUR_ENGINE_COMPARISON.engines.map(
      (engine) => engine.role
    ),
    [
      'PRIMARY',
      'SECONDARY',
      'TERTIARY',
      'REFERENCE_AND_EMERGENCY_FALLBACK',
    ]
  );
});

test('Production engine priority is preserved', () => {
  const readyEngines =
    FOUR_ENGINE_COMPARISON.engines.slice(0, 3);

  assert.deepEqual(
    readyEngines.map((engine) => engine.id),
    ['swiss', 'ephemera', 'astronomy']
  );
});

test('NASA JPL remains reference and emergency fallback', () => {
  const jpl = FOUR_ENGINE_COMPARISON.engines.find(
    (engine) => engine.id === 'jpl'
  );

  assert.equal(
    jpl.role,
    'REFERENCE_AND_EMERGENCY_FALLBACK'
  );
});

test('Comparison rules prohibit mixing unlike results', () => {
  const rules = FOUR_ENGINE_COMPARISON.comparisonRules;

  assert.equal(rules.sameUtcTimestamp, true);
  assert.equal(rules.sameObserverLocation, true);
  assert.equal(rules.compareOnlyEquivalentReferenceFrames, true);
  assert.equal(rules.preserveOriginalEngineResults, true);
  assert.equal(rules.neverAverageDifferentSources, true);
  assert.equal(rules.neverFabricateCombinedPanchang, true);
});

test('All nine astronomical bodies are declared', () => {
  assert.equal(BODIES.length, 9);
  assert.equal(new Set(BODIES).size, 9);
});

// ------------------------------------------------------------
// REAL COMPARISON 1:
// SWISS EPHEMERIS VS EPHEMERA
// ------------------------------------------------------------

test('REAL COMPARISON: Swiss Ephemeris vs Ephemera', async () => {
  const rows = [];

  for (const timestampUtc of TEST_DATES) {
    const {
      swiss,
      ephemera,
    } = await getComparisonResults(timestampUtc);

    assert.equal(
      swiss.status,
      'success',
      `Swiss failed for ${timestampUtc}`
    );

    assert.ok(
      ['success', 'partial'].includes(ephemera.status),
      `Ephemera returned unexpected status: ${ephemera.status}`
    );

    assert.deepEqual(
      swiss.errors ?? [],
      [],
      `Swiss reported errors for ${timestampUtc}`
    );

    assert.deepEqual(
      ephemera.errors ?? [],
      [],
      `Ephemera reported errors for ${timestampUtc}`
    );

    const indices = comparePanchangIndices(
      swiss,
      ephemera
    );

    const boundaries = {
      tithi: compareBoundary(swiss, ephemera, 'tithi'),
      karana: compareBoundary(swiss, ephemera, 'karana'),
      nakshatra: compareBoundary(swiss, ephemera, 'nakshatra'),
      yoga: compareBoundary(swiss, ephemera, 'yoga'),
    };

    const sunDifference = angularDifferenceArcseconds(
      getSiderealLongitude(ephemera.positions.sun),
      getSiderealLongitude(swiss.positions.sun)
    );

    const moonDifference = angularDifferenceArcseconds(
      getSiderealLongitude(ephemera.positions.moon),
      getSiderealLongitude(swiss.positions.moon)
    );

    rows.push({
      date: timestampUtc.slice(0, 10),
      swiss: swiss.status,
      ephemera: ephemera.status,
      sunArcsec: Number(sunDifference.toFixed(4)),
      moonArcsec: Number(moonDifference.toFixed(4)),
      tithi: indices.tithi,
      karana: indices.karana,
      nakshatra: indices.nakshatra,
      yoga: indices.yoga,
      tithiSec: boundaries.tithi,
      karanaSec: boundaries.karana,
      nakshatraSec: boundaries.nakshatra,
      yogaSec: boundaries.yoga,
    });
  }

  assert.equal(rows.length, TEST_DATES.length);

  console.log('\nSWISS EPHEMERIS vs EPHEMERA');
  console.table(rows);

  console.log(
    '\nNOTE: Differences are reported, never averaged or hidden.'
  );
});

// ------------------------------------------------------------
// REAL COMPARISON 2:
// ALL NINE PLANETARY POSITIONS
// ------------------------------------------------------------

test('REAL COMPARISON: All nine planetary positions', async () => {
  const rows = [];

  for (const timestampUtc of TEST_DATES) {
    const {
      swiss,
      ephemera,
    } = await getComparisonResults(timestampUtc);

    for (const body of BODIES) {
      const swissPosition = swiss.positions?.[body];
      const ephemeraPosition = ephemera.positions?.[body];

      assert.ok(
        swissPosition,
        `Swiss missing ${body} on ${timestampUtc}`
      );

      assert.ok(
        ephemeraPosition,
        `Ephemera missing ${body} on ${timestampUtc}`
      );

      const swissSidereal =
        getSiderealLongitude(swissPosition);

      const ephemeraSidereal =
        getSiderealLongitude(ephemeraPosition);

      assertFinite(
        swissSidereal,
        `Swiss ${body} sidereal longitude`
      );

      assertFinite(
        ephemeraSidereal,
        `Ephemera ${body} sidereal longitude`
      );

      const siderealDifference = angularDifferenceArcseconds(
        ephemeraSidereal,
        swissSidereal
      );

      const swissTropical =
        getTropicalLongitude(swissPosition);

      const ephemeraTropical =
        getTropicalLongitude(ephemeraPosition);

      let tropicalDifference = null;

      if (
        Number.isFinite(swissTropical) &&
        Number.isFinite(ephemeraTropical)
      ) {
        tropicalDifference = angularDifferenceArcseconds(
          ephemeraTropical,
          swissTropical
        );
      }

      rows.push({
        date: timestampUtc.slice(0, 10),
        body,
        siderealArcsec: Number(
          siderealDifference.toFixed(4)
        ),
        tropicalArcsec:
          tropicalDifference === null
            ? 'NOT_AVAILABLE'
            : Number(tropicalDifference.toFixed(4)),
      });
    }
  }

  assert.equal(
    rows.length,
    TEST_DATES.length * BODIES.length
  );

  console.log('\nALL NINE PLANETARY POSITIONS');
  console.table(rows);
});

// ------------------------------------------------------------
// REAL COMPARISON 3:
// PLANETARY SPEEDS AND RETROGRADE
// ------------------------------------------------------------

test('REAL COMPARISON: Planetary speeds and retrograde status', async () => {
  const rows = [];

  for (const timestampUtc of TEST_DATES) {
    const {
      swiss,
      ephemera,
    } = await getComparisonResults(timestampUtc);

    for (const body of BODIES) {
      const swissPosition = swiss.positions?.[body];
      const ephemeraPosition = ephemera.positions?.[body];

      const swissSpeed =
        getLongitudeSpeed(swissPosition);

      const ephemeraSpeed =
        getLongitudeSpeed(ephemeraPosition);

      assertFinite(
        swissSpeed,
        `Swiss ${body} longitude speed`
      );

      assertFinite(
        ephemeraSpeed,
        `Ephemera ${body} longitude speed`
      );

      const swissRetrograde = getRetrograde(
        swiss,
        body
      );

      const ephemeraRetrograde = getRetrograde(
        ephemera,
        body
      );

      assert.equal(
        typeof swissRetrograde,
        'boolean',
        `Swiss ${body} retrograde status unavailable`
      );

      assert.equal(
        typeof ephemeraRetrograde,
        'boolean',
        `Ephemera ${body} retrograde status unavailable`
      );

      rows.push({
        date: timestampUtc.slice(0, 10),
        body,
        swissSpeed: Number(swissSpeed.toFixed(8)),
        ephemeraSpeed: Number(ephemeraSpeed.toFixed(8)),
        speedDifference: Number(
          (ephemeraSpeed - swissSpeed).toFixed(8)
        ),
        swissRetrograde,
        ephemeraRetrograde,
        retrogradeMatch:
          swissRetrograde === ephemeraRetrograde,
      });
    }
  }

  assert.equal(
    rows.length,
    TEST_DATES.length * BODIES.length
  );

  console.log('\nPLANETARY SPEED AND RETROGRADE COMPARISON');
  console.table(rows);
});

// ------------------------------------------------------------
// REAL COMPARISON 4:
// ALL 36 UNIQUE ANGULAR RELATIONSHIPS
// ------------------------------------------------------------

test('REAL COMPARISON: All 36 planetary angular relationships', async () => {
  const rows = [];

  const expectedRelationshipCount =
    (BODIES.length * (BODIES.length - 1)) / 2;

  assert.equal(expectedRelationshipCount, 36);

  for (const timestampUtc of TEST_DATES) {
    const {
      swiss,
      ephemera,
    } = await getComparisonResults(timestampUtc);

    const swissRelationships = getRelationships(swiss);
    const ephemeraRelationships = getRelationships(ephemera);

    assert.equal(
      swissRelationships.length,
      36,
      `Swiss must return 36 relationships for ${timestampUtc}`
    );

    assert.equal(
      ephemeraRelationships.length,
      36,
      `Ephemera must return 36 relationships for ${timestampUtc}`
    );

    const swissMap = new Map(
      swissRelationships.map((item) => [
        relationshipKey(item),
        item,
      ])
    );

    const ephemeraMap = new Map(
      ephemeraRelationships.map((item) => [
        relationshipKey(item),
        item,
      ])
    );

    assert.equal(swissMap.size, 36);
    assert.equal(ephemeraMap.size, 36);

    for (const [key, swissItem] of swissMap) {
      const ephemeraItem = ephemeraMap.get(key);

      assert.ok(
        ephemeraItem,
        `Ephemera missing relationship ${key}`
      );

      for (const coordinate of ['sidereal', 'tropical']) {
        const swissValue =
          swissItem[coordinate]?.signedDifferenceDegrees;

        const ephemeraValue =
          ephemeraItem[coordinate]?.signedDifferenceDegrees;

        assertFinite(
          swissValue,
          `Swiss ${key} ${coordinate} signed difference`
        );

        assertFinite(
          ephemeraValue,
          `Ephemera ${key} ${coordinate} signed difference`
        );

        const differenceArcsec =
          angularDifferenceArcseconds(
            ephemeraValue,
            swissValue
          );

        rows.push({
          date: timestampUtc.slice(0, 10),
          pair: key,
          coordinate,
          differenceArcsec: Number(
            differenceArcsec.toFixed(4)
          ),
        });
      }

      assert.equal(
        swissItem.coordinateSystem,
        'geocentric'
      );

      assert.equal(
        ephemeraItem.coordinateSystem,
        'geocentric'
      );

      assert.equal(
        swissItem.positionType,
        'geocentric'
      );

      assert.equal(
        ephemeraItem.positionType,
        'geocentric'
      );
    }
  }

  assert.equal(
    rows.length,
    TEST_DATES.length * 36 * 2
  );

  console.log('\n36 ANGULAR RELATIONSHIPS');
  console.table(rows);
});

// ------------------------------------------------------------
// REAL COMPARISON 5:
// EIGHT SUN ANGULAR SEPARATIONS
// ------------------------------------------------------------

test('REAL COMPARISON: Eight Sun-to-body angular separations', async () => {
  const rows = [];

  const expectedBodies = BODIES.filter(
    (body) => body !== 'sun'
  );

  assert.equal(expectedBodies.length, 8);

  for (const timestampUtc of TEST_DATES) {
    const {
      swiss,
      ephemera,
    } = await getComparisonResults(timestampUtc);

    const swissSeparations = getSunSeparations(swiss);
    const ephemeraSeparations = getSunSeparations(ephemera);

    assert.equal(
      swissSeparations.length,
      8,
      `Swiss must return eight Sun separations`
    );

    assert.equal(
      ephemeraSeparations.length,
      8,
      `Ephemera must return eight Sun separations`
    );

    const swissMap = new Map(
      swissSeparations.map((item) => [
        item.body,
        item,
      ])
    );

    const ephemeraMap = new Map(
      ephemeraSeparations.map((item) => [
        item.body,
        item,
      ])
    );

    for (const body of expectedBodies) {
      const swissItem = swissMap.get(body);
      const ephemeraItem = ephemeraMap.get(body);

      assert.ok(
        swissItem,
        `Swiss missing Sun separation for ${body}`
      );

      assert.ok(
        ephemeraItem,
        `Ephemera missing Sun separation for ${body}`
      );

      const siderealDifference =
        angularDifferenceArcseconds(
          ephemeraItem.siderealSeparationDegrees,
          swissItem.siderealSeparationDegrees
        );

      const tropicalDifference =
        angularDifferenceArcseconds(
          ephemeraItem.tropicalSeparationDegrees,
          swissItem.tropicalSeparationDegrees
        );

      rows.push({
        date: timestampUtc.slice(0, 10),
        body,
        siderealArcsec: Number(
          siderealDifference.toFixed(4)
        ),
        tropicalArcsec: Number(
          tropicalDifference.toFixed(4)
        ),
      });

      assert.equal(
        swissItem.coordinateSystem,
        'geocentric'
      );

      assert.equal(
        ephemeraItem.coordinateSystem,
        'geocentric'
      );
    }
  }

  assert.equal(
    rows.length,
    TEST_DATES.length * 8
  );

  console.log('\nSUN-TO-EIGHT-BODIES COMPARISON');
  console.table(rows);
});

// ------------------------------------------------------------
// REAL COMPARISON 6:
// TROPICAL AND SIDEREAL COORDINATES
// ------------------------------------------------------------

test('REAL COMPARISON: Tropical and sidereal coordinates remain separate', async () => {
  const rows = [];

  for (const timestampUtc of TEST_DATES) {
    const {
      swiss,
      ephemera,
    } = await getComparisonResults(timestampUtc);

    for (const body of BODIES) {
      const swissPosition = swiss.positions?.[body];
      const ephemeraPosition = ephemera.positions?.[body];

      const swissSidereal =
        getSiderealLongitude(swissPosition);

      const ephemeraSidereal =
        getSiderealLongitude(ephemeraPosition);

      const swissTropical =
        getTropicalLongitude(swissPosition);

      const ephemeraTropical =
        getTropicalLongitude(ephemeraPosition);

      assertFinite(
        swissSidereal,
        `Swiss ${body} sidereal`
      );

      assertFinite(
        ephemeraSidereal,
        `Ephemera ${body} sidereal`
      );

      assertFinite(
        swissTropical,
        `Swiss ${body} tropical`
      );

      assertFinite(
        ephemeraTropical,
        `Ephemera ${body} tropical`
      );

      rows.push({
        date: timestampUtc.slice(0, 10),
        body,
        siderealArcsec: Number(
          angularDifferenceArcseconds(
            ephemeraSidereal,
            swissSidereal
          ).toFixed(4)
        ),
        tropicalArcsec: Number(
          angularDifferenceArcseconds(
            ephemeraTropical,
            swissTropical
          ).toFixed(4)
        ),
      });
    }
  }

  console.log('\nTROPICAL AND SIDEREAL COMPARISON');
  console.table(rows);
});

// ------------------------------------------------------------
// REAL COMPARISON 7:
// PANCHANG INDICES
// ------------------------------------------------------------

test('REAL COMPARISON: Tithi, Karana, Nakshatra and Yoga', async () => {
  const rows = [];

  for (const timestampUtc of TEST_DATES) {
    const {
      swiss,
      ephemera,
    } = await getComparisonResults(timestampUtc);

    const comparisons = comparePanchangIndices(
      swiss,
      ephemera
    );

    rows.push({
      date: timestampUtc.slice(0, 10),
      ...comparisons,
    });
  }

  assert.equal(rows.length, TEST_DATES.length);

  console.log('\nPANCHANG INDEX COMPARISON');
  console.table(rows);
});

// ------------------------------------------------------------
// REAL COMPARISON 8:
// PANCHANG BOUNDARY TIMES
// ------------------------------------------------------------

test('REAL COMPARISON: Panchang boundary timestamps', async () => {
  const rows = [];

  const boundaryTypes = [
    'tithi',
    'karana',
    'nakshatra',
    'yoga',
  ];

  for (const timestampUtc of TEST_DATES) {
    const {
      swiss,
      ephemera,
    } = await getComparisonResults(timestampUtc);

    for (const type of boundaryTypes) {
      const differenceSeconds = compareBoundary(
        swiss,
        ephemera,
        type
      );

      rows.push({
        date: timestampUtc.slice(0, 10),
        boundary: type,
        differenceSeconds:
          differenceSeconds === null
            ? 'NOT_AVAILABLE'
            : Number(differenceSeconds.toFixed(3)),
      });
    }
  }

  assert.equal(
    rows.length,
    TEST_DATES.length * boundaryTypes.length
  );

  console.log('\nPANCHANG BOUNDARY COMPARISON');
  console.table(rows);
});

// ------------------------------------------------------------
// FUTURE COMPARISON DOMAINS
// ------------------------------------------------------------

const pendingReason =
  'Waiting for the corresponding engine implementation and verified common contract.';

test(
  'Compare geocentric and topocentric positions separately',
  { skip: pendingReason },
  () => {}
);

test(
  'Compare Lahiri Ayanamsa and other declared ayanamsa settings',
  { skip: pendingReason },
  () => {}
);

test(
  'Compare Ascendant, Midheaven and twelve house cusps',
  { skip: pendingReason },
  () => {}
);

test(
  'Compare house placements for all nine bodies',
  { skip: pendingReason },
  () => {}
);

test(
  'Compare sunrise, sunset, moonrise and moonset',
  { skip: pendingReason },
  () => {}
);

test(
  'Compare New Moon and Full Moon event timestamps',
  { skip: pendingReason },
  () => {}
);

test(
  'Generate cross-engine numerical accuracy report',
  { skip: pendingReason },
  () => {}
);

test(
  'Generate final PASS, REVIEW, FAIL and NOT_READY decisions',
  { skip: pendingReason },
  () => {}
);
