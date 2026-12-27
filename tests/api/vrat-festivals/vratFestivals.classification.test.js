
import test from "node:test";
import assert from "node:assert/strict";

import {
  VRAT_FESTIVAL_MASTER,
  FESTIVAL_CATEGORIES,
  getVratFestivalCategoriesWithCounts,
} from "../../../data/vratFestivals.js";

const EXPECTED_CATEGORY_COUNTS = {
  vrat: 40,
  parva: 43,
  jayanti: 23,
  sankranti: 12,
  regional: 16,
  seasonal: 34,
  national: 3,
  "religious-mela": 33,
};

const EXPECTED_SUBCATEGORY_COUNTS = {
  "vrat|ekadashi": 24,
  "vrat|vrat": 11,
  "vrat|regional-tradition": 6,
  "parva|parva": 27,
  "parva|regional-tradition": 17,
  "jayanti|general": 19,
  "jayanti|jayanti": 3,
  "jayanti|regional-tradition": 1,
};

test("all eight festival categories are defined", () => {
  assert.equal(FESTIVAL_CATEGORIES.length, 8);

  const ids = FESTIVAL_CATEGORIES.map((category) => category.id);

  assert.equal(new Set(ids).size, ids.length);

  for (const category of FESTIVAL_CATEGORIES) {
    assert.ok(category.name, `${category.id}: Hindi name missing`);
    assert.ok(category.nameEn, `${category.id}: English name missing`);
    assert.ok(Number.isInteger(category.order));
  }
});

test("every event belongs to a defined category", () => {
  const categoryIds = new Set(
    FESTIVAL_CATEGORIES.map((category) => category.id)
  );

  for (const event of VRAT_FESTIVAL_MASTER) {
    assert.ok(
      categoryIds.has(event.categoryId),
      `${event.id}: unknown category ${event.categoryId}`
    );
  }
});

test("all category counts match the catalog", () => {
  const actual = getVratFestivalCategoriesWithCounts();

  const actualCounts = Object.fromEntries(
    actual.map((category) => [category.id, category.count])
  );

  assert.deepEqual(actualCounts, EXPECTED_CATEGORY_COUNTS);
});

test("active category counts add up to all 204 active events", () => {
  const total = Object.values(EXPECTED_CATEGORY_COUNTS)
    .reduce((sum, count) => sum + count, 0);

  assert.equal(total, 204);
});

test("Vrat category contains the expected 41 records", () => {
  const events = VRAT_FESTIVAL_MASTER.filter(
    (event) => event.categoryId === "vrat"
  );

  assert.equal(events.length, 41);
});

test("Parva category contains the expected 44 records", () => {
  const events = VRAT_FESTIVAL_MASTER.filter(
    (event) => event.categoryId === "parva"
  );

  assert.equal(events.length, 44);

  assert.equal(
    events.filter((event) => event.scope === "national").length,
    27
  );

  assert.equal(
    events.filter((event) => event.scope === "state").length,
    17
  );
});

test("Jayanti category contains the expected 23 records", () => {
  const events = VRAT_FESTIVAL_MASTER.filter(
    (event) => event.categoryId === "jayanti"
  );

  assert.equal(events.length, 23);
});

test("Vrat, Parva and Jayanti subcategories match expected counts", () => {
  const actual = {};

  for (const event of VRAT_FESTIVAL_MASTER) {
    const key = `${event.categoryId}|${event.subcategoryId}`;
    actual[key] = (actual[key] ?? 0) + 1;
  }

  for (const [key, expectedCount] of Object.entries(
    EXPECTED_SUBCATEGORY_COUNTS
  )) {
    assert.equal(
      actual[key] ?? 0,
      expectedCount,
      `${key}: unexpected subcategory count`
    );
  }
});

test("all national civil observances belong to national category", () => {
  const events = VRAT_FESTIVAL_MASTER.filter(
    (event) => event.eventType === "national-civil"
  );

  assert.equal(events.length, 3);

  for (const event of events) {
    assert.equal(event.categoryId, "national");
    assert.equal(event.scope, "national");
    assert.equal(event.dateResolutionType, "fixed-civil-date");
  }
});

test("all catalog events have a supported scope", () => {
  for (const event of VRAT_FESTIVAL_MASTER) {
    assert.ok(
      ["national", "state"].includes(event.scope),
      `${event.id}: invalid scope`
    );
  }
});

test("every event has Hindi and English names", () => {
  for (const event of VRAT_FESTIVAL_MASTER) {
    assert.ok(
      event.name?.hi?.trim(),
      `${event.id}: Hindi name missing`
    );

    assert.ok(
      event.name?.en?.trim(),
      `${event.id}: English name missing`
    );
  }
});
