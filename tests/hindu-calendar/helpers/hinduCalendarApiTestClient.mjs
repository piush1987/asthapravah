
import handler from "../../../pages/api/hindu-calendar.js";

import {
  getCommonAstronomy,
  resetCommonAstronomyForTests,
} from "../../../lib/astronomy/createCommonAstronomy.js";

export const TEST_LOCATION = Object.freeze({
  id: "ambedkar-nagar-default",
  name: "Ambedkar Nagar",
  displayName: "Ambedkar Nagar, Uttar Pradesh, India",
  latitude: 26.4295,
  longitude: 82.5403,
  elevation: 100,
  timezone: "Asia/Kolkata",
  source: "AsthaPravah Default",
});

resetCommonAstronomyForTests();

getCommonAstronomy({
  eventServiceOptions: {
    location: TEST_LOCATION,
  },
});

const originalFetch = globalThis.fetch;

async function invokeHandler(url, init = {}) {
  const parsedUrl = new URL(
    url instanceof URL ? url.href : String(url),
    "http://localhost:3000"
  );

  const query = Object.fromEntries(
    parsedUrl.searchParams.entries()
  );

  const req = {
    method: init.method ?? "GET",
    query,
    headers: init.headers ?? {},
    body: init.body,
  };

  const responseHeaders = {};

  const res = {
    statusCode: 200,
    body: null,

    setHeader(name, value) {
      responseHeaders[name.toLowerCase()] = value;
      return this;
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

  await handler(req, res);

  const body = res.body;

  return {
    ok: res.statusCode >= 200 && res.statusCode < 300,
    status: res.statusCode,
    statusText: "",
    headers: new Headers(responseHeaders),

    async json() {
      return body;
    },

    async text() {
      return JSON.stringify(body);
    },
  };
}

globalThis.fetch = async (input, init = {}) => {
  const url =
    input instanceof Request
      ? input.url
      : input instanceof URL
        ? input.href
        : String(input);

  const parsedUrl = new URL(url, "http://localhost:3000");

  if (parsedUrl.pathname === "/api/hindu-calendar") {
    return invokeHandler(parsedUrl, init);
  }

  if (typeof originalFetch === "function") {
    return originalFetch(input, init);
  }

  throw new Error(
    `Test fetch is not configured for: ${parsedUrl.pathname}`
  );
};
