
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

import vratFestivalsApi from "../../../pages/api/vrat-festivals.js";

const UI_FILE = new URL(
  "../../../pages/sadhana/vrat-tyohar.js",
  import.meta.url
);

function createResponse() {
  return {
    statusCode: 200,
    headers: {},
    body: null,

    status(code) {
      this.statusCode = code;
      return this;
    },

    setHeader(name, value) {
      this.headers[name] = value;
      return this;
    },

    json(data) {
      this.body = data;
      return this;
    },

    end(data) {
      this.body = data;
      return this;
    },
  };
}

test(
  "TRACE: real Vrat/Festivals API response through UI handoff and rendering path",
  { timeout: 180000 },
  async () => {
    console.log("\n========== 1. UI SOURCE ==========");

    const uiSource = await readFile(UI_FILE, "utf8");

    const checkpoints = [
      {
        name: "Location readiness gate",
        pattern: /if\s*\(!locationReady\s*\|\|\s*!panchangLocation\)\s*return/,
      },
      {
        name: "API fetch URL",
        pattern: /fetch\s*\(\s*`\/api\/vrat-festivals\?/,
      },
      {
        name: "Response JSON parsing",
        pattern: /const\s+data\s*=\s*await\s+response\.json\s*\(\s*\)/,
      },
      {
        name: "Response success validation",
        pattern: /if\s*\(\s*!response\.ok\s*\|\|\s*!data\.success\s*\)/,
      },
      {
        name: "API items assigned to React state",
        pattern: /setItems\s*\(\s*Array\.isArray\(data\.items\)/,
      },
      {
        name: "Filter operates on items",
        pattern: /const\s+filteredItems\s*=\s*useMemo\s*\(\s*\(\)\s*=>\s*\{\s*return\s+items\.filter/,
      },
      {
        name: "Filtered items passed to ObservanceCard",
        pattern: /filteredItems\.map\s*\(\s*\(item\)\s*=>\s*\(\s*<ObservanceCard/,
      },
    ];

    for (const checkpoint of checkpoints) {
      const passed = checkpoint.pattern.test(uiSource);

      console.log(
        `${passed ? "PASS" : "FAIL"} | ${checkpoint.name}`
      );

      assert.ok(
        passed,
        `UI handoff checkpoint failed: ${checkpoint.name}`
      );
    }

    console.log("\n========== 2. ACTUAL API EXECUTION ==========");

    const req = {
      method: "GET",
      query: {
        calendar: "gregorian",
        year: "2027",
        month: "0",
        monthSystem: "purnimanta",
      },
      headers: {},
    };

    const res = createResponse();

    await vratFestivalsApi(req, res);

    console.log("HTTP status:", res.statusCode);
    console.log("Response success:", res.body?.success);
    console.log("Response calendar:", res.body?.calendar);
    console.log("Response range:", res.body?.range);
    console.log("API items count:", res.body?.items?.length);

    assert.equal(
      res.statusCode,
      200,
      `API returned HTTP ${res.statusCode}: ${JSON.stringify(res.body)}`
    );

    assert.equal(res.body?.success, true);
    assert.ok(Array.isArray(res.body?.items));

    console.log("\n========== 3. API ITEMS TRACE ==========");

    const apiItems = res.body.items;

    console.log(
      "API item IDs:",
      apiItems.map((item) => item.id)
    );

    console.log(
      "API item titles:",
      apiItems.map((item) => item.title)
    );

    assert.ok(
      apiItems.length > 0,
      "Actual API returned zero items for January 2027"
    );

    for (const item of apiItems) {
      assert.ok(item.id, "API item is missing id");
      assert.ok(item.title, `API item ${item.id} is missing title`);
      assert.ok(item.date, `API item ${item.id} is missing date`);
    }

    console.log("\n========== 4. API → UI CONTRACT ==========");

    assert.match(
      uiSource,
      /Array\.isArray\(data\.items\)\s*\?\s*data\.items\s*:\s*\[\]/
    );

    console.log("PASS | API response items matches UI data.items");
    console.log("PASS | API items contain id, title and date");

    console.log("\n========== 5. UI FILTER AND RENDER CONTRACT ==========");

    const stateAssignmentIndex = uiSource.indexOf(
      "setItems("
    );

    const filterIndex = uiSource.indexOf(
      "const filteredItems = useMemo"
    );

    const renderIndex = uiSource.indexOf(
      "filteredItems.map"
    );

    assert.ok(stateAssignmentIndex >= 0);
    assert.ok(filterIndex > stateAssignmentIndex);
    assert.ok(renderIndex > filterIndex);

    console.log("PASS | API items → React state → filter → card render order");

    console.log("\n========== TRACE SUMMARY ==========");
    console.log("API status:", res.statusCode);
    console.log("API items:", apiItems.length);
    console.log("UI state receiver: setItems(data.items)");
    console.log("UI filter: items.filter()");
    console.log("UI renderer: filteredItems.map(ObservanceCard)");

    console.log(
      "\nNOTE: React browser rendering is not executed by this test."
    );
    console.log(
      "This test executes the real API handler and verifies the UI source handoff contract."
    );
  }
);
