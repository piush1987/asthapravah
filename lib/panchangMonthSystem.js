export const DEFAULT_PANCHANG_MONTH_SYSTEM = "purnimanta";

export const PANCHANG_MONTH_SYSTEM_EVENT =
  "asthapravah:panchang-month-system-change";

const STORAGE_KEY = "asthapravah_panchang_month_system";

export function normalizePanchangMonthSystem(value) {
  return value === "amanta" ? "amanta" : "purnimanta";
}

export function getSavedPanchangMonthSystem() {
  if (typeof window === "undefined") {
    return DEFAULT_PANCHANG_MONTH_SYSTEM;
  }

  try {
    return normalizePanchangMonthSystem(
      window.localStorage.getItem(STORAGE_KEY)
    );
  } catch {
    return DEFAULT_PANCHANG_MONTH_SYSTEM;
  }
}

export function savePanchangMonthSystem(value) {
  if (typeof window === "undefined") return;

  const monthSystem = normalizePanchangMonthSystem(value);

  try {
    window.localStorage.setItem(STORAGE_KEY, monthSystem);
  } catch (error) {
    console.warn("Panchang month system could not be saved:", error);
  }

  window.dispatchEvent(
    new CustomEvent(PANCHANG_MONTH_SYSTEM_EVENT, {
      detail: monthSystem,
    })
  );
}