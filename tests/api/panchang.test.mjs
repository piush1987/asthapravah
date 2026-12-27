
import test from "node:test";
import assert from "node:assert/strict";

import {
  createPanchangHandler,
} from "../../pages/api/panchang.js";

function createMockResponse() {
  return {
    statusCode: null,
    headers: {},
    body: null,

    setHeader(name, value) {
      this.headers[name] = value;
    },

    status(code) {
      this.statusCode = code;
      return this;
    },

    json(data) {
      this.body = data;
      return this;
    },
  };
}

test(
  "Panchang API defaults to Purnimanta when monthSystem is not provided",
  async () => {
    let receivedArguments = null;

    const handler = createPanchangHandler({
      getPanchangFn: async (...args) => {
        receivedArguments = args;

        return {
          tithi: "Test Tithi",
        };
      },

      getEnglishDateFn: () => "16 December 2026",

      normalizeLocationFn: () => ({
        latitude: 26.5,
        longitude: 82.7,
        elevation: 100,
      }),
    });

    const req = {
      method: "GET",
      query: {
        date: "2026-12-16",
      },
    };

    const res = createMockResponse();

    await handler(req, res);

    assert.equal(
      res.statusCode,
      200,
      "API must return HTTP 200"
    );

    assert.ok(
      receivedArguments,
      "Panchang calculation must be called"
    );

    assert.equal(
      receivedArguments[0],
      "2026-12-16",
      "Requested date must be passed to Panchang calculation"
    );

    assert.deepEqual(
      receivedArguments[2],
      {
        monthSystem: "purnimanta",
      },
      "Default month system must be Purnimanta"
    );

    assert.equal(
      res.body.tithi,
      "Test Tithi"
    );

    assert.equal(
      res.body.englishDate,
      "16 December 2026"
    );
  }
);

test(
  "Panchang API rejects an invalid calendar date before calculation",
  async () => {
    let calculationCalled = false;

    const handler = createPanchangHandler({
      getPanchangFn: async () => {
        calculationCalled = true;
        return {};
      },

      getEnglishDateFn: () => "Invalid",

      normalizeLocationFn: () => ({}),
    });

    const req = {
      method: "GET",
      query: {
        date: "2026-02-31",
      },
    };

    const res = createMockResponse();

    await handler(req, res);

    assert.equal(
      res.statusCode,
      400,
      "Invalid calendar date must return HTTP 400"
    );

    assert.equal(
      calculationCalled,
      false,
      "Panchang calculation must not run for an invalid date"
    );

    assert.equal(
      res.body.error,
      "अमान्य कैलेंडर तारीख।"
    );
  }
);
