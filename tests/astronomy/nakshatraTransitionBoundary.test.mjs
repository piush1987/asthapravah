
import test from "node:test";
import assert from "node:assert/strict";

import {
  getNakshatraAt,
} from "../../lib/astronomy/nakshatraEngine.js";

test("Pada 4 ending and next Nakshatra beginning occur at the same instant", async () => {
  const start = new Date("2026-12-07T12:00:00.000Z");

  let fourthPadaResult = null;

  // Search hourly for a Moon position in the fourth Pada.
  for (let hour = 0; hour <= 48; hour++) {
    const date = new Date(
      start.getTime() + hour * 60 * 60 * 1000
    );

    const result = await getNakshatraAt(date);

    if (result.pada === 4) {
      fourthPadaResult = result;
      break;
    }
  }

  assert.ok(
    fourthPadaResult,
    "Could not locate a fourth-Pada Moon position in the search window."
  );

  assert.equal(
    fourthPadaResult.nextPadaTransition.utc,
    fourthPadaResult.nextNakshatraTransition.utc,
    "Pada 4 end and Nakshatra end must have identical UTC transition times."
  );

  assert.equal(
    fourthPadaResult.nextPadaTransition.targetLongitude,
    fourthPadaResult.nextNakshatraTransition.targetLongitude
  );
});
