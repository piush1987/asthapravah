
import test from "node:test";
import assert from "node:assert/strict";

import {
  getNakshatraDetails,
} from "../../lib/astronomy/nakshatraEngine.js";

const PADA_SPAN = 360 / 108;
const EPSILON = 0.0000001;

test("All 108 Pada boundaries classify correctly before, at and after each boundary", () => {
  for (let boundaryNumber = 1; boundaryNumber <= 108; boundaryNumber++) {
    const boundary = boundaryNumber * PADA_SPAN;

    const before = getNakshatraDetails(boundary - EPSILON);

    const exact = getNakshatraDetails(boundary);

    const after = getNakshatraDetails(boundary + EPSILON);

    const previousSegment = boundaryNumber - 1;
    const expectedBeforeNakshatra =
      Math.floor(previousSegment / 4) + 1;
    const expectedBeforePada =
      (previousSegment % 4) + 1;

    const expectedAfterNakshatra =
      boundaryNumber === 108
        ? 1
        : Math.floor(boundaryNumber / 4) + 1;

    const expectedAfterPada =
      boundaryNumber === 108
        ? 1
        : (boundaryNumber % 4) + 1;

    assert.equal(
      before.nakshatraNumber,
      expectedBeforeNakshatra,
      `Incorrect Nakshatra before boundary ${boundaryNumber}`
    );

    assert.equal(
      before.pada,
      expectedBeforePada,
      `Incorrect Pada before boundary ${boundaryNumber}`
    );

    assert.equal(
      exact.nakshatraNumber,
      expectedAfterNakshatra,
      `Incorrect Nakshatra at boundary ${boundaryNumber}`
    );

    assert.equal(
      exact.pada,
      expectedAfterPada,
      `Incorrect Pada at boundary ${boundaryNumber}`
    );

    assert.equal(
      after.nakshatraNumber,
      expectedAfterNakshatra,
      `Incorrect Nakshatra after boundary ${boundaryNumber}`
    );

    assert.equal(
      after.pada,
      expectedAfterPada,
      `Incorrect Pada after boundary ${boundaryNumber}`
    );
  }
});

test("All 27 Nakshatras start at Pada 1", () => {
  for (let index = 0; index < 27; index++) {
    const longitude = index * (360 / 27);
    const result = getNakshatraDetails(longitude);

    assert.equal(result.nakshatraNumber, index + 1);
    assert.equal(result.pada, 1);
  }
});

test("The 360-degree boundary wraps correctly to Ashwini Pada 1", () => {
  const result = getNakshatraDetails(360);

  assert.equal(result.nakshatraNumber, 1);
  assert.equal(result.pada, 1);
  assert.equal(result.nameEnglish, "Ashwini");
});
