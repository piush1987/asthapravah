import test from 'node:test';
import assert from 'node:assert/strict';

import { CALCULATION_PROFILES } from '../../lib/astronomy/astronomyContract.js';
import { createCommonAstronomy } from '../../lib/astronomy/createCommonAstronomy.js';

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

  assert.ok(swiss, 'Swiss Ephemeris must be registered.');
  assert.ok(ephemera, 'Ephemera must be registered.');
  assert.ok(astronomyEngine, 'Astronomy Engine must be registered.');

  assert.equal(swiss.role, 'production');
  assert.equal(ephemera.role, 'production');
  assert.equal(astronomyEngine.role, 'production');

  assert.equal(swiss.priority, 10);
  assert.equal(ephemera.priority, 20);
  assert.equal(astronomyEngine.priority, 30);

  const swissIndex = candidates.indexOf(swiss);
  const ephemeraIndex = candidates.indexOf(ephemera);
  const astronomyEngineIndex = candidates.indexOf(astronomyEngine);

  assert.ok(
    swissIndex < ephemeraIndex,
    'Swiss Ephemeris must be ahead of Ephemera.'
  );

  assert.ok(
    ephemeraIndex < astronomyEngineIndex,
    'Ephemera must be ahead of Astronomy Engine.'
  );
});
