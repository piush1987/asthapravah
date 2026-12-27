
import {
  getVratFestivalRuleCatalog,
} from "../../data/vratFestivals.js";

import {
  resolvePanchangObservances,
} from "./resolvePanchangObservances.js";

/**
 * Read-only metadata adapter.
 * Does not call the legacy matching function.
 */
export function getFestivalMetadata() {
  const catalog = getVratFestivalRuleCatalog();

  if (!Array.isArray(catalog)) {
    throw new TypeError(
      "Vrat festival catalog must return an array."
    );
  }

  return catalog.map((record) => ({
    ...record,
    id: record.id,
    name: record.title,
    symbolKey: record.symbolKey ?? null,
    imageUrl: record.imageUrl ?? record.image_url ?? null,
  }));
}

/**
 * New astronomy-driven observance entry point.
 * All astronomical values must come from the decorated service.
 */
export function resolveObservances({
  date,
  astronomy,
  metadata,
}) {
  return resolvePanchangObservances({
    date,
    astronomy,
    metadata,
  });
}

export const PANCHANG_EVENT_CONFIGURATION = Object.freeze({
  timezone: "Asia/Kolkata",
  location: Object.freeze({
    name: "Ambedkar Nagar, Uttar Pradesh, India",
    latitude: 26.4345,
    longitude: 82.5403,
    elevation: 0,
  }),
  monthSystem: "purnimanta",
});

export function getPanchangEventServiceOptions() {
  return {
    ...PANCHANG_EVENT_CONFIGURATION,
    getFestivalMetadata,
    resolveObservances,
  };
}
