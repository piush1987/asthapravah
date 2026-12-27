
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
  'rahu',
  'ketu',
];

const SPEED_TOLERANCE_DEGREES_PER_DAY = 0.02;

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

function createInput(timestampUtc) {
  return normalizeEngineInput({
    timestampUtc,
    timezone: 'Asia/Kolkata',
    location: {
      latitude: 26.4,
      longitude: 82.5,
      elevation: 100,
    },
    ayanamsa: 'Lahiri',
    monthSystem: 'purnimanta',
    positionType: 'geocentric',
    nodeMode: 'true',
    bodies: BODIES,
    requestedData: {},
  });
}

function assertFiniteSpeed(value, label) {
  assert.equal(
    Number.isFinite(value),
    true,
    `${label} must be a finite number. Received: ${value}`
  );
}

function assertSpeedClose(actual, expected, label) {
  const difference = Math.abs(actual - expected);

  assert.ok(
    difference <= SPEED_TOLERANCE_DEGREES_PER_DAY,
    `${label}: difference ${difference}°/day exceeds tolerance ` +
      `${SPEED_TOLERANCE_DEGREES_PER_DAY}°/day. ` +
      `Astronomy Engine=${actual}, Swiss Ephemeris=${expected}`
  );
}

test('Astronomy Engine planetary speeds agree with Swiss Ephemeris', async () => {
  const swissEngine = createSwissEphemerisEngine({ enabled: true });
  const astronomyEngine = createAstronomyEngineAdapter();

  const maximumDifferences = {
    sidereal: {},
    tropical: {},
  };

  for (const timestampUtc of TEST_DATES) {
    const input = createInput(timestampUtc);

    // Run sequentially because Swiss Ephemeris uses shared native settings.
    const swissResult = await swissEngine.calculate(input);
    const astronomyResult = await astronomyEngine.calculate(input);

    assert.equal(
      swissResult.status,
      'success',
      `Swiss Ephemeris failed at ${timestampUtc}`
    );

    assert.equal(
      astronomyResult.status,
      'success',
      [
        `Astronomy Engine failed at ${timestampUtc}`,
        `Errors: ${JSON.stringify(astronomyResult.errors, null, 2)}`,
        `Available Data: ${JSON.stringify(astronomyResult.availableData, null, 2)}`,
      ].join('\n')
    );

    for (const body of BODIES) {
      const swiss = swissResult.positions?.[body];
      const astronomy = astronomyResult.positions?.[body];

      assert.ok(swiss, `Swiss position missing for ${body} at ${timestampUtc}`);
      assert.ok(
        astronomy,
        `Astronomy Engine position missing for ${body} at ${timestampUtc}`
      );

      const swissSidereal = swiss.siderealLongitudeSpeed;
      const swissTropical = swiss.tropicalLongitudeSpeed;

      const astronomySidereal = astronomy.siderealSpeed;
      const astronomyTropical = astronomy.tropicalSpeed;

      assertFiniteSpeed(
        swissSidereal,
        `Swiss ${body} sidereal speed at ${timestampUtc}`
      );

      assertFiniteSpeed(
        swissTropical,
        `Swiss ${body} tropical speed at ${timestampUtc}`
      );

      assertFiniteSpeed(
        astronomySidereal,
        `Astronomy Engine ${body} sidereal speed at ${timestampUtc}`
      );

      assertFiniteSpeed(
        astronomyTropical,
        `Astronomy Engine ${body} tropical speed at ${timestampUtc}`
      );

      const siderealDifference = Math.abs(
        astronomySidereal - swissSidereal
      );

      const tropicalDifference = Math.abs(
        astronomyTropical - swissTropical
      );

      maximumDifferences.sidereal[body] = Math.max(
        maximumDifferences.sidereal[body] ?? 0,
        siderealDifference
      );

      maximumDifferences.tropical[body] = Math.max(
        maximumDifferences.tropical[body] ?? 0,
        tropicalDifference
      );

      assertSpeedClose(
        astronomySidereal,
        swissSidereal,
        `${body} sidereal speed at ${timestampUtc}`
      );

      assertSpeedClose(
        astronomyTropical,
        swissTropical,
        `${body} tropical speed at ${timestampUtc}`
      );

      const expectedRetrograde = swissSidereal < 0;

      assert.equal(
        astronomy.retrograde,
        expectedRetrograde,
        `${body} retrograde status mismatch at ${timestampUtc}`
      );
    }
  }

  console.log('\nMaximum planetary speed differences (degrees/day):');
  console.log(JSON.stringify(maximumDifferences, null, 2));
});
