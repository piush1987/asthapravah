
import test from 'node:test';
import assert from 'node:assert/strict';

import {
  ASTRONOMY_STATUS,
  CALCULATION_PROFILES,
  createEmptyAstronomyResult,
  normalizeAstronomyRequest,
} from '../../lib/astronomy/astronomyContract.js';

import {
  createAstronomyProviderRegistry,
} from '../../lib/astronomy/astronomyProviderRegistry.js';

import {
  createAstronomyOrchestrator,
} from '../../lib/astronomy/astronomyOrchestrator.js';

const request = {
  profile: CALCULATION_PROFILES.PANCHANG,
  timestampUtc: '2026-12-11T06:00:00.000Z',
  timezone: 'Asia/Kolkata',
  location: {
    latitude: 26.4,
    longitude: 82.5,
    elevation: 100,
  },
};

function createSuccessfulResult(engine) {
  const normalizedRequest =
    normalizeAstronomyRequest(request);

  const result = createEmptyAstronomyResult({
    engine,
    version: 'test',
    request: normalizedRequest,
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

  return result;
}

function createProvider({
  name,
  calculate = async () => {
    throw new Error(
      'This test provider was not expected to calculate.'
    );
  },
  role = 'production',
  priority = 1,
  enabled = true,
}) {
  return {
    name,
    calculate,
    role,
    priority,
    enabled,
    capabilities: {
      profiles: [CALCULATION_PROFILES.PANCHANG],
    },
  };
}

test('registers and retrieves a production provider', () => {
  const registry = createAstronomyProviderRegistry();

  const provider = createProvider({
    name: 'TestEngine',
    calculate: async () =>
      createSuccessfulResult('TestEngine'),
  });

  registry.register(provider);

  const registered = registry.getProvider('TestEngine');

  assert.ok(registered);
  assert.equal(registered.name, 'TestEngine');
});

test('does not select a reference provider as production', () => {
  const registry = createAstronomyProviderRegistry();

  registry.register(
    createProvider({
      name: 'ReferenceEngine',
      role: 'reference',
    })
  );

  const candidates = registry.getCandidates({
  profile: CALCULATION_PROFILES.PANCHANG,
});

  assert.equal(
    candidates.some(
      (provider) => provider.name === 'ReferenceEngine'
    ),
    false
  );
});

test('does not select a disabled provider', () => {
  const registry = createAstronomyProviderRegistry();

  registry.register(
    createProvider({
      name: 'DisabledEngine',
      enabled: false,
    })
  );

 const candidates = registry.getCandidates({
  profile: CALCULATION_PROFILES.PANCHANG,
});
  assert.equal(
    candidates.some(
      (provider) => provider.name === 'DisabledEngine'
    ),
    false
  );
});

test('selects providers according to priority', () => {
  const registry = createAstronomyProviderRegistry();

  registry.register(
    createProvider({
      name: 'LowPriority',
      priority: 20,
    })
  );

  registry.register(
    createProvider({
      name: 'HighPriority',
      priority: 1,
    })
  );

 const candidates = registry.getCandidates({
  profile: CALCULATION_PROFILES.PANCHANG,
});

  assert.equal(candidates[0].name, 'HighPriority');
});

test('returns a qualified result from a successful provider', async () => {
  const registry = createAstronomyProviderRegistry();

  registry.register(
    createProvider({
      name: 'TestEngine',
      calculate: async () =>
        createSuccessfulResult('TestEngine'),
    })
  );

  const orchestrator = createAstronomyOrchestrator({
    registry,
  });

  const response = await orchestrator.calculate(request);

  assert.ok(response);
  assert.ok(response.result);
  assert.equal(response.result.status, ASTRONOMY_STATUS.SUCCESS);
  assert.equal(response.result.metadata.engine, 'TestEngine');
});

test('tries the next provider when the first provider fails', async () => {
  const registry = createAstronomyProviderRegistry();

  registry.register(
    createProvider({
      name: 'FailingEngine',
      priority: 1,
      calculate: async () => {
        throw new Error('Simulated engine failure');
      },
    })
  );

  registry.register(
    createProvider({
      name: 'WorkingEngine',
      priority: 2,
      calculate: async () =>
        createSuccessfulResult('WorkingEngine'),
    })
  );

  const orchestrator = createAstronomyOrchestrator({
    registry,
  });

  const response = await orchestrator.calculate(request);

  assert.ok(response.result);
  assert.equal(
    response.result.metadata.engine,
    'WorkingEngine'
  );
});

test('does not combine partial results from different providers', async () => {
  const registry = createAstronomyProviderRegistry();

  registry.register(
    createProvider({
      name: 'PartialEngine',
      priority: 1,
      calculate: async () => {
        const result =
          createSuccessfulResult('PartialEngine');

        result.status = ASTRONOMY_STATUS.PARTIAL;
        result.positions.moon = null;

        return result;
      },
    })
  );

  registry.register(
    createProvider({
      name: 'WorkingEngine',
      priority: 2,
      calculate: async () =>
        createSuccessfulResult('WorkingEngine'),
    })
  );

  const orchestrator = createAstronomyOrchestrator({
    registry,
  });

  const response = await orchestrator.calculate(request);

  assert.ok(response.result);
  assert.equal(
    response.result.metadata.engine,
    'WorkingEngine'
  );

  assert.equal(
    response.result.positions.moon.longitude,
    120
  );
});

test('returns not_available when no production provider is registered', async () => {
  const registry = createAstronomyProviderRegistry();

  const orchestrator = createAstronomyOrchestrator({
    registry,
  });

  const response = await orchestrator.calculate(request);

  assert.equal(
    response.status,
    ASTRONOMY_STATUS.NOT_AVAILABLE
  );

  assert.equal(response.result, null);
});
