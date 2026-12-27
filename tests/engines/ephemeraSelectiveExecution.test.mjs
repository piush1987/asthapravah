
import test from 'node:test';
import assert from 'node:assert/strict';

import {
  createEphemeraEngine,
} from '../../lib/engines/ephemeraEngine.js';

import {
  ASTRONOMY_BODIES,
  POSITION_TYPES,
} from '../../lib/engines/engineContract.js';

const TEST_DATE = '2026-12-09T01:06:05Z';

const LOCATION = {
  latitude: 26.45,
  longitude: 82.55,
  elevation: 100,
};

const engine = createEphemeraEngine();

function createScopedInput(requestedData, overrides = {}) {
  return {
    timestampUtc: TEST_DATE,
    timezone: 'Asia/Kolkata',
    location: LOCATION,
    ayanamsa: 'Lahiri',
    monthSystem: 'purnimanta',
    positionType: POSITION_TYPES.GEOCENTRIC,
    nodeMode: 'true',
    bodies: ['sun', 'moon'],
    requestedBodies: ['sun', 'moon'],
    requestedData: { ...requestedData },
    includeBoundaries: true,
    executionScope: {
      requestedBodies: ['sun', 'moon'],
    },
    ...overrides,
  };
}

function getBoundary(result, type) {
  return result.events.boundaries.find(
    (boundary) => boundary.type === type
  );
}

function assertNotRequestedBoundary(result, type) {
  const boundary = getBoundary(result, type);

  assert.ok(boundary, `${type} boundary record must exist.`);

  assert.equal(
    boundary.found,
    false,
    `${type} boundary must not be calculated.`
  );

  assert.equal(
    boundary.status,
    'NOT_REQUESTED',
    `${type} boundary must have NOT_REQUESTED status.`
  );

  assert.equal(
    boundary.utc,
    null,
    `${type} boundary UTC must be null.`
  );
}

test(
  'Scoped request calculates only the requested Tithi boundary',
  async () => {
    const result = await engine.calculate(
      createScopedInput({
        tithiBoundaries: true,
      })
    );

    const tithi = getBoundary(result, 'tithi');

    assert.ok(tithi, 'Tithi boundary record must exist.');
    assert.equal(tithi.found, true);
    assert.equal(tithi.status, 'FOUND');
    assert.ok(Number.isFinite(Date.parse(tithi.utc)));

    for (const type of [
      'karana',
      'nakshatra',
      'pada',
      'yoga',
    ]) {
      assertNotRequestedBoundary(result, type);
    }
  }
);

test(
  'Scoped request without boundary flags skips all boundary calculations',
  async () => {
    const result = await engine.calculate(
      createScopedInput({
        sunPosition: true,
        moonPosition: true,
        tithi: true,
      })
    );

    for (const type of [
      'tithi',
      'karana',
      'nakshatra',
      'pada',
      'yoga',
    ]) {
      assertNotRequestedBoundary(result, type);
    }

    assert.equal(
      result.availableData.panchangBoundaries,
      false
    );
  }
);

test(
  'Scoped request calculates Rise and Set when all four events are requested',
  async () => {
    const result = await engine.calculate(
      createScopedInput({
        sunrise: true,
        sunset: true,
        moonrise: true,
        moonset: true,
      })
    );

    for (const name of [
      'sunrise',
      'sunset',
      'moonrise',
      'moonset',
    ]) {
      const event = result.events[name];

      assert.ok(event, `${name} event must exist.`);

      const timestamp =
        typeof event === 'string'
          ? event
          : event.utc ?? event.timestampUtc ?? event.timeUtc;

      assert.ok(
        typeof timestamp === 'string' &&
        Number.isFinite(Date.parse(timestamp)),
        `${name} must contain a valid timestamp.`
      );

      assert.equal(
        result.availableData[name],
        true,
        `${name} must be declared available.`
      );
    }
  }
);

test(
  'Scoped request skips Rise and Set when they are not requested',
  async () => {
    const result = await engine.calculate(
      createScopedInput({
        sunPosition: true,
        moonPosition: true,
        tithi: true,
      })
    );

    for (const name of [
      'sunrise',
      'sunset',
      'moonrise',
      'moonset',
    ]) {
      assert.equal(
        result.events[name],
        null,
        `${name} must be null when not requested.`
      );

      assert.equal(
        result.availableData[name],
        false,
        `${name} must not be declared available.`
      );
    }
  }
);

test(
  'includeBoundaries false skips requested boundary calculations',
  async () => {
    const result = await engine.calculate(
      createScopedInput(
        {
          tithiBoundaries: true,
          karanaBoundaries: true,
          nakshatraBoundaries: true,
          yogaBoundaries: true,
        },
        {
          includeBoundaries: false,
        }
      )
    );

    for (const type of [
      'tithi',
      'karana',
      'nakshatra',
      'pada',
      'yoga',
    ]) {
      assertNotRequestedBoundary(result, type);
    }

    assert.equal(
      result.availableData.panchangBoundaries,
      false
    );
  }
);

test(
  'Legacy direct call without Execution Scope preserves boundary and Rise/Set behavior',
  async () => {
    const result = await engine.calculate({
      timestampUtc: TEST_DATE,
      timezone: 'Asia/Kolkata',
      location: LOCATION,
      ayanamsa: 'Lahiri',
      monthSystem: 'purnimanta',
      positionType: POSITION_TYPES.GEOCENTRIC,
      nodeMode: 'true',
      bodies: [...ASTRONOMY_BODIES],
      requestedData: {
        sunPosition: true,
        moonPosition: true,
      },
    });

    for (const type of [
      'tithi',
      'karana',
      'nakshatra',
      'yoga',
    ]) {
      const boundary = getBoundary(result, type);

      assert.ok(boundary, `${type} boundary must exist.`);
      assert.equal(boundary.found, true);
      assert.equal(boundary.status, 'FOUND');
      assert.ok(Number.isFinite(Date.parse(boundary.utc)));
    }

    for (const name of [
      'sunrise',
      'sunset',
      'moonrise',
      'moonset',
    ]) {
      assert.ok(
        result.events[name],
        `${name} must remain available for legacy direct calls.`
      );
    }
  }
);


test(
  'Scoped lunationEvents request calculates New Moon and Full Moon events only',
  async () => {
    const result = await engine.calculate(
      createScopedInput({
        lunationEvents: true,
      })
    );

    assert.ok(
      Array.isArray(result.events.lunationEvents),
      'lunationEvents must be an array.'
    );

    assert.ok(
      result.events.lunationEvents.length > 0,
      'Requested lunation events must be calculated.'
    );

    assert.ok(
      result.events.lunationEvents.some(
        (event) => event.targetAngleDegrees === 0
      ),
      'New Moon event must be present.'
    );

    assert.ok(
      result.events.lunationEvents.some(
        (event) => event.targetAngleDegrees === 180
      ),
      'Full Moon event must be present.'
    );

    for (const event of result.events.lunationEvents) {
      assert.ok(Number.isFinite(Date.parse(event.utc)));
    }

    assert.equal(
      result.availableData.lunationEvents,
      true
    );

    assert.equal(result.events.sunrise, null);
assert.equal(result.events.sunset, null);
assert.equal(result.events.moonrise, null);
assert.equal(result.events.moonset, null);
    assert.deepEqual(
      result.events.localDayBoundaries,
      []
    );
  }
);

test(
  'Scoped fullMoonEvents request calculates only Full Moon events',
  async () => {
    const result = await engine.calculate(
      createScopedInput({
        fullMoonEvents: true,
      })
    );

    assert.ok(
      Array.isArray(result.events.fullMoonEvents)
    );

    assert.ok(
      result.events.fullMoonEvents.length > 0,
      'Full Moon events must be calculated.'
    );

    for (const event of result.events.fullMoonEvents) {
      assert.equal(event.targetAngleDegrees, 180);

      assert.ok(
        Number.isFinite(Date.parse(event.utc))
      );
    }

    assert.equal(
      result.availableData.fullMoonEvents,
      true
    );

    assert.equal(result.events.sunrise, null);
assert.equal(result.events.sunset, null);
assert.equal(result.events.moonrise, null);
assert.equal(result.events.moonset, null);
  }
);

test(
  'Scoped request skips lunation calculations when not requested',
  async () => {
    const result = await engine.calculate(
      createScopedInput({
        sunPosition: true,
        moonPosition: true,
      })
    );

    assert.deepEqual(
      result.events.lunationEvents,
      []
    );

    assert.deepEqual(
      result.events.fullMoonEvents,
      []
    );

    assert.equal(
      result.availableData.lunationEvents,
      false
    );

    assert.equal(
      result.availableData.fullMoonEvents,
      false
    );
  }
);

test(
  'Scoped localDayBoundaries request returns valid boundary metadata',
  async () => {
    const result = await engine.calculate(
      createScopedInput({
        localDayBoundaries: true,
      })
    );

    assert.ok(
      Array.isArray(result.events.localDayBoundaries),
      'localDayBoundaries must be an array.'
    );

    assert.ok(
      result.events.localDayBoundaries.length > 0,
      'Requested local day boundaries must be available.'
    );

    for (const boundary of result.events.localDayBoundaries) {
      assert.ok(
        Number.isFinite(
          Date.parse(boundary.localDayStartUtc)
        ),
        'Local day start must have a valid UTC timestamp.'
      );

      assert.ok(
        Number.isFinite(
          Date.parse(boundary.localDayEndUtc)
        ),
        'Local day end must have a valid UTC timestamp.'
      );
    }

    assert.equal(
      result.availableData.localDayBoundaries,
      true
    );
  }
);
