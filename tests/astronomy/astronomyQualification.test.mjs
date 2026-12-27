
import test from 'node:test';
import assert from 'node:assert/strict';

import {
  ASTRONOMY_BODIES,
  ASTRONOMY_STATUS,
  createEmptyAstronomyResult,
  normalizeAstronomyRequest,
} from '../../lib/astronomy/astronomyContract.js';

import {
  qualifyAstronomyResult,
} from '../../lib/astronomy/astronomyQualification.js';

const ENGINE = 'SwissEphemeris';

const request = normalizeAstronomyRequest({
  profile: 'PLANETARY_POSITIONS',
  timestampUtc: '2026-12-13T06:00:00.000Z',
  timezone: 'Asia/Kolkata',
  ayanamsa: 'Lahiri',
  coordinateSystem: 'sidereal',
  positionType: 'geocentric',
  requestedBodies: Object.values(ASTRONOMY_BODIES),
  nodeMode: 'true',
  options: {
    requestedData: {},
  },
});

function createValidResult() {
  const result = createEmptyAstronomyResult({
    engine: ENGINE,
    version: 'test-1.0.0',
    request,
  });

  result.status = ASTRONOMY_STATUS.SUCCESS;

  result.ayanamsa = {
    system: 'Lahiri',
    degrees: 24.123,
  };

  for (const body of request.requestedBodies) {
    result.positions[body] = {
      longitude: 120,
      siderealLongitude: 120,
      coordinateSystem: 'sidereal',
      reference: 'Lahiri',
      positionType: 'geocentric',
      latitude: 0,
      distance: 1,
      longitudeSpeed: 0.1,
    };
  }

  return result;
}

test('Accepts a complete valid Common Astronomy result', () => {
  const result = createValidResult();

  const qualification = qualifyAstronomyResult(
    result,
    {
      expectedEngine: ENGINE,
      expectedRequest: request,
    }
  );


  assert.equal(qualification.qualified, true);

  assert.equal(qualification.engine, ENGINE);
  assert.equal(qualification.result, result);
  assert.deepEqual(qualification.errors, []);
});

test('Rejects an incorrect engine identity', () => {
  const result = createValidResult();

  const qualification = qualifyAstronomyResult(
    result,
    {
      expectedEngine: 'Ephemera',
      expectedRequest: request,
    }
  );

  assert.equal(qualification.qualified, false);
  assert.equal(qualification.result, null);
  assert.ok(
    qualification.errors.some((error) =>
      error.includes('Engine identity mismatch')
    )
  );
});

test('Rejects a partial result', () => {
  const result = createValidResult();
  result.status = ASTRONOMY_STATUS.PARTIAL;

  const qualification = qualifyAstronomyResult(
    result,
    {
      expectedEngine: ENGINE,
      expectedRequest: request,
    }
  );

  assert.equal(qualification.qualified, false);
  assert.equal(qualification.result, null);
});

test('Rejects a result with a missing requested planetary position', () => {
  const result = createValidResult();
  result.positions.moon = null;

  const qualification = qualifyAstronomyResult(
    result,
    {
      expectedEngine: ENGINE,
      expectedRequest: request,
    }
  );

  assert.equal(qualification.qualified, false);
  assert.equal(qualification.result, null);
});

test('Rejects a result calculated for a different timestamp', () => {
  const result = createValidResult();

  const differentRequest = normalizeAstronomyRequest({
    ...request,
    timestampUtc: '2026-12-14T06:00:00.000Z',
  });

  const qualification = qualifyAstronomyResult(
    result,
    {
      expectedEngine: ENGINE,
      expectedRequest: differentRequest,
    }
  );

  assert.equal(qualification.qualified, false);
  assert.equal(qualification.result, null);

  assert.ok(
    qualification.errors.some((error) =>
      error.includes('timestampUtc')
    )
  );
});

test('Rejects a requested data requirement without a qualification rule', () => {
  const requestedRequest = normalizeAstronomyRequest({
    ...request,
    options: {
      requestedData: {
        unknownRequirement: true,
      },
    },
  });

  const result = createEmptyAstronomyResult({
    engine: ENGINE,
    version: 'test-1.0.0',
    request: requestedRequest,
  });

  result.status = ASTRONOMY_STATUS.SUCCESS;
  result.ayanamsa.degrees = 24.123;

  for (const body of requestedRequest.requestedBodies) {
    result.positions[body] = {
      longitude: 120,
      siderealLongitude: 120,
      coordinateSystem: 'sidereal',
      reference: 'Lahiri',
      positionType: 'geocentric',
    };
  }

  const qualification = qualifyAstronomyResult(
    result,
    {
      expectedEngine: ENGINE,
      expectedRequest: requestedRequest,
    }
  );

  assert.equal(qualification.qualified, false);

  assert.ok(
    qualification.errors.some((error) =>
      error.includes('unknownRequirement')
    )
  );
});
const SPECIAL_RULE_FIELDS = [
  'bhadraStart',
  'bhadraEnd',
  'solarIngress',
  'ingressTime',
];

function createSpecialRuleTestRequest(field) {
  return normalizeAstronomyRequest({
    ...request,
    options: {
      requestedData: {
        [field]: true,
      },
    },
  });
}

function createSpecialRuleTestResult(testRequest) {
  const result = createEmptyAstronomyResult({
    engine: ENGINE,
    version: 'test-1.0.0',
    request: testRequest,
  });

  result.status = ASTRONOMY_STATUS.SUCCESS;

  result.ayanamsa = {
    system: 'Lahiri',
    degrees: 24.123,
  };

  for (const body of testRequest.requestedBodies) {
    result.positions[body] = {
      longitude: 120,
      siderealLongitude: 120,
      coordinateSystem: 'sidereal',
      reference: 'Lahiri',
      positionType: 'geocentric',
      latitude: 0,
      distance: 1,
      longitudeSpeed: 0.1,
    };
  }

  return result;
}

test('Accepts all four valid special-rule event timestamps', () => {
  for (const field of SPECIAL_RULE_FIELDS) {
    const testRequest = createSpecialRuleTestRequest(field);
    const result = createSpecialRuleTestResult(testRequest);

    result.specialRuleData[field] = {
      status: 'FOUND',
      utc: '2026-12-13T06:00:00.000Z',
    };

    const qualification = qualifyAstronomyResult(
      result,
      {
        expectedEngine: ENGINE,
        expectedRequest: testRequest,
      }
    );

    assert.equal(
      qualification.qualified,
      true,
      `${field} should qualify with a valid FOUND event`
    );

    assert.deepEqual(
      qualification.errors,
      [],
      `${field} should not produce qualification errors`
    );
  }
});

test('Rejects missing special-rule event data', () => {
  for (const field of SPECIAL_RULE_FIELDS) {
    const testRequest = createSpecialRuleTestRequest(field);
    const result = createSpecialRuleTestResult(testRequest);

    const qualification = qualifyAstronomyResult(
      result,
      {
        expectedEngine: ENGINE,
        expectedRequest: testRequest,
      }
    );

    assert.equal(
      qualification.qualified,
      false,
      `${field} must not qualify when event data is missing`
    );

    assert.ok(
      qualification.errors.some((error) =>
        error.includes(field)
      ),
      `${field} should appear in qualification errors`
    );
  }
});

test('Rejects special-rule events with invalid UTC timestamps', () => {
  for (const field of SPECIAL_RULE_FIELDS) {
    const testRequest = createSpecialRuleTestRequest(field);
    const result = createSpecialRuleTestResult(testRequest);

    result.specialRuleData[field] = {
      status: 'FOUND',
      utc: 'invalid-timestamp',
    };

    const qualification = qualifyAstronomyResult(
      result,
      {
        expectedEngine: ENGINE,
        expectedRequest: testRequest,
      }
    );

    assert.equal(
      qualification.qualified,
      false,
      `${field} must not qualify with an invalid UTC timestamp`
    );

    assert.ok(
      qualification.errors.some((error) =>
        error.includes(field)
      ),
      `${field} should appear in qualification errors`
    );
  }
});


test(
  'Accepts Bhadra alias when both start and end events are valid',
  () => {
    const testRequest = createSpecialRuleTestRequest('bhadra');
    const result = createSpecialRuleTestResult(testRequest);

    result.specialRuleData.bhadraStart = {
      status: 'FOUND',
      utc: '2026-12-13T06:00:00.000Z',
    };

    result.specialRuleData.bhadraEnd = {
      status: 'FOUND',
      utc: '2026-12-13T08:00:00.000Z',
    };

    const qualification = qualifyAstronomyResult(result, {
      expectedEngine: ENGINE,
      expectedRequest: testRequest,
    });

    assert.equal(qualification.qualified, true);
    assert.deepEqual(qualification.errors, []);
  }
);

test(
  'Rejects Bhadra alias when either boundary event is missing',
  () => {
    for (const missingField of ['bhadraStart', 'bhadraEnd']) {
      const testRequest = createSpecialRuleTestRequest('bhadra');
      const result = createSpecialRuleTestResult(testRequest);

      result.specialRuleData.bhadraStart = {
        status: 'FOUND',
        utc: '2026-12-13T06:00:00.000Z',
      };

      result.specialRuleData.bhadraEnd = {
        status: 'FOUND',
        utc: '2026-12-13T08:00:00.000Z',
      };

      result.specialRuleData[missingField] = null;

      const qualification = qualifyAstronomyResult(result, {
        expectedEngine: ENGINE,
        expectedRequest: testRequest,
      });

      assert.equal(qualification.qualified, false);

      assert.ok(
        qualification.errors.some((error) =>
          error.includes(missingField)
        )
      );
    }
  }
);

test(
  'Normalizes Bhadra alias into both canonical requested-data fields',
  () => {
    const testRequest = createSpecialRuleTestRequest('bhadra');
    const result = createSpecialRuleTestResult(testRequest);

    result.specialRuleData.bhadraStart = {
      status: 'FOUND',
      utc: '2026-12-13T06:00:00.000Z',
    };

    result.specialRuleData.bhadraEnd = {
      status: 'FOUND',
      utc: '2026-12-13T08:00:00.000Z',
    };

    const qualification = qualifyAstronomyResult(result, {
      expectedEngine: ENGINE,
      expectedRequest: testRequest,
    });

    assert.equal(qualification.qualified, true);
    assert.deepEqual(qualification.errors, []);
  }
);
