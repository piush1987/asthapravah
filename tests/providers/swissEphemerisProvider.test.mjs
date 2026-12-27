
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CALCULATION_PROFILES,
} from '../../lib/astronomy/astronomyContract.js';

import {
  ASTRONOMY_STATUS,
} from '../../lib/astronomy/astronomyContract.js';

import {
  createSwissEphemerisProvider,
  SWISS_EPHEMERIS_PROVIDER_NAME,
} from '../../lib/astronomy/providers/swissEphemerisProvider.js';

import {
  createAstronomyProviderRegistry,
} from '../../lib/astronomy/astronomyProviderRegistry.js';

function createFakeEngine(enabled = true) {
  return {
    name: SWISS_EPHEMERIS_PROVIDER_NAME,
    enabled,
    async calculate() {
      throw new Error('Not required in this provider configuration test.');
    },
  };
}

test('Swiss Provider is enabled by default', () => {
  const provider = createSwissEphemerisProvider({
    engine: createFakeEngine(true),
  });

  assert.equal(provider.enabled, true);
});

test('Swiss Provider can be explicitly disabled', () => {
  const provider = createSwissEphemerisProvider({
    engine: createFakeEngine(true),
    enabled: false,
  });

  assert.equal(provider.enabled, false);
});

test('Swiss Provider has production role and priority 10', () => {
  const provider = createSwissEphemerisProvider({
    engine: createFakeEngine(true),
  });

  assert.equal(provider.name, SWISS_EPHEMERIS_PROVIDER_NAME);
  assert.equal(provider.role, 'production');
  assert.equal(provider.priority, 10);
});

test('Swiss Provider exposes capabilities through the registry contract', () => {
  const provider = createSwissEphemerisProvider({
    engine: createFakeEngine(true),
  });

  assert.ok(Array.isArray(provider.capabilities.profiles));
  assert.ok(Array.isArray(provider.capabilities.positionTypes));
  assert.ok(Array.isArray(provider.capabilities.bodies));
  assert.ok(
    provider.capabilities.requestedData &&
    typeof provider.capabilities.requestedData === 'object'
  );

  assert.ok(provider.capabilities.positionTypes.includes('geocentric'));
  assert.ok(provider.capabilities.positionTypes.includes('topocentric'));

    const requestedData = provider.capabilities.requestedData;

  assert.equal(requestedData.bhadra, true);
  assert.equal(requestedData.bhadraStart, true);
  assert.equal(requestedData.bhadraEnd, true);
  assert.equal(requestedData.solarIngress, true);
  assert.equal(requestedData.ingressTime, true);
});

test('Swiss Provider supports all angular relationship request aliases', () => {
  const provider = createSwissEphemerisProvider({
    engine: createFakeEngine(true),
  });

  const requestedData = provider.capabilities.requestedData;

  assert.equal(requestedData.angularRelationships, true);
  assert.equal(requestedData.planetaryAngularRelationships, true);
  assert.equal(requestedData.allAngularRelationships, true);
  assert.equal(requestedData.sunAngularSeparations, true);
  assert.equal(requestedData.planetarySeparations, true);
});

test('Registry accepts enabled Swiss Provider as a production candidate', () => {
  const registry = createAstronomyProviderRegistry();

  const provider = createSwissEphemerisProvider({
    engine: createFakeEngine(true),
  });

  registry.register(provider);

  const candidates = registry.getCandidates({
  profile: Object.values(CALCULATION_PROFILES)[0],
  includeReference: false,
});

  assert.ok(
    candidates.some(
      (candidate) =>
        candidate.name === SWISS_EPHEMERIS_PROVIDER_NAME
    )
  );
});

test('Registry excludes explicitly disabled Swiss Provider', () => {
  const registry = createAstronomyProviderRegistry();

  const provider = createSwissEphemerisProvider({
    engine: createFakeEngine(true),
    enabled: false,
  });

  registry.register(provider);

  const candidates = registry.getCandidates({
  profile: Object.values(CALCULATION_PROFILES)[0],
  includeReference: false,
});

  assert.equal(
    candidates.some(
      (candidate) =>
        candidate.name === SWISS_EPHEMERIS_PROVIDER_NAME
    ),
    false
  );
});
test(
  'Swiss Provider forwards executionScope to the engine',
  async () => {
    let receivedInput = null;

    const executionScope = {
      requestedBodies: ['sun', 'moon'],
      requestedData: {
        tithi: true,
        nakshatra: true,
      },
    };

    const fakeEngine = {
      name: SWISS_EPHEMERIS_PROVIDER_NAME,
      enabled: true,

      async calculate(input) {
        receivedInput = input;
        throw new Error('Stop after verifying engine input.');
      },
    };

    const provider = createSwissEphemerisProvider({
      engine: fakeEngine,
    });

    const request = {
      timestampUtc: '2026-12-09T12:00:00.000Z',
      timezone: 'Asia/Kolkata',
      location: {
        latitude: 26.47,
        longitude: 82.67,
        elevation: 100,
      },
      ayanamsa: 'Lahiri',
      positionType: 'geocentric',
      requestedBodies: ['sun', 'moon'],
      requestedData: {
        tithi: true,
        nakshatra: true,
      },
      executionScope,
    };

    try {
      await provider.calculate(request);
    } catch {
      // The fake engine intentionally stops after capturing its input.
    }

    assert.ok(
      receivedInput,
      'Swiss Engine must receive the calculation input'
    );

    assert.deepEqual(
      receivedInput.executionScope,
      executionScope,
      'Swiss Provider must forward the complete executionScope'
    );
  }
);

test(
  'Swiss Provider maps Bhadra and Solar Ingress special-rule data',
  async () => {
    const bhadraStart = {
      status: 'FOUND',
      utc: '2026-12-09T10:00:00.000Z',
      local: '2026-12-09T15:30:00.000+05:30',
      karanaIndex: 7,
    };

    const bhadraEnd = {
      status: 'FOUND',
      utc: '2026-12-09T12:00:00.000Z',
      local: '2026-12-09T17:30:00.000+05:30',
      karanaIndex: 8,
    };

    const solarIngress = {
      status: 'FOUND',
      sign: 'Sagittarius',
    };

    const ingressTime = {
      utc: '2026-12-09T11:00:00.000Z',
      local: '2026-12-09T16:30:00.000+05:30',
    };

    const fakeEngine = {
      name: SWISS_EPHEMERIS_PROVIDER_NAME,
      enabled: true,

      async calculate(input) {
        assert.equal(
          input.requestedData.bhadraStart,
          true
        );

        assert.equal(
          input.requestedData.bhadraEnd,
          true
        );

        assert.equal(
          input.requestedData.solarIngress,
          true
        );

        assert.equal(
          input.requestedData.ingressTime,
          true
        );

        return {
          status: ASTRONOMY_STATUS.SUCCESS,

          metadata: {
            version: 'test-version',
            engine: SWISS_EPHEMERIS_PROVIDER_NAME,
          },

          specialRuleData: {
            bhadraStart,
            bhadraEnd,
            solarIngress,
            ingressTime,
          },

          availableData: {
  bhadraStart: true,
  bhadraEnd: true,
  solarIngress: true,
  ingressTime: true,
},
        };
      },
    };

    const provider = createSwissEphemerisProvider({
      engine: fakeEngine,
    });

    const request = {
      timestampUtc: '2026-12-09T12:00:00.000Z',
      timezone: 'Asia/Kolkata',

      location: {
        latitude: 26.47,
        longitude: 82.67,
        elevation: 100,
      },

      ayanamsa: 'Lahiri',
      positionType: 'geocentric',
      requestedBodies: ['sun', 'moon'],

      options: {
        requestedData: {
          bhadraStart: true,
          bhadraEnd: true,
          solarIngress: true,
          ingressTime: true,
        },
      },
    };

    const result = await provider.calculate(request);

    assert.equal(
      result.status,
      ASTRONOMY_STATUS.SUCCESS
    );

    assert.deepEqual(
      result.specialRuleData.bhadraStart,
      bhadraStart
    );

    assert.deepEqual(
      result.specialRuleData.bhadraEnd,
      bhadraEnd
    );

    assert.deepEqual(
      result.specialRuleData.solarIngress,
      solarIngress
    );

    assert.deepEqual(
      result.specialRuleData.ingressTime,
      ingressTime
    );

    assert.equal(result.availableData.bhadraStart, true);
    assert.equal(result.availableData.bhadraEnd, true);
    assert.equal(result.availableData.solarIngress, true);
assert.equal(result.availableData.ingressTime, true);
  }
);


test(
  'Swiss Provider forwards root-level requestedData and expands Bhadra alias',
  async () => {
    let receivedInput = null;

    const fakeEngine = {
      name: SWISS_EPHEMERIS_PROVIDER_NAME,
      enabled: true,

      async calculate(input) {
        receivedInput = input;

        return {
          status: ASTRONOMY_STATUS.SUCCESS,
          metadata: {
            version: 'test-version',
            engine: SWISS_EPHEMERIS_PROVIDER_NAME,
          },
          specialRuleData: {
            bhadraStart: {
              status: 'FOUND',
              utc: '2026-12-09T10:00:00.000Z',
            },
            bhadraEnd: {
              status: 'FOUND',
              utc: '2026-12-09T12:00:00.000Z',
            },
          },
          availableData: {
            bhadraStart: true,
            bhadraEnd: true,
          },
        };
      },
    };

    const provider = createSwissEphemerisProvider({
      engine: fakeEngine,
    });

    const request = {
      timestampUtc: '2026-12-09T12:00:00.000Z',
      timezone: 'Asia/Kolkata',
      location: {
        latitude: 26.47,
        longitude: 82.67,
        elevation: 100,
      },
      ayanamsa: 'Lahiri',
      positionType: 'geocentric',
      requestedBodies: ['sun', 'moon'],

      requestedData: {
        bhadra: true,
        solarIngress: true,
        ingressTime: true,
      },
    };

    const result = await provider.calculate(request);

    assert.ok(receivedInput);

    assert.equal(receivedInput.requestedData.bhadra, undefined);
    assert.equal(receivedInput.requestedData.bhadraStart, true);
    assert.equal(receivedInput.requestedData.bhadraEnd, true);
    assert.equal(receivedInput.requestedData.solarIngress, true);
    assert.equal(receivedInput.requestedData.ingressTime, true);

    assert.equal(
      result.specialRuleData.bhadraStart.status,
      'FOUND'
    );

    assert.equal(
      result.specialRuleData.bhadraEnd.status,
      'FOUND'
    );
  }
);