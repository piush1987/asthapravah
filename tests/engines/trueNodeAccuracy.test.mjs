import test from 'node:test';
import assert from 'node:assert/strict';

import {
  normalizeEngineInput,
} from '../../lib/engines/engineContract.js';

import {
  createSwissEphemerisEngine,
} from '../../lib/engines/swissEphemerisEngine.js';

import {
  createAstronomyEngineAdapter,
} from '../../lib/engines/astronomyEngineAdapter.js';

const MAX_DIFFERENCE_DEGREES = 0.01;

const LOCATION = {
  latitude: 26.4,
  longitude: 82.5,
  elevation: 100,
};

const DATES_2026 = Array.from(
  { length: 12 },
  (_, index) =>
    `2026-${String(index + 1).padStart(2, '0')}-15T06:30:00.000Z`
);

const BODIES = ['rahu', 'ketu'];

function angularDifference(a, b) {
  return Math.abs(((a - b + 540) % 360) - 180);
}

function assertValidLongitude(position, engine, body, coordinate) {
  assert.ok(
    position && Number.isFinite(position[coordinate]),
    `${engine}: ${body}.${coordinate} is missing or invalid`
  );

  assert.ok(
    position[coordinate] >= 0 && position[coordinate] < 360,
    `${engine}: ${body}.${coordinate} is outside 0–360 degrees`
  );
}

function assertNodesAreOpposite(result, engine, date) {
  const rahu = result.positions.rahu;
  const ketu = result.positions.ketu;

  for (const coordinate of [
    'siderealLongitude',
    'tropicalLongitude',
  ]) {
    const expectedKetu =
      (rahu[coordinate] + 180) % 360;

    const difference = angularDifference(
      ketu[coordinate],
      expectedKetu
    );

    assert.ok(
      difference < 1e-8,
      `${engine} ${date}: Rahu/Ketu opposition failed for ${coordinate}. Difference: ${difference}°`
    );
  }
}

test(
  'True Rahu and Ketu accuracy against Swiss Ephemeris - 12 monthly dates in 2026',
  async () => {
    const swiss = createSwissEphemerisEngine({
      enabled: true,
    });

    const astronomy = createAstronomyEngineAdapter();

    const maximumDifferences = {
      rahuSidereal: 0,
      ketuSidereal: 0,
      rahuTropical: 0,
      ketuTropical: 0,
    };

    for (const timestampUtc of DATES_2026) {
      const input = normalizeEngineInput({
        timestampUtc,
        timezone: 'Asia/Kolkata',
        location: LOCATION,
        ayanamsa: 'Lahiri',
        monthSystem: 'purnimanta',
        positionType: 'geocentric',
        nodeMode: 'true',
        bodies: BODIES,
        requestedData: {},
      });

      // Run sequentially because Swiss Ephemeris uses shared native state.
      const swissResult = await swiss.calculate(input);
      const astronomyResult = await astronomy.calculate(input);

      assert.equal(
        swissResult.status,
        'success',
        `Swiss calculation failed for ${timestampUtc}: ${swissResult.errors?.join('; ')}`
      );

      assert.equal(
        astronomyResult.status,
        'success',
        `Astronomy Engine calculation failed for ${timestampUtc}: ${astronomyResult.errors?.join('; ')}`
      );

      assert.equal(
        astronomyResult.metadata.nodeMode,
        'true',
        `Astronomy Engine did not use True Node for ${timestampUtc}`
      );

      for (const body of BODIES) {
        const swissPosition = swissResult.positions?.[body];
        const astronomyPosition = astronomyResult.positions?.[body];

        for (const coordinate of [
          'siderealLongitude',
          'tropicalLongitude',
        ]) {
          assertValidLongitude(
            swissPosition,
            'Swiss',
            body,
            coordinate
          );

          assertValidLongitude(
            astronomyPosition,
            'Astronomy Engine',
            body,
            coordinate
          );

          const difference = angularDifference(
            astronomyPosition[coordinate],
            swissPosition[coordinate]
          );

          const key =
            `${body}${coordinate === 'siderealLongitude' ? 'Sidereal' : 'Tropical'}`;

          maximumDifferences[key] = Math.max(
            maximumDifferences[key],
            difference
          );

          assert.ok(
            difference <= MAX_DIFFERENCE_DEGREES,
            `${timestampUtc} ${body} ${coordinate}: difference ${difference}° exceeds ${MAX_DIFFERENCE_DEGREES}°`
          );
        }
      }

      assertNodesAreOpposite(
        swissResult,
        'Swiss',
        timestampUtc
      );

      assertNodesAreOpposite(
        astronomyResult,
        'Astronomy Engine',
        timestampUtc
      );

      console.log(
        `${timestampUtc.slice(0, 7)} PASS | ` +
        `Rahu Sidereal: ${angularDifference(
          astronomyResult.positions.rahu.siderealLongitude,
          swissResult.positions.rahu.siderealLongitude
        ).toFixed(8)}° | ` +
        `Ketu Sidereal: ${angularDifference(
          astronomyResult.positions.ketu.siderealLongitude,
          swissResult.positions.ketu.siderealLongitude
        ).toFixed(8)}°`
      );
    }

    console.log('\nMaximum True Node differences:', maximumDifferences);

    for (const [coordinate, difference] of Object.entries(maximumDifferences)) {
      assert.ok(
        difference <= MAX_DIFFERENCE_DEGREES,
        `${coordinate} maximum difference exceeded tolerance`
      );
    }
  }
);
