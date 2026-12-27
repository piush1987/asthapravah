
import { useEffect, useState } from "react";
import Head from "next/head";

import {
  CalendarDays,
  Sunrise,
  Sunset,
  Moon,
  MoonStar,
  ChevronLeft,
  ChevronRight,
  MapPin,
  Info,
  Sparkles,
  Star,
  Clock3,
  Search,
  X,
  LoaderCircle,
  Check,
  Sun,
  Compass,
  Orbit,
} from "lucide-react";

import {
  DEFAULT_PANCHANG_LOCATION,
  getSavedPanchangLocation,
  savePanchangLocation,
  normalizeClientLocation,
} from "../../lib/panchangLocation.js";

import {
  DEFAULT_PANCHANG_MONTH_SYSTEM,
  getSavedPanchangMonthSystem,
  savePanchangMonthSystem,
} from "../../lib/panchangMonthSystem.js";


// ======================================================
// DATE HELPERS
// ======================================================

function getIndiaToday() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function changeDate(dateString, days) {
  const [year, month, day] = dateString.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day + days));

  return [
    date.getUTCFullYear(),
    String(date.getUTCMonth() + 1).padStart(2, "0"),
    String(date.getUTCDate()).padStart(2, "0"),
  ].join("-");
}

function getHindiDate(dateString) {
  if (!dateString) return "";

  const [year, month, day] = dateString.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day, 6, 30));

  return new Intl.DateTimeFormat("hi-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Kolkata",
    numberingSystem: "deva",
  }).format(date);
}

function formatHindiTime(utc, timezone = "Asia/Kolkata") {
  if (!utc) return "समय उपलब्ध नहीं";

  const date = new Date(utc);

  if (Number.isNaN(date.getTime())) {
    return "समय उपलब्ध नहीं";
  }

  const hour = Number(
    new Intl.DateTimeFormat("en-IN", {
      timeZone: timezone,
      hour: "2-digit",
      hourCycle: "h23",
    }).format(date)
  );

  let period;

  if (hour >= 4 && hour < 10) {
    period = "सुबह";
  } else if (hour >= 10 && hour < 12) {
    period = "पूर्वाह्न";
  } else if (hour >= 12 && hour < 16) {
    period = "दोपहर";
  } else if (hour >= 16 && hour < 19) {
    period = "शाम";
  } else {
    period = "रात्रि";
  }

  const formattedTime = new Intl.DateTimeFormat("hi-IN", {
    timeZone: timezone,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    numberingSystem: "deva",
  }).format(date);

  return `${period} ${formattedTime} बजे`;
}



function formatHindiDateTime(utc, timezone = "Asia/Kolkata") {
  if (!utc) return "समय उपलब्ध नहीं";

  const date = new Date(utc);

  if (Number.isNaN(date.getTime())) {
    return "समय उपलब्ध नहीं";
  }

  const hindiDate = new Intl.DateTimeFormat("hi-IN", {
    timeZone: timezone,
    day: "2-digit",
    month: "long",
    year: "numeric",
    numberingSystem: "deva",
  }).format(date);

  const englishDigitDate = new Intl.DateTimeFormat("hi-IN", {
    timeZone: timezone,
    day: "2-digit",
    month: "long",
    year: "numeric",
    numberingSystem: "latn",
  }).format(date);

  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: timezone,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);

  const hour = Number(parts.find((part) => part.type === "hour")?.value);
  const minute = parts.find((part) => part.type === "minute")?.value;

  let period = "रात्रि";

  if (hour >= 4 && hour < 10) period = "सुबह";
  else if (hour >= 10 && hour < 12) period = "पूर्वाह्न";
  else if (hour >= 12 && hour < 16) period = "दोपहर";
  else if (hour >= 16 && hour < 19) period = "शाम";

  const hindiTime = `${String(hour).padStart(2, "0")}:${minute}`
    .replace(/[0-9]/g, (digit) => "०१२३४५६७८९"[Number(digit)]);

  const englishTime = `${String(hour).padStart(2, "0")}:${minute}`;

  return `${englishDigitDate}, ${period} ${englishTime} बजे`;
}


function formatTransitionDateTime(transition, timezone = "Asia/Kolkata") {
  return formatHindiDateTime(transition?.utc, timezone);
}
function safeValue(value, fallback = "उपलब्ध नहीं") {
  if (value === null || value === undefined || value === "") {
    return fallback;
  }

  if (typeof value === "object") {
    return (
      value.localTime ||
      value.time ||
      value.formatted ||
      value.name ||
      value.status ||
      fallback
    );
  }

  return value;
}

function safeDegrees(value) {
  const number = Number(value);
  return Number.isFinite(number) ? `${number.toFixed(4)}°` : "उपलब्ध नहीं";
}

// ======================================================
// DESIGN CONSTANTS
// ======================================================

const COLORS = {
  maroon: "#541C2B",
  deepMaroon: "#35111D",
  saffron: "#B95B24",
  gold: "#B28A45",
  paleGold: "#E8D7B5",
  ivory: "#FFFDF8",
  ink: "#332820",
  muted: "#81766B",
  line: "#E9DFCE",
};

// ======================================================
// SMALL EDITORIAL COMPONENTS
// ======================================================

function SectionEyebrow({ children, light = false }) {
  return (
    <div
      className={`mb-3 flex items-center gap-3 text-[10px] font-bold uppercase tracking-[0.24em] ${
        light ? "text-[#DCC18D]" : "text-[#A77D3E]"
      }`}
    >
      <span className="h-px w-7 bg-current" />
      {children}
      <span className="h-px flex-1 bg-current opacity-40" />
    </div>
  );
}

function GoldDivider({ className = "" }) {
  return (
    <div className={`flex items-center gap-3 ${className}`}>
      <span className="h-px flex-1 bg-[#D9C49D]" />
      <span className="h-1.5 w-1.5 rotate-45 border border-[#B28A45]" />
      <span className="h-px flex-1 bg-[#D9C49D]" />
    </div>
  );
}

function DetailRow({ label, value, description, accent = false }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-[#EAE1D3] py-4 last:border-b-0">
      <div className="min-w-0">
        <p className="text-xs font-medium text-[#8B7B6A]">{label}</p>
        {description && (
          <p className="mt-1 text-[11px] leading-5 text-[#A19789]">
            {description}
          </p>
        )}
      </div>

      <p
        className={`max-w-[62%] text-right text-sm font-bold leading-7 ${
          accent ? "text-[#9A542B]" : "text-[#3E3028]"
        }`}
      >
        {safeValue(value)}
      </p>
    </div>
  );
}

// ======================================================
// PANCHANG ANG CARD
// ======================================================

function PanchangAngCard({
 number,
  title,
  name,
  subtitle,
  transition,
  timezone = "Asia/Kolkata",
  Icon = Sparkles,
}) {
  const hasTransition = Boolean(transition?.utc);

  return (
    <div className="relative overflow-hidden border border-[#DCC9A8] bg-[#FFFDF8] p-5 sm:p-6">
      <div className="pointer-events-none absolute -right-8 -top-8 h-28 w-28 rounded-full border border-[#DCC9A8]/50" />

      <div className="relative">
        <div className="mb-5 flex items-center justify-between">
          <div className="flex h-10 w-10 items-center justify-center border border-[#DCC9A8] text-[#A77D3E]">
            <Icon size={20} strokeWidth={1.5} />
          </div>

          <span className="text-xs font-bold tracking-[0.18em] text-[#B28A45]">
            {number}
          </span>
        </div>

        <p className="text-[10px] font-bold tracking-[0.2em] text-[#A17A42]">
          {title}
        </p>

        <h3 className="mt-2 text-2xl font-bold leading-relaxed text-[#541C2B]">
          {safeValue(name)}
        </h3>

        {subtitle && (
          <p className="mt-1 text-xs text-[#918477]">
            {subtitle}
          </p>
        )}

        {hasTransition && (
          <div className="mt-5 border-t border-[#EAE1D3] pt-4">
            <div className="flex items-center gap-2 text-[#A17A42]">
              <Clock3 size={14} />

              <span className="text-[10px] font-bold tracking-[0.12em]">
                अगला परिवर्तन
              </span>
            </div>

            <p className="mt-2 text-xs font-semibold leading-6 text-[#654535]">
              {formatTransitionDateTime(transition, timezone)}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

// ======================================================
// LUNAR MONTH SYSTEM SELECTOR
// ======================================================

function MonthSystemSelector({
  value,
  onChange,
  purnimanta,
  amanta,
}) {
  const options = [
    {
      value: "purnimanta",
      label: "पूर्णिमांत",
      description: "पूर्णिमा से पूर्णिमा तक",
      month: purnimanta,
    },
    {
      value: "amanta",
      label: "अमान्त",
      description: "अमावस्या से अमावस्या तक",
      month: amanta,
    },
  ];

  return (
    <section className="mb-8 border-y border-[#DCC9A8] bg-[#FBF7EF] px-5 py-5 sm:px-7">
      <div className="mb-4">
        <p className="text-[10px] font-bold tracking-[0.2em] text-[#A17A42]">
          LUNAR MONTH SYSTEM
        </p>

        <h3 className="mt-2 text-lg font-bold text-[#541C2B]">
          चंद्र मास पद्धति
        </h3>

        <p className="mt-1 text-xs leading-6 text-[#918477]">
          पंचांग में मास का नाम देखने के लिए अपनी पसंद की पद्धति चुनें।
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {options.map((option) => {
          const active = value === option.value;

          return (
            <button
              key={option.value}
              type="button"
              onClick={() => onChange(option.value)}
              aria-pressed={active}
              className={`border px-4 py-4 text-left transition ${
                active
                  ? "border-[#9A542B] bg-[#541C2B] text-[#FFF8EB]"
                  : "border-[#DCC9A8] bg-[#FFFDF8] text-[#541C2B] hover:bg-[#F5EBDD]"
              }`}
            >
              <div className="flex items-center justify-between gap-3">
                <span className="text-base font-bold">
                  {option.label}
                </span>

                {active && (
                  <Check size={18} className="text-[#E8D7B5]" />
                )}
              </div>

              <p
                className={`mt-1 text-[11px] ${
                  active ? "text-[#E6D5B7]" : "text-[#918477]"
                }`}
              >
                {option.description}
              </p>

              <p
                className={`mt-3 text-sm font-bold ${
                  active ? "text-[#FFF8EB]" : "text-[#9A542B]"
                }`}
              >
                {option.month?.isAdhikMaas ? "अधिक " : ""}
                {safeValue(option.month?.month)}
              </p>

              <p
                className={`mt-1 text-[10px] ${
                  active ? "text-[#DCC18D]" : "text-[#A19688]"
                }`}
              >
                {active ? "चयनित पद्धति" : "चुनने के लिए क्लिक करें"}
              </p>
            </button>
          );
        })}
      </div>
    </section>
  );
}

// ======================================================
// LOCATION SELECTOR
// ======================================================

function LocationSelector({ selectedLocation, onSelect }) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const [isOpen, setIsOpen] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState("");

  useEffect(() => {
    const search = query.trim();

    if (!isOpen || search.length < 2) {
      setResults([]);
      setIsSearching(false);
      setSearchError("");
      return undefined;
    }

    const controller = new AbortController();

    const timer = setTimeout(async () => {
      setIsSearching(true);
      setSearchError("");

      try {
        const response = await fetch(
          `/api/locations?q=${encodeURIComponent(search)}`,
          {
            method: "GET",
            signal: controller.signal,
          }
        );

        const result = await response.json();

        if (!response.ok) {
          throw new Error(result.error || "स्थान खोजा नहीं जा सका।");
        }

        setResults(Array.isArray(result.results) ? result.results : []);
      } catch (error) {
        if (error.name === "AbortError") return;

        setSearchError(error.message || "स्थान खोजने में समस्या हुई।");
        setResults([]);
      } finally {
        if (!controller.signal.aborted) {
          setIsSearching(false);
        }
      }
    }, 350);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, isOpen]);

  function handleSelect(location) {
    const normalized = normalizeClientLocation(location);

    onSelect(normalized);
    setQuery("");
    setResults([]);
    setIsOpen(false);
    setSearchError("");
  }

  return (
    <section className="relative border-y border-[#E5D6BD] bg-[#FBF7EF]">
      <div className="grid gap-6 py-6 md:grid-cols-[0.85fr_1.15fr] md:items-center">
        <div className="flex items-start gap-4">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center border border-[#DCC69E] text-[#986D36]">
            <MapPin size={20} strokeWidth={1.5} />
          </div>

          <div className="min-w-0">
            <p className="mb-1 text-[10px] font-bold tracking-[0.2em] text-[#A17A42]">
              SELECTED LOCATION
            </p>

            <p className="text-base font-bold leading-7 text-[#4A2630]">
              {selectedLocation.displayName}
            </p>

            <p className="mt-1 text-[11px] text-[#938477]">
              इसी स्थान के अनुसार पंचांग की गणना की जाएगी
            </p>
          </div>
        </div>

        <div className="relative">
          <label
            htmlFor="panchang-location-search"
            className="mb-2 block text-xs font-semibold text-[#66564A]"
          >
            अपना शहर या कस्बा बदलें
          </label>

          <div className="flex items-center border-b border-[#BFA77F] bg-transparent transition focus-within:border-[#8F542E]">
            <Search size={18} className="shrink-0 text-[#9C8059]" />

            <input
              id="panchang-location-search"
              type="search"
              value={query}
              onFocus={() => setIsOpen(true)}
              onChange={(event) => {
                setQuery(event.target.value);
                setIsOpen(true);
              }}
              placeholder="शहर का नाम लिखें..."
              autoComplete="off"
              className="h-12 w-full bg-transparent px-3 text-sm text-[#3E3028] outline-none placeholder:text-[#B0A597]"
            />

            {isSearching && (
              <LoaderCircle
                size={17}
                className="animate-spin text-[#A77D3E]"
              />
            )}

            {query && (
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  setResults([]);
                  setSearchError("");
                }}
                aria-label="खोज साफ करें"
                className="p-2 text-[#938477] hover:text-[#541C2B]"
              >
                <X size={17} />
              </button>
            )}
          </div>

          {isOpen && query.trim().length >= 2 && (
            <div className="absolute left-0 right-0 top-full z-40 mt-2 max-h-72 overflow-y-auto border border-[#E4D4B9] bg-[#FFFDF8] shadow-[0_14px_35px_rgba(53,17,29,0.13)]">
              {isSearching && (
                <div className="flex items-center gap-2 p-4 text-sm text-[#81766B]">
                  <LoaderCircle size={16} className="animate-spin" />
                  शहर खोजे जा रहे हैं...
                </div>
              )}

              {!isSearching && searchError && (
                <p role="alert" className="p-4 text-sm text-red-700">
                  {searchError}
                </p>
              )}

              {!isSearching && !searchError && results.length === 0 && (
                <p className="p-4 text-sm text-[#81766B]">
                  कोई स्थान नहीं मिला। दूसरे नाम से खोजें।
                </p>
              )}

              {!isSearching &&
                results.map((location) => (
                  <button
                    type="button"
                    key={location.id}
                    onClick={() => handleSelect(location)}
                    className="flex w-full items-start gap-3 border-b border-[#EFE7DA] px-4 py-3 text-left transition last:border-0 hover:bg-[#F7F0E4]"
                  >
                    <MapPin
                      size={16}
                      className="mt-1 shrink-0 text-[#A77D3E]"
                    />

                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold text-[#4A2630]">
                        {location.displayName}
                      </span>

                      <span className="mt-1 block text-[11px] text-[#968A7B]">
                        {location.country} ·{" "}
                        {location.elevation !== null &&
                        location.elevation !== undefined &&
                        location.elevation !== "" &&
                        Number.isFinite(Number(location.elevation))
                          ? `${Math.round(Number(location.elevation))} मीटर`
                          : "ऊँचाई उपलब्ध नहीं"}
                      </span>
                    </span>

                    {selectedLocation.id === location.id && (
                      <Check size={16} className="text-green-700" />
                    )}
                  </button>
                ))}
            </div>
          )}

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <p className="text-[10px] text-[#A19688]">
              कम से कम दो अक्षर लिखकर खोजें
            </p>

            <button
              type="button"
              onClick={() => handleSelect(DEFAULT_PANCHANG_LOCATION)}
              className="text-[11px] font-bold text-[#8F542E] hover:underline"
            >
              डिफॉल्ट स्थान
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

// ======================================================
// DATE NAVIGATION
// ======================================================

function DateNavigator({ selectedDate, onDateChange, onToday }) {
  return (
    <section className="border-y border-[#E5D6BD] py-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <CalendarDays size={20} className="text-[#A77D3E]" />

          <div>
            <p className="text-[10px] font-bold tracking-[0.2em] text-[#A17A42]">
              CALENDAR
            </p>
            <p className="text-sm font-semibold text-[#4A2630]">
              पंचांग की तारीख
            </p>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 sm:justify-end">
          <button
            type="button"
            onClick={() =>
              onDateChange((date) => changeDate(date, -1))
            }
            aria-label="पिछला दिन"
            className="flex h-10 w-10 items-center justify-center border border-[#DCC9A8] text-[#714634] transition hover:bg-[#F5EBDD]"
          >
            <ChevronLeft size={19} />
          </button>

          <input
            type="date"
            value={selectedDate}
            onChange={(event) => {
              if (event.target.value) {
                onDateChange(event.target.value);
              }
            }}
            className="h-10 min-w-0 border-b border-[#BFA77F] bg-transparent px-2 text-center text-sm font-semibold text-[#4A2630] outline-none focus:border-[#8F542E]"
          />

          <button
            type="button"
            onClick={() =>
              onDateChange((date) => changeDate(date, 1))
            }
            aria-label="अगला दिन"
            className="flex h-10 w-10 items-center justify-center border border-[#DCC9A8] text-[#714634] transition hover:bg-[#F5EBDD]"
          >
            <ChevronRight size={19} />
          </button>

          <button
            type="button"
            onClick={onToday}
            className="ml-1 border-b border-[#A77D3E] px-2 py-2 text-xs font-bold text-[#8F542E] transition hover:text-[#541C2B]"
          >
            आज
          </button>
        </div>
      </div>
    </section>
  );
}

// ======================================================
// TRANSITION TIMELINE
// ======================================================

function TransitionItem({ title, transition, description, number, timezone = "Asia/Kolkata", }) {
  return (
    <div className="relative grid grid-cols-[42px_1fr] gap-4">
      <div className="relative flex justify-center">
        <div className="z-10 flex h-9 w-9 items-center justify-center border border-[#C5A66D] bg-[#FFFDF8] text-xs font-bold text-[#8F542E]">
          {number}
        </div>

        <div className="absolute top-9 h-full w-px bg-[#DCC9A8]" />
      </div>

      <div className="pb-8">
        <p className="text-[10px] font-bold tracking-[0.16em] text-[#A17A42]">
          {title}
        </p>

        <p className="mt-2 text-base font-bold leading-8 text-[#4A2630]">
          {formatTransitionDateTime(transition)}
        </p>

        {description && (
          <p className="mt-1 text-xs leading-6 text-[#928477]">
            {description}
          </p>
        )}
      </div>
    </div>
  );
}

// ======================================================
// MAIN DAILY PANCHANG PAGE
// ======================================================

export default function DailyPanchangPage() {
  const [selectedDate, setSelectedDate] = useState("");
  const [englishDate, setEnglishDate] = useState("");
  const [monthSystem, setMonthSystem] = useState(DEFAULT_PANCHANG_MONTH_SYSTEM);

  const [selectedLocation, setSelectedLocation] = useState(
    DEFAULT_PANCHANG_LOCATION
  );

  const [locationReady, setLocationReady] = useState(false);

  const [panchangResult, setPanchangResult] = useState({
    date: null,
    locationKey: null,
    data: null,
    error: "",
    loading: true,
  });

  // Restore saved date, location and month system after mount.
  useEffect(() => {
    setSelectedDate(getIndiaToday());
    setSelectedLocation(getSavedPanchangLocation());
    setMonthSystem(getSavedPanchangMonthSystem());
    setLocationReady(true);
  }, []);

  // Fetch Panchang for the selected date, location and month system.
  useEffect(() => {
    if (!selectedDate || !locationReady) return undefined;

    const controller = new AbortController();

    // Include monthSystem in the request key so an old result
    // cannot remain visible after the user changes the system.
    const locationKey = JSON.stringify({
      location: selectedLocation,
      monthSystem,
    });

    setPanchangResult({
      date: selectedDate,
      locationKey,
      data: null,
      error: "",
      loading: true,
    });

    async function calculatePanchang() {
      try {
        const params = new URLSearchParams({
          date: selectedDate,
          location: JSON.stringify(selectedLocation),
          monthSystem,
        });

        const response = await fetch(
          `/api/panchang?${params.toString()}`,
          {
            method: "GET",
            signal: controller.signal,
          }
        );

        const result = await response.json();

        if (!response.ok) {
          throw new Error(
            result.error || "पंचांग की गणना नहीं हो सकी।"
          );
        }

        if (controller.signal.aborted) return;

        setPanchangResult({
          date: selectedDate,
          locationKey,
          data: result,
          error: "",
          loading: false,
        });

        setEnglishDate(result.englishDate || "");
      } catch (error) {
        if (error.name === "AbortError") return;

        console.error("Panchang calculation failed:", error);

        setPanchangResult({
          date: selectedDate,
          locationKey,
          data: null,
          error: error?.message || "पंचांग की गणना नहीं हो सकी।",
          loading: false,
        });
      }
    }

    calculatePanchang();

    return () => controller.abort();
  }, [selectedDate, selectedLocation, monthSystem, locationReady]);

  const currentLocationKey = JSON.stringify({
    location: selectedLocation,
    monthSystem,
  });

  const isCurrentResult =
    panchangResult.date === selectedDate &&
    panchangResult.locationKey === currentLocationKey;

  const panchang = isCurrentResult ? panchangResult.data : null;

  const calculationError = isCurrentResult
    ? panchangResult.error
    : "";

  const isLoading =
    !selectedDate ||
    !locationReady ||
    !isCurrentResult ||
    panchangResult.loading;

  const hindiDate = getHindiDate(selectedDate);

  const selectedLunarMonth =
    monthSystem === "amanta"
      ? panchang?.amanta
      : panchang?.purnimanta;

  const displayedMonth =
    selectedLunarMonth || {
      month: panchang?.month?.name || panchang?.month,
      monthIndex: panchang?.month?.index,
      isAdhikMaas: panchang?.month?.adhikMaas,
    };

  const displayedPanchangSummary = panchang
    ? `विक्रम संवत ${panchang.vikramSamvat} · ${
        displayedMonth.isAdhikMaas ? "अधिक " : ""
      }${safeValue(displayedMonth.month)} · ${panchang.paksha} · ${
        panchang.tithi?.name || ""
      }`
    : "";

  function handleMonthSystemChange(value) {
    setMonthSystem(value);
    savePanchangMonthSystem(value);
  }

  function handleLocationSelect(location) {
    setSelectedLocation(location);
    savePanchangLocation(location);
  }

  // Read formatted local event times from the API response.

const timezone = panchang?.timezone || "Asia/Kolkata";

const sunriseDisplay = formatHindiDateTime(
  panchang?.events?.sunrise?.utc,
  timezone
);

const sunsetDisplay = formatHindiDateTime(
  panchang?.events?.sunset?.utc,
  timezone
);

const moonriseDisplay = formatHindiDateTime(
  panchang?.events?.moonrise?.utc,
  timezone
);

const moonsetDisplay = formatHindiDateTime(
  panchang?.events?.moonset?.utc,
  timezone
);

  // The backend returns a zero-based tithi index.
  const tithiSequenceNumber = Number.isInteger(
    Number(panchang?.tithi?.index)
  )
    ? Number(panchang.tithi.index) + 1
    : null;

  return (
    <>
      <Head>
        <title>दैनिक पंचांग | AsthaPravah</title>

        <meta
          name="description"
          content="AsthaPravah पर दैनिक हिंदू पंचांग देखें। तिथि, पक्ष, मास, विक्रम संवत, सूर्योदय, नक्षत्र, चरण और उनके परिवर्तन का समय जानें।"
        />

        <meta
          name="keywords"
          content="दैनिक पंचांग, आज का पंचांग, हिंदू पंचांग, तिथि, नक्षत्र, चरण, विक्रम संवत, सूर्योदय"
        />
      </Head>

      <main
        className="min-h-screen overflow-hidden bg-[#FFFDF8] text-[#332820]"
        style={{
          backgroundImage:
            "radial-gradient(ellipse at 50% 0%, rgba(178,138,69,0.07), transparent 48%)",
        }}
      >
        <div className="mx-auto max-w-6xl px-4 pb-16 pt-8 sm:px-7 sm:pt-12 lg:px-10">

          {/* ==========================================
              ROYAL EDITORIAL MASTHEAD
          ========================================== */}

          <header className="relative mb-8 overflow-hidden border-y border-[#D9C49D] py-9 text-center sm:py-12">
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center opacity-[0.045]">
              <div className="h-64 w-64 rounded-full border-[1px] border-[#8F542E] sm:h-80 sm:w-80">
                <div className="m-5 flex h-[calc(100%-40px)] items-center justify-center rounded-full border border-[#8F542E]">
                  <div className="h-36 w-36 rotate-45 border border-[#8F542E] sm:h-48 sm:w-48" />
                </div>
              </div>
            </div>

            <div className="relative">
              <div className="mb-5 flex items-center justify-center gap-3 text-[10px] font-bold tracking-[0.35em] text-[#A17A42]">
                <span className="h-px w-8 bg-[#B28A45]" />
                ASTHAPRAVAH
                <span className="h-px w-8 bg-[#B28A45]" />
              </div>

              <div className="mb-4 flex justify-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-full border border-[#D8C29A] bg-[#FFFDF8] text-[#A77D3E]">
                  <Orbit size={25} strokeWidth={1.25} />
                </div>
              </div>

              <p className="mb-2 text-xs font-semibold tracking-[0.2em] text-[#9A7440]">
                सनातन परंपरा · काल गणना
              </p>

              <h1 className="text-4xl font-bold leading-tight tracking-wide text-[#541C2B] sm:text-5xl lg:text-6xl">
                दैनिक पंचांग
              </h1>

              <div className="mx-auto mt-5 max-w-lg">
                <GoldDivider />
              </div>

              <p className="mx-auto mt-5 max-w-xl text-sm leading-7 text-[#81766B] sm:text-base">
                तिथि, नक्षत्र, योग और खगोलीय समय का
                <br className="hidden sm:block" />
                भारतीय परंपरा पर आधारित दैनिक विवरण
              </p>
            </div>
          </header>

          {/* ==========================================
              LOCATION AND DATE CONTROLS
          ========================================== */}

          {locationReady && (
            <LocationSelector
              selectedLocation={selectedLocation}
              onSelect={handleLocationSelect}
            />
          )}

          {selectedDate && (
            <DateNavigator
              selectedDate={selectedDate}
              onDateChange={setSelectedDate}
              onToday={() => setSelectedDate(getIndiaToday())}
            />
          )}

          {/* DATE EDITORIAL BANNER */}

          <section className="relative my-8 overflow-hidden rounded-2xl bg-[#541C2B] px-6 py-7 text-center text-white shadow-md sm:px-8">
            <div className="relative z-10">

              <p className="mb-2 text-[10px] font-medium tracking-[0.25em] text-[#DCC18D]">
                SELECTED DAY
              </p>

              {panchang && (
                <>
                  <p className="text-3xl font-bold leading-tight text-[#FFF9EC] sm:text-4xl">
                    {safeValue(displayedPanchangSummary)}
                  </p>

                  {panchang.nakshatra && (
                    <p className="mt-2 text-sm text-[#E6D5B7]">
                      नक्षत्र: {safeValue(panchang.nakshatra.nameHindi)}
                      {" · "}
                      चरण: {safeValue(panchang.nakshatra.pada)}
                    </p>
                  )}
                </>
              )}

              <div className="my-4 flex items-center justify-center gap-3 text-[#DCC18D]">
                <span className="h-px w-12 bg-[#B28A45]" />
                <Sun size={16} />
                <span className="h-px w-12 bg-[#B28A45]" />
              </div>

              <p className="text-2xl font-bold text-[#FFF9EC] sm:text-3xl">
                {hindiDate}
              </p>

              <p className="mt-1 text-xs text-[#E6D5B7]">
                {englishDate}
              </p>

              {panchang?.location && (
                <p className="mt-3 inline-flex items-center gap-2 text-xs text-[#E6D5B7]">
                  <MapPin size={13} />
                  {panchang.location?.name || ""}
                </p>
              )}

            </div>
          </section>

          {/* ==========================================
              LOADING AND ERROR STATES
          ========================================== */}

          {isLoading && (
            <div
              role="status"
              aria-live="polite"
              className="my-8 flex flex-col items-center border-y border-[#E5D6BD] py-10 text-center"
            >
              <LoaderCircle
                size={27}
                className="animate-spin text-[#A77D3E]"
              />

              <p className="mt-4 text-sm font-semibold text-[#654535]">
                पंचांग और नक्षत्र की गणना हो रही है...
              </p>

              <p className="mt-2 text-xs text-[#A19688]">
                कृपया कुछ क्षण प्रतीक्षा करें
              </p>
            </div>
          )}

          {calculationError && (
            <div
              role="alert"
              className="my-8 border-l-4 border-red-700 bg-red-50 px-5 py-4 text-sm text-red-800"
            >
              <p className="font-bold">पंचांग की गणना में समस्या</p>
              <p className="mt-1">{calculationError}</p>
            </div>
          )}

          {/* ==========================================
              PANCHANG CONTENT
          ========================================== */}

          {panchang && (
            <>
              {/* ======================================
                  PANCHANG ALMANAC
              ====================================== */}

              <MonthSystemSelector
                value={monthSystem}
                onChange={handleMonthSystemChange}
                purnimanta={panchang.purnimanta}
                amanta={panchang.amanta}
              />

              <section className="mb-12">
                <div className="mb-6">
                  <SectionEyebrow>DAILY ALMANAC</SectionEyebrow>

                  <h2 className="text-2xl font-bold text-[#541C2B] sm:text-3xl">
                    आज का पंचांग
                  </h2>

                  <p className="mt-2 text-xs leading-6 text-[#918477]">
                    {panchang.location?.name || "चयनित स्थान"} के स्थानीय सूर्योदय के अनुसार
                    गणना
                  </p>
                </div>

                <div className="grid border-y border-[#DCC9A8] md:grid-cols-2">
                  <div className="border-b border-[#EAE1D3] py-5 md:border-r md:border-[#EAE1D3] md:pr-8">
                    <div className="mb-3 flex items-center gap-3">
                      <CalendarDays
                        size={18}
                        className="text-[#A77D3E]"
                      />
                      <p className="text-xs font-semibold text-[#8A7866]">
                        संवत एवं मास
                      </p>
                    </div>

                    <p className="text-3xl font-bold text-[#541C2B] sm:text-4xl">
                      {safeValue(panchang.vikramSamvat)}
                    </p>

                    <p className="mt-1 text-xs text-[#A17A42]">
                      विक्रम संवत
                    </p>

                    <div className="mt-5">
                      <DetailRow
                        label={`हिंदू मास · ${monthSystem === "purnimanta" ? "पूर्णिमांत" : "अमान्त"}`}
                        value={`${
                          displayedMonth.isAdhikMaas ? "अधिक " : ""
                        }${safeValue(displayedMonth.month)}`}
                        accent
                      />

                      <DetailRow
                        label="पक्ष"
                        value={panchang.paksha}
                      />
                    </div>
                  </div>

                  <div className="py-5 md:pl-8">
                    <div className="mb-3 flex items-center gap-3">
                      <Moon size={18} className="text-[#A77D3E]" />
                      <p className="text-xs font-semibold text-[#8A7866]">
                        चंद्र तिथि
                      </p>
                    </div>

                    <p className="text-3xl font-bold text-[#541C2B] sm:text-4xl">
                      {safeValue(panchang.tithi?.name)}
                    </p>

                    <p className="mt-1 text-xs text-[#A17A42]">
                      तिथि
                    </p>

                    <div className="mt-5">
                      <DetailRow
                        label="तिथि क्रमांक"
                        value={
                          tithiSequenceNumber !== null
                            ? `${tithiSequenceNumber} / 30`
                            : "उपलब्ध नहीं"
                        }
                      />

                      <DetailRow
                        label="पंचांग पक्ष"
                        value={panchang.paksha}
                        accent
                      />
                    </div>
                  </div>
                </div>
              </section>

              {/* ======================================
                  FIVE PANCHANG ANGAS
              ====================================== */}

              <section className="mb-12">
                <div className="mb-6">
                  <SectionEyebrow>
                    FIVE ELEMENTS OF PANCHANG
                  </SectionEyebrow>

                  <h2 className="text-2xl font-bold text-[#541C2B] sm:text-3xl">
                    पंचांग के पाँच अंग
                  </h2>

                  <p className="mt-2 text-xs leading-6 text-[#918477]">
                    चयनित दिन के पाँच प्रमुख ज्योतिषीय अंग
                    और उनके परिवर्तन का समय
                  </p>
                </div>

                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">

                  {/* TITHI */}
                  <PanchangAngCard
                    number="01"
                    title="TITHI · तिथि"
                    name={
                      panchang.tithiDisplayName ||
                      panchang.tithi?.name ||
                      "उपलब्ध नहीं"
                    }
                    subtitle={
                      panchang.paksha
                        ? `${panchang.paksha} `
                        : "चंद्र तिथि"
                    }
                    transition={panchang.tithiNextTransition}
                    timezone={timezone}
                    Icon={Moon}
                  />

                  {/* VARA */}
                  <PanchangAngCard
                    number="02"
                    title="VARA · वार"
                    name={panchang.vara?.name}
                    subtitle={panchang.vara?.nameEnglish}
                    timezone={timezone}
                    Icon={Sun}
                  />

                  {/* NAKSHATRA */}
                  <PanchangAngCard
                    number="03"
                    title="NAKSHATRA · नक्षत्र"
                    name={panchang.nakshatra?.nameHindi}
                    subtitle={
                      panchang.nakshatra?.nameEnglish
                        ? `${panchang.nakshatra.nameEnglish} · चरण ${
                            safeValue(panchang.nakshatra.pada, "—")
                          }`
                        : `चरण ${safeValue(
                            panchang.nakshatra?.pada,
                            "—"
                          )}`
                    }
                    transition={
                      panchang.nakshatra?.nextNakshatraTransition
                    }
                    timezone={timezone}
                    Icon={Star}
                  />

                  {/* YOGA */}
                  <PanchangAngCard
                    number="04"
                    title="YOGA · योग"
                    name={panchang.yoga?.name}
                    subtitle={
                      panchang.yoga?.number
                        ? `योग क्रमांक ${panchang.yoga.number}`
                        : "सूर्य और चंद्रमा की स्थिति"
                    }
                    transition={panchang.yoga?.nextTransition}
                    timezone={timezone}
                    Icon={Sparkles}
                  />

                  {/* KARANA */}
                  <PanchangAngCard
                    number="05"
                    title="KARANA · करण"
                    name={panchang.karana?.name}
                    subtitle={
                      panchang.karana?.number
                        ? `करण क्रमांक ${panchang.karana.number}`
                        : "तिथि का आधा भाग"
                    }
                    transition={panchang.karana?.nextTransition}
                    timezone={timezone}
                    Icon={CalendarDays}
                  />

                </div>
              </section>

              {/* ======================================
                  SUNRISE & SUNSET FEATURE
              ====================================== */}

              <section className="mb-12">
                <div className="mb-6">
                  <SectionEyebrow>SOLAR OBSERVATION</SectionEyebrow>

                  <h2 className="text-2xl font-bold text-[#541C2B] sm:text-3xl">
                    सूर्योदय एवं सूर्यास्त
                  </h2>

                  <p className="mt-2 text-xs leading-6 text-[#918477]">
                    चयनित स्थान के अनुसार सूर्य के उदय और अस्त होने का स्थानीय समय
                  </p>
                </div>

                <div className="grid overflow-hidden border border-[#DCC9A8] md:grid-cols-2">
                  {/* SUNRISE */}
                  <div className="relative min-h-[230px] overflow-hidden bg-[#8C4B32] px-7 py-8 text-[#FFF8E9] sm:px-10">
                    <div className="pointer-events-none absolute -right-10 -top-12 h-56 w-56 rounded-full border border-[#F1D9A9]/25" />
                    <div className="pointer-events-none absolute -right-3 -top-5 h-40 w-40 rounded-full border border-[#F1D9A9]/25" />

                    <div className="relative">
                      <div className="mb-6 flex items-center gap-3 text-[#E8D4AA]">
                        <Sunrise size={27} strokeWidth={1.4} />
                        <span className="text-[10px] font-bold tracking-[0.25em]">
                          SUNRISE
                        </span>
                      </div>

                      <p className="text-sm text-[#EBDCC5]">
                        स्थानीय सूर्योदय
                      </p>

                      <p className="mt-3 text-xl font-bold tracking-wide sm:text-2xl">
                        {safeValue(sunriseDisplay, "समय उपलब्ध नहीं")}
                      </p>

                      <p className="mt-4 text-xs text-[#EBDCC5]">
                        सूर्य उदय का समय · IST
                      </p>
                    </div>
                  </div>

                  {/* SUNSET */}
                  <div className="relative min-h-[230px] overflow-hidden bg-[#541C2B] px-7 py-8 text-[#FFF8E9] sm:px-10">
                    <div className="pointer-events-none absolute -right-10 -top-12 h-56 w-56 rounded-full border border-[#F1D9A9]/25" />
                    <div className="pointer-events-none absolute -right-3 -top-5 h-40 w-40 rounded-full border border-[#F1D9A9]/25" />

                    <div className="relative">
                      <div className="mb-6 flex items-center gap-3 text-[#E8D4AA]">
                        <Sun size={27} strokeWidth={1.4} />
                        <span className="text-[10px] font-bold tracking-[0.25em]">
                          SUNSET
                        </span>
                      </div>

                      <p className="text-sm text-[#EBDCC5]">
                        स्थानीय सूर्यास्त
                      </p>

                      <p className="mt-3 text-xl font-bold tracking-wide sm:text-2xl">
                        {safeValue(sunsetDisplay, "समय उपलब्ध नहीं")}
                      </p>

                      <p className="mt-4 text-xs text-[#EBDCC5]">
                        सूर्य अस्त का समय · IST
                      </p>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 border-x border-b border-[#DCC9A8] bg-[#F8F1E5] px-5 py-4 text-xs text-[#8C7965]">
                  <MapPin size={15} className="shrink-0 text-[#A77D3E]" />
                  <span>{panchang.location?.name || ""}</span>
                </div>
              </section>

              {/* ======================================
                  MOONRISE & MOONSET FEATURE
              ====================================== */}

              <section className="mb-12">
                <div className="mb-6">
                  <SectionEyebrow>LUNAR OBSERVATION</SectionEyebrow>

                  <h2 className="text-2xl font-bold text-[#541C2B] sm:text-3xl">
                    चंद्रोदय एवं चंद्रास्त
                  </h2>

                  <p className="mt-2 text-xs leading-6 text-[#918477]">
                    चयनित स्थान के अनुसार चंद्रमा के उदय और अस्त होने का स्थानीय समय
                  </p>
                </div>

                <div className="grid overflow-hidden border border-[#DCC9A8] md:grid-cols-2">
                  {/* MOONRISE */}
                  <div className="relative min-h-[230px] overflow-hidden bg-[#35465F] px-7 py-8 text-[#FFF8E9] sm:px-10">
                    <div className="pointer-events-none absolute -right-10 -top-12 h-56 w-56 rounded-full border border-[#E8D7B5]/25" />
                    <div className="pointer-events-none absolute -right-3 -top-5 h-40 w-40 rounded-full border border-[#E8D7B5]/25" />

                    <div className="relative">
                      <div className="mb-6 flex items-center gap-3 text-[#E8D7B5]">
                        <MoonStar size={27} strokeWidth={1.4} />
                        <span className="text-[10px] font-bold tracking-[0.25em]">
                          MOONRISE
                        </span>
                      </div>

                      <p className="text-sm text-[#E4DFD3]">
                        स्थानीय चंद्रोदय
                      </p>

                      <p className="mt-3 text-xl font-bold tracking-wide sm:text-2xl">
                        {safeValue(moonriseDisplay, "समय उपलब्ध नहीं")}
                      </p>

                      <p className="mt-4 text-xs text-[#E4DFD3]">
                        चंद्रमा उदय का समय · IST
                      </p>
                    </div>
                  </div>

                  {/* MOONSET */}
                  <div className="relative min-h-[230px] overflow-hidden bg-[#51405F] px-7 py-8 text-[#FFF8E9] sm:px-10">
                    <div className="pointer-events-none absolute -right-10 -top-12 h-56 w-56 rounded-full border border-[#E8D7B5]/25" />
                    <div className="pointer-events-none absolute -right-3 -top-5 h-40 w-40 rounded-full border border-[#E8D7B5]/25" />

                    <div className="relative">
                      <div className="mb-6 flex items-center gap-3 text-[#E8D7B5]">
                        <Moon size={27} strokeWidth={1.4} />
                        <span className="text-[10px] font-bold tracking-[0.25em]">
                          MOONSET
                        </span>
                      </div>

                      <p className="text-sm text-[#E4DFD3]">
                        स्थानीय चंद्रास्त
                      </p>

                      <p className="mt-3 text-xl font-bold tracking-wide sm:text-2xl">
                        {safeValue(moonsetDisplay, "समय उपलब्ध नहीं")}
                      </p>

                      <p className="mt-4 text-xs text-[#E4DFD3]">
                        चंद्रमा अस्त का समय · IST
                      </p>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 border-x border-b border-[#DCC9A8] bg-[#F8F1E5] px-5 py-4 text-xs text-[#8C7965]">
                  <MapPin size={15} className="shrink-0 text-[#A77D3E]" />
                  <span>{panchang.location?.name || ""}</span>
                </div>
              </section>

              {/* ======================================
                  NAKSHATRA OBSERVATORY
              ====================================== */}

              {panchang.nakshatra && (
                <section className="mb-12">
                  <div className="mb-6">
                    <SectionEyebrow>CELESTIAL POSITION</SectionEyebrow>

                    <h2 className="text-2xl font-bold text-[#541C2B] sm:text-3xl">
                      नक्षत्र एवं चरण
                    </h2>

                    <p className="mt-2 text-xs leading-6 text-[#918477]">
                      सूर्योदय के समय चंद्रमा की निरयन स्थिति के अनुसार
                    </p>
                  </div>

                  <div className="relative overflow-hidden bg-[#35111D] px-6 py-8 text-[#FFF8EB] sm:px-10 sm:py-10">
                    <div className="pointer-events-none absolute -right-16 -top-20 h-72 w-72 rounded-full border border-[#C5A66D]/20" />
                    <div className="pointer-events-none absolute -right-7 -top-10 h-52 w-52 rounded-full border border-[#C5A66D]/20" />

                    <div className="relative grid gap-8 md:grid-cols-[1.1fr_0.9fr] md:items-center">
                      <div>
                        <div className="mb-5 flex items-center gap-3 text-[#DCC18D]">
                          <Star size={20} strokeWidth={1.4} />
                          <span className="text-[10px] font-bold tracking-[0.25em]">
                            LUNAR MANSION
                          </span>
                        </div>

                        <p className="text-xs text-[#DCC18D]">
                          वर्तमान नक्षत्र
                        </p>

                        <h3 className="mt-2 text-4xl font-bold leading-tight sm:text-5xl">
                          {safeValue(panchang.nakshatra.nameHindi)}
                        </h3>

                        {panchang.nakshatra.nameEnglish && (
                          <p className="mt-2 text-sm text-[#D9C6AA]">
                            {panchang.nakshatra.nameEnglish}
                          </p>
                        )}

                        <div className="mt-7 flex items-center gap-4">
                          <div className="flex h-14 w-14 items-center justify-center border border-[#B28A45] text-2xl font-bold text-[#E6C98E]">
                            {safeValue(panchang.nakshatra.pada, "—")}
                          </div>

                          <div>
                            <p className="text-sm font-bold text-[#FFF6E7]">
                              नक्षत्र चरण
                            </p>
                            <p className="mt-1 text-xs text-[#D9C6AA]">
                              {safeValue(panchang.nakshatra.pada, "—")} / 4 पाद
                            </p>
                          </div>
                        </div>
                      </div>

                      <div className="border-t border-[#8E6A55]/50 pt-6 md:border-l md:border-t-0 md:pl-8 md:pt-0">
                        <p className="text-[10px] font-bold tracking-[0.2em] text-[#DCC18D]">
                          SIDEREAL POSITION
                        </p>

                        <p className="mt-3 text-3xl font-bold text-[#FFF5E3]">
                          {safeDegrees(
                            panchang.nakshatra.siderealLongitude
                          )}
                        </p>

                        <p className="mt-1 text-xs text-[#D9C6AA]">
                          चंद्रमा की निरयन स्थिति
                        </p>

                        <div className="mt-6 border-t border-[#8E6A55]/50 pt-5">
                          <p className="text-xs text-[#DCC18D]">
                            लाहिड़ी अयनांश
                          </p>

                          <p className="mt-2 text-xl font-bold text-[#FFF5E3]">
                            {safeDegrees(panchang.nakshatra.ayanamsa)}
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* TRANSITION TIMELINE */}

                  <div className="mt-7 grid gap-8 md:grid-cols-2 md:gap-12">
                    <div>
                      <div className="mb-5 flex items-center gap-3">
                        <Clock3 size={19} className="text-[#A77D3E]" />
                        <h3 className="text-base font-bold text-[#541C2B]">
                          आगामी खगोलीय परिवर्तन
                        </h3>
                      </div>

                      <TransitionItem
                        number="01"
                        title="NEXT PADA TRANSITION"
                        transition={
                          panchang.nakshatra.nextPadaTransition
                        }
                        description="चंद्रमा के अगले नक्षत्र चरण में प्रवेश का समय (IST)।"
                        timezone={timezone}
                      />

                      <TransitionItem
                        number="02"
                        title="NEXT NAKSHATRA TRANSITION"
                        transition={
                          panchang.nakshatra.nextNakshatraTransition
                        }
                        description="चंद्रमा के अगले नक्षत्र में प्रवेश का समय (IST)।"
                        timezone={timezone}
                      />
                    </div>

                    <div className="border-t border-[#E5D6BD] pt-6 md:border-l md:border-t-0 md:pl-8 md:pt-0">
                      <div className="mb-5 flex items-center gap-3">
                        <Compass size={19} className="text-[#A77D3E]" />
                        <h3 className="text-base font-bold text-[#541C2B]">
                          गणना पद्धति
                        </h3>
                      </div>

                      <DetailRow
                        label="अयनांश पद्धति"
                        value="लाहिड़ी"
                      />

                      <DetailRow
                        label="निर्देशांक प्रणाली"
                        value="निरयन"
                      />

                      <DetailRow
                        label="समय क्षेत्र"
                        value="Asia/Kolkata"
                      />

                      <p className="mt-4 text-xs leading-7 text-[#918477]">
                        नक्षत्र और चरण का निर्धारण चंद्रमा की
                        खगोलीय स्थिति के आधार पर किया जाता है।
                        परिवर्तन समय भारतीय मानक समय में दर्शाया गया है।
                      </p>
                    </div>
                  </div>
                </section>
              )}

              {/* ======================================
                  CALCULATION NOTICE
              ====================================== */}

              <section className="border border-[#E5D6BD] bg-[#FBF8F1] px-5 py-6 sm:px-7">
                <div className="flex items-start gap-4">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center border border-[#DCC9A8] text-[#9A7440]">
                    <Info size={19} />
                  </div>

                  <div>
                    <SectionEyebrow>CALCULATION NOTE</SectionEyebrow>

                    <h3 className="text-base font-bold text-[#541C2B]">
                      गणना संबंधी महत्वपूर्ण सूचना
                    </h3>

                    <p className="mt-3 text-xs leading-7 text-[#81766B]">
                      यह पंचांग उपलब्ध खगोलीय गणनाओं और चुने गए
                      स्थान के आधार पर तैयार किया गया है। नक्षत्र और
                      चरण की गणना लाहिड़ी अयनांश के आधार पर सूर्योदय
                      के समय की गई है। नक्षत्र और चरण परिवर्तन का समय
                      भारतीय मानक समय (IST) में दिया गया है।
                      अयनांश और चंद्र मास की गणना को प्रमाणित
                      पंचांग से मिलान करना आवश्यक है। धार्मिक
                      अनुष्ठानों के लिए इसे अंतिम प्रमाण न मानें।
                    </p>
                  </div>
                </div>
              </section>
            </>
          )}

          {/* ==========================================
              FOOTER ORNAMENT
          ========================================== */}

          <div className="mt-12">
            <GoldDivider />
            <p className="mt-4 text-center text-[10px] font-semibold tracking-[0.2em] text-[#A18B6C]">
              ASTHAPRAVAH · सनातन परंपरा
            </p>
          </div>
        </div>
      </main>
    </>
  );
}
