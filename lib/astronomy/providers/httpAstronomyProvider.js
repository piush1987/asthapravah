
const DEFAULT_TIMEOUT_MS = 15000;

function isObject(value) {
  return (
    value !== null &&
    typeof value === 'object' &&
    !Array.isArray(value)
  );
}

function createApiError(message, code, details = {}) {
  const error = new Error(message);
  error.name = 'AstronomyApiError';
  error.code = code;
  error.details = details;
  return error;
}

function validateProviderConfig({
  name,
  endpoint,
  capabilities,
  normalizeResponse,
  timeoutMs,
}) {
  if (typeof name !== 'string' || !name.trim()) {
    throw new TypeError('A provider name is required.');
  }

  if (typeof endpoint !== 'string' || !endpoint.trim()) {
    throw new TypeError('A valid API endpoint is required.');
  }

  let parsedEndpoint;

  try {
    parsedEndpoint = new URL(endpoint);
  } catch {
    throw new TypeError('The API endpoint must be a valid URL.');
  }

  if (!['https:', 'http:'].includes(parsedEndpoint.protocol)) {
    throw new TypeError('Only HTTP and HTTPS endpoints are supported.');
  }

  if (
    parsedEndpoint.protocol !== 'https:' &&
    process.env.NODE_ENV === 'production'
  ) {
    throw new TypeError('Production astronomy APIs must use HTTPS.');
  }

  if (!isObject(capabilities)) {
    throw new TypeError('Provider capabilities are required.');
  }

  if (
    !Array.isArray(capabilities.profiles) ||
    capabilities.profiles.length === 0
  ) {
    throw new TypeError('At least one supported profile is required.');
  }

  if (typeof normalizeResponse !== 'function') {
    throw new TypeError('A response normalizer is required.');
  }

  if (
    !Number.isFinite(timeoutMs) ||
    timeoutMs < 1000 ||
    timeoutMs > 120000
  ) {
    throw new RangeError(
      'timeoutMs must be between 1000 and 120000.'
    );
  }

  return parsedEndpoint.toString();
}

function safeResponseMessage(payload, fallback) {
  if (
    isObject(payload) &&
    typeof payload.message === 'string' &&
    payload.message.trim()
  ) {
    return payload.message.slice(0, 500);
  }

  if (
    isObject(payload) &&
    typeof payload.error === 'string' &&
    payload.error.trim()
  ) {
    return payload.error.slice(0, 500);
  }

  return fallback;
}

export function createHttpAstronomyProvider({
  name,
  endpoint,
  apiKey,
  apiKeyHeader = 'Authorization',
  apiKeyPrefix = 'Bearer ',
  headers = {},
  capabilities,
  normalizeResponse,
  timeoutMs = DEFAULT_TIMEOUT_MS,
  enabled = true,
  priority = 50,
  fetchImpl = globalThis.fetch,
}) {
  const normalizedEndpoint = validateProviderConfig({
    name,
    endpoint,
    capabilities,
    normalizeResponse,
    timeoutMs,
  });

  if (typeof fetchImpl !== 'function') {
    throw new TypeError('A compatible fetch implementation is required.');
  }

  if (typeof enabled !== 'boolean') {
    throw new TypeError('enabled must be a boolean.');
  }

  if (!Number.isFinite(priority)) {
    throw new TypeError('priority must be a finite number.');
  }

  if (
    apiKey !== undefined &&
    (typeof apiKey !== 'string' || !apiKey.trim())
  ) {
    throw new TypeError('apiKey must be a non-empty string when supplied.');
  }

  if (
    typeof apiKeyHeader !== 'string' ||
    !apiKeyHeader.trim()
  ) {
    throw new TypeError('apiKeyHeader must be a non-empty string.');
  }

  const configuredHeaders = { ...headers };

  if (apiKey) {
    configuredHeaders[apiKeyHeader] =
      `${apiKeyPrefix ?? ''}${apiKey}`;
  }

  return Object.freeze({
    name,
    role: 'production',
    enabled,
    priority,
    capabilities: Object.freeze({
      ...capabilities,
      profiles: Object.freeze([...capabilities.profiles]),
      requestedData: Object.freeze([
        ...(capabilities.requestedData ?? []),
      ]),
      positionTypes: Object.freeze([
        ...(capabilities.positionTypes ?? []),
      ]),
      bodies: Object.freeze([
        ...(capabilities.bodies ?? []),
      ]),
    }),

    async calculate(request) {
      if (!isObject(request)) {
        throw createApiError(
          'A valid astronomy request is required.',
          'INVALID_REQUEST'
        );
      }

      if (!capabilities.profiles.includes(request.profile)) {
        throw createApiError(
          `Provider ${name} does not support profile ${request.profile}.`,
          'UNSUPPORTED_PROFILE'
        );
      }

      const controller = new AbortController();
      const timeout = setTimeout(
        () => controller.abort(),
        timeoutMs
      );

      let response;

      try {
        response = await fetchImpl(normalizedEndpoint, {
          method: 'POST',
          headers: {
            Accept: 'application/json',
            'Content-Type': 'application/json',
            ...configuredHeaders,
          },
          body: JSON.stringify({
            contractVersion: request.contractVersion,
            request,
          }),
          signal: controller.signal,
        });
      } catch (error) {
        if (error?.name === 'AbortError') {
          throw createApiError(
            `Astronomy API timed out after ${timeoutMs} ms.`,
            'API_TIMEOUT'
          );
        }

        throw createApiError(
          'Unable to connect to the astronomy API.',
          'API_NETWORK_ERROR',
          { cause: error?.message ?? String(error) }
        );
      } finally {
        clearTimeout(timeout);
      }

      let payload;

      try {
        const contentType =
          response.headers?.get?.('content-type') ?? '';

        if (!contentType.toLowerCase().includes('application/json')) {
          throw new Error('API response is not JSON.');
        }

        payload = await response.json();
      } catch (error) {
        throw createApiError(
          'Astronomy API returned an invalid response payload.',
          'API_INVALID_RESPONSE',
          { cause: error?.message ?? String(error) }
        );
      }

      if (!response.ok) {
        throw createApiError(
          safeResponseMessage(
            payload,
            `Astronomy API returned HTTP ${response.status}.`
          ),
          'API_HTTP_ERROR',
          { status: response.status }
        );
      }

      if (!isObject(payload)) {
        throw createApiError(
          'Astronomy API response must be an object.',
          'API_INVALID_RESPONSE'
        );
      }

      const normalizedResult = await normalizeResponse({
        payload,
        request,
        providerName: name,
      });

      if (!isObject(normalizedResult)) {
        throw createApiError(
          'API response normalizer did not return a valid result.',
          'API_NORMALIZATION_ERROR'
        );
      }

      return normalizedResult;
    },
  });
}
