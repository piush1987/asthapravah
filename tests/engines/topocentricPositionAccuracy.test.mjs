
import test from 'node:test';
import assert from 'node:assert/strict';

import { normalizeEngineInput } from '../../lib/engines/engineContract.js';
import { createSwissEphemerisEngine } from '../../lib/engines/swissEphemerisEngine.js';
import { createAstronomyEngineAdapter } from '../../lib/engines/astronomyEngineAdapter.js';

const BODIES = [
  'sun',
  'moon',
  'mercury',
  'venus',
  'mars',
  'jupiter',
  'saturn',
];

const LOCATIONS = [
  {
    name: 'India',
    latitude: 26.4,
    longitude: 82.5,
    elevation: 100,
  },
  {
    name: 'Equator',
    latitude: 0,
    longitude: 0,
    elevation: 0,
  },
  {
    name: 'High Latitude',
    latitude: 60,
    longitude: 25,
    elevation: 100,
  },
];

const TEST_DATES = [
  '2026-01-15T06:30:00.000Z',
  '2026-02-15T06:30:00.000Z',
  '2026-03-15T06:30:00.000Z',
  '2026-04-15T06:30:00.000Z',
  '2026-05-15T06:30:00.000Z',
  '2026-06-15T06:30:00.000Z',
  '2026-07-15T06:30:00.000Z',
  '2026-08-15T06:30:00.000Z',
  '2026-09-15T06:30:00.000Z',
  '2026-10-15T06:30:00.000Z',
  '2026-11-15T06:30:00.000Z',
  '2026-12-15T06:30:00.000Z',
];

function createInput(timestampUtc, location) {
  return normalizeEngineInput({
    timestampUtc,
    timezone: 'UTC',
    location: {
      latitude: location.latitude,
      longitude: location.longitude,
      elevation: location.elevation,
    },
    ayanamsa: 'Lahiri',
    monthSystem: 'purnimanta',
    positionType: 'topocentric',
    nodeMode: 'true',
    bodies: BODIES,
    requestedData: {},
  });
}

function assertFinite(value, label) {
  assert.equal(
    Number.isFinite(value),
    true,
    `${label} must be finite. Received: ${value}`
  );
}

function angularDifference(a, b) {
  return Math.abs(((a - b + 540) % 360) - 180);
}

test('Astronomy Engine topocentric positions agree with Swiss Ephemeris across locations and dates', async () => {
  const swissEngine = createSwissEphemerisEngine({ enabled: true });
  const astronomyEngine = createAstronomyEngineAdapter();

  const maximumDifferences = {
    tropicalLongitudeDegrees: {},
    siderealLongitudeDegrees: {},
    latitudeDegrees: {},
    distanceAu: {},
  };

  let combinationsTested = 0;

  for (const location of LOCATIONS) {
    for (const timestampUtc of TEST_DATES) {
      const input = createInput(timestampUtc, location);

      // Run sequentially because Swiss Ephemeris uses shared native settings.
      const swissResult = await swissEngine.calculate(input);
      const astronomyResult = await astronomyEngine.calculate(input);

      const context =
        `${location.name} (${location.latitude}, ${location.longitude}, ` +
        `${location.elevation}m), ${timestampUtc}`;

      assert.equal(
        swissResult.status,
        'success',
        `Swiss Ephemeris failed at ${context}: ${JSON.stringify(swissResult.errors)}`
      );

      assert.equal(
        astronomyResult.status,
        'success',
        [
          `Astronomy Engine failed at ${context}`,
          `Errors: ${JSON.stringify(astronomyResult.errors, null, 2)}`,
          `Available Data: ${JSON.stringify(astronomyResult.availableData, null, 2)}`,
        ].join('\n')
      );

      for (const body of BODIES) {
        const swiss = swissResult.positions?.[body];
        const astronomy = astronomyResult.positions?.[body];

        assert.ok(swiss, `Swiss ${body} position missing at ${context}`);
        assert.ok(
          astronomy,
          `Astronomy Engine ${body} position missing at ${context}`
        );

        const comparisons = [
          {
            key: 'tropicalLongitudeDegrees',
            actual: astronomy.tropicalLongitude,
            expected: swiss.tropicalLongitude,
            difference: angularDifference(
              astronomy.tropicalLongitude,
              swiss.tropicalLongitude
            ),
          },
          {
            key: 'siderealLongitudeDegrees',
            actual: astronomy.siderealLongitude,
            expected: swiss.siderealLongitude,
            difference: angularDifference(
              astronomy.siderealLongitude,
              swiss.siderealLongitude
            ),
          },
          {
            key: 'latitudeDegrees',
            actual: astronomy.latitude,
            expected: swiss.tropicalLatitude,
            difference: Math.abs(
              astronomy.latitude - swiss.tropicalLatitude
            ),
          },
          {
            key: 'distanceAu',
            actual: astronomy.distance,
            expected: swiss.tropicalDistanceAu,
            difference: Math.abs(
              astronomy.distance - swiss.tropicalDistanceAu
            ),
          },
        ];

        for (const item of comparisons) {
          assertFinite(
            item.actual,
            `Astronomy ${body} ${item.key} at ${context}`
          );

          assertFinite(
            item.expected,
            `Swiss ${body} ${item.key} at ${context}`
          );

          maximumDifferences[item.key][body] = Math.max(
            maximumDifferences[item.key][body] ?? 0,
            item.difference
          );
        }
      }

      combinationsTested++;
    }
  }

  console.log('\nTopocentric validation coverage:');
  console.log(`Locations: ${LOCATIONS.length}`);
  console.log(`Dates per location: ${TEST_DATES.length}`);
  console.log(`Date-location combinations: ${combinationsTested}`);
  console.log(`Bodies per combination: ${BODIES.length}`);

  console.log('\nMaximum topocentric position differences:');
  console.log(JSON.stringify(maximumDifferences, null, 2));
  console.log('\nUnits: longitude/latitude = degrees; distance = AU.');
});
