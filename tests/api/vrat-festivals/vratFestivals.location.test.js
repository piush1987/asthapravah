
import test from "node:test";
import assert from "node:assert/strict";

import {
  DEFAULT_LOCATION_PROFILE,
  INDIAN_STATE_PROFILES,
  createLocationProfile,
  getVratFestivalsForLocation,
  getVratFestivalsByState,
  getVratFestivalById,
} from "../../../data/vratFestivals.js";

test("default location profile is Uttar Pradesh", () => {
  assert.equal(DEFAULT_LOCATION_PROFILE.stateCode, "UP");
  assert.equal(DEFAULT_LOCATION_PROFILE.region, "north");
  assert.equal(DEFAULT_LOCATION_PROFILE.timezone, "Asia/Kolkata");
});

test("all 36 state and UT profiles have unique codes", () => {
  const profiles = Object.values(INDIAN_STATE_PROFILES);

  assert.equal(profiles.length, 36);

  const codes = profiles.map((profile) => profile.code);

  assert.equal(new Set(codes).size, codes.length);

  for (const profile of profiles) {
    assert.ok(profile.code);
    assert.ok(profile.name);
    assert.ok(profile.region);
  }
});

test("createLocationProfile creates a valid UP location", () => {
  const location = createLocationProfile({
    stateCode: "UP",
  });

  assert.equal(location.stateCode, "UP");
  assert.equal(location.region, "north");
  assert.equal(location.timezone, "Asia/Kolkata");
  assert.ok(Object.isFrozen(location));
});

test("createLocationProfile rejects an unknown state", () => {
  assert.throws(
    () => createLocationProfile({
      stateCode: "XX",
    })
  );
});

test("UP location returns a non-empty festival list", () => {
  const events = getVratFestivalsForLocation({
    location: DEFAULT_LOCATION_PROFILE,
  });

  assert.ok(events.length > 0);

  for (const event of events) {
    assert.ok(event.id);
    assert.ok(event.name);
  }
});

test("disabling national events excludes all national events", () => {
  const events = getVratFestivalsForLocation({
    location: DEFAULT_LOCATION_PROFILE,
    includeNational: false,
  });

  assert.ok(events.length > 0);

  assert.equal(
    events.some((event) => event.scope === "national"),
    false
  );
});

test("disabling state events excludes ordinary state events", () => {
  const events = getVratFestivalsForLocation({
    location: DEFAULT_LOCATION_PROFILE,
    includeState: false,
    includeRegional: false,
  });

  assert.equal(
    events.some((event) => event.scope === "state"),
    false
  );
});

test("invalid state code does not return festivals", () => {
  const events = getVratFestivalsForLocation({
    location: {
      stateCode: "XX",
      region: "unknown",
    },
  });

  assert.deepEqual(events, []);
});

test("getVratFestivalsByState returns only matching state events", () => {
  const events = getVratFestivalsByState("UP");

  assert.ok(Array.isArray(events));

  for (const event of events) {
    assert.ok(
      event.scope === "national" ||
      event.stateCodes?.includes("UP") ||
      event.regions?.includes("north"),
      `${event.id}: event does not match UP`
    );
  }
});

test("getVratFestivalById returns the correct event", () => {
  const knownEvent = getVratFestivalById("republic-day");

  assert.ok(knownEvent);
  assert.equal(knownEvent.id, "republic-day");
});

test("getVratFestivalById returns null for an unknown ID", () => {
  const event = getVratFestivalById(
    "this-festival-does-not-exist"
  );

  assert.equal(event, null);
});
