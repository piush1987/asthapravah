
import { useCallback, useEffect, useMemo, useState } from "react";
import Head from "next/head";
import Link from "next/link";
import {
  AlertCircle,
  CalendarDays,
  ChevronDown,
  ChevronRight,
  Clock3,
  MapPin,
  Moon,
  RefreshCw,
  Sparkles,
  Sun,
  Sunrise,
  Sunset,
} from "lucide-react";

import {
  DEFAULT_PANCHANG_LOCATION,
  getSavedPanchangLocation,
  normalizeClientLocation,
  PANCHANG_LOCATION_EVENT,
} from "../../lib/panchangLocation";

// ======================================================
// HELPERS
// ======================================================

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const HINDI_MONTHS = [
  "जनवरी",
  "फरवरी",
  "मार्च",
  "अप्रैल",
  "मई",
  "जून",
  "जुलाई",
  "अगस्त",
  "सितंबर",
  "अक्टूबर",
  "नवंबर",
  "दिसंबर",
];

function getIndiaToday() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());

  const values = Object.fromEntries(
    parts.map((part) => [part.type, part.value])
  );

  return `${values.year}-${values.month}-${values.day}`;
}

function formatDateKey(year, month, day) {
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function parseDateKey(value) {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day, 12, 0, 0);
}

function getMonthKey(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

function formatHindiDate(dateKey) {
  return new Intl.DateTimeFormat("hi-IN", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  }).format(parseDateKey(dateKey));
}

function getMonthDays(year, month) {
  return new Date(year, month, 0).getDate();
}

function safeText(value, fallback = "उपलब्ध नहीं") {
  if (value === null || value === undefined || value === "") {
    return fallback;
  }

  if (typeof value === "string" || typeof value === "number") {
    return String(value);
  }

  if (typeof value === "object") {
    const preferredFields = [
      "nameHindi",
      "name",
      "displayName",
      "displayNameHindi",
      "label",
      "nameEnglish",
    ];

    for (const field of preferredFields) {
      const text = value[field];

      if (
        text !== null &&
        text !== undefined &&
        (typeof text === "string" || typeof text === "number") &&
        String(text).trim() !== ""
      ) {
        return String(text);
      }
    }
  }

  return fallback;
}

function getSelectedMonthInfo(day, monthSystem) {
  if (!day) return null;

  return monthSystem === "amanta"
    ? day.amanta
    : day.purnimanta;
}

function getShortTithi(day) {
  if (!day) return "";

  return day.tithiDisplayName || safeText(day.tithi, "");
}

// ======================================================
// VRAT / PARV / FESTIVAL HELPERS
// ======================================================

const DEFAULT_FESTIVAL_IMAGE =
  "/images/festivals/festival-default.webp";


function getObservanceCategory(event) {
  return String(
    event?.categoryId ?? event?.category ?? ""
  )
    .trim()
    .toLowerCase()
    .replace(/[\s_-]+/g, "-");
}

function getEventTier(event) {
  const declaredTier = String(
    event?.highlight_tier || event?.highlightTier || ""
  )
    .toUpperCase()
    .trim();

  const category = getObservanceCategory(event);

  const festivalCategories = [
    "parva",
    "festival",
    "sankranti",
    "jayanti",
    "regional",
    "seasonal",
    "national",
    "religious-mela",
  ];

  if (
    declaredTier === "MAJOR_FESTIVAL" ||
    festivalCategories.includes(category)
  ) {
    return 0;
  }

  if (declaredTier === "VRAT" || category === "vrat") {
    return 1;
  }

  if (
    declaredTier === "LUNAR_DAY" ||
    ["lunar", "tithi"].includes(category)
  ) {
    return 2;
  }

  return 3;
}


function getEventPriority(event) {
  if (
    event?.priority === null ||
    event?.priority === undefined ||
    event?.priority === ""
  ) {
    return Number.MAX_SAFE_INTEGER;
  }

  const priority = Number(event.priority);

  return Number.isFinite(priority)
    ? priority
    : Number.MAX_SAFE_INTEGER;
}

function getPrimaryObservance(events) {
  if (!Array.isArray(events) || events.length === 0) {
    return null;
  }

  return [...events].sort((a, b) => {
    const tierDifference = getEventTier(a) - getEventTier(b);

    if (tierDifference !== 0) {
      return tierDifference;
    }

    const priorityDifference =
      getEventPriority(a) - getEventPriority(b);

    if (priorityDifference !== 0) {
      return priorityDifference;
    }

    return String(a?.eventId || a?.id || "").localeCompare(
      String(b?.eventId || b?.id || "")
    );
  })[0];
}

function getObservanceImage(event) {
  const fallbackImage =
    event?.imageFallback ||
    event?.fallbackImage ||
    event?.media?.fallbackImage ||
    DEFAULT_FESTIVAL_IMAGE;

  const primaryImage =
    event?.image ||
    event?.image_url ||
    event?.media?.image ||
    fallbackImage;

  return {
    primaryImage,
    fallbackImage,
  };
}

function getObservanceTitle(event) {
  return (
    event?.title ||
    event?.name ||
    event?.eventId ||
    event?.id ||
    "पर्व / व्रत"
  );
}

function getObservanceCategoryLabel(event) {
  const category = String(
    event?.categoryId || event?.category || ""
  ).toLowerCase();

  const labels = {
    vrat: "व्रत",
    parva: "पर्व",
    festival: "त्योहार",
    sankranti: "संक्रांति",
    jayanti: "जयंती",
    regional: "क्षेत्रीय पर्व",
    national: "राष्ट्रीय पर्व",
    seasonal: "मौसमी पर्व",
    "religious-mela": "धार्मिक मेला",
    lunar: "तिथि विशेष",
    tithi: "तिथि विशेष",
  };

  return labels[category] || "धार्मिक आयोजन";
}

// ======================================================
// SMALL UI COMPONENTS
// ======================================================

function HeritageDivider() {
  return (
    <div className="flex items-center justify-center gap-3 text-[#B28A45]">
      <span className="h-px w-12 bg-gradient-to-r from-transparent to-[#B28A45]" />
      <span className="text-sm">✦</span>
      <span className="h-px w-12 bg-gradient-to-l from-transparent to-[#B28A45]" />
    </div>
  );
}

function DetailItem({ icon: Icon, label, value, description }) {
  return (
    <div className="flex min-w-0 items-start gap-3 rounded-xl border border-[#EEE5D5] bg-white p-4">
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#F5EDDD] text-[#8B2F25]">
        <Icon size={19} strokeWidth={1.7} />
      </div>

      <div className="min-w-0">
        <p className="text-xs font-semibold tracking-wide text-[#8E6A30]">
          {label}
        </p>

        <p className="mt-1 break-words text-sm font-bold text-[#39211D]">
          {safeText(value)}
        </p>

        {description ? (
          <p className="mt-1 text-xs text-[#8A7B70]">
            {description}
          </p>
        ) : null}
      </div>
    </div>
  );
}

function PanchangDetail({ label, value }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-[#EEE5D5] py-3 last:border-0">
      <span className="shrink-0 text-sm text-[#81736A]">
        {label}
      </span>

      <span className="text-right text-sm font-semibold text-[#54251F]">
        {safeText(value)}
      </span>
    </div>
  );
}

function ObservanceImage({ event, className = "" }) {
  const { primaryImage, fallbackImage } =
    getObservanceImage(event);

  const [imageSrc, setImageSrc] = useState(primaryImage);
  const [imageFailed, setImageFailed] = useState(false);

  useEffect(() => {
    setImageSrc(primaryImage);
    setImageFailed(false);
  }, [primaryImage, fallbackImage]);

  function handleImageError() {
    if (imageSrc !== fallbackImage) {
      setImageSrc(fallbackImage);
      return;
    }

    if (imageSrc !== DEFAULT_FESTIVAL_IMAGE) {
      setImageSrc(DEFAULT_FESTIVAL_IMAGE);
      return;
    }

    setImageFailed(true);
  }

  if (imageFailed) {
    return (
      <div
        className={`flex items-center justify-center bg-[#F5EDDD] text-[#8B2F25] ${className}`}
        aria-label="चित्र उपलब्ध नहीं"
      >
        <span className="text-xl" aria-hidden="true">
          {event?.symbol || "ॐ"}
        </span>
      </div>
    );
  }

  return (
    <img
      src={imageSrc}
      alt={event?.imageAlt || getObservanceTitle(event)}
      loading="lazy"
      onError={handleImageError}
      className={className}
    />
  );
}


// ======================================================
// CALENDAR DAY CELL
// ======================================================

function CalendarDay({
  day,
  dateNumber,
  isSelected,
  isToday,
  onClick,
  monthSystem,
}) {
  const monthInfo = getSelectedMonthInfo(day, monthSystem);
  const tithi = getShortTithi(day);

  const primaryObservance = getPrimaryObservance(day?.events);

  const primaryTier = primaryObservance
    ? getEventTier(primaryObservance)
    : null;


  const observanceStyles = {
    vrat: {
      border: "border-[#65A30D]",
      background: "bg-[#F0FDF4]",
      text: "text-[#3F6212]",
      indicator: "bg-[#65A30D]",
      label: "व्रत",
    },
    parva: {
      border: "border-[#D97706]",
      background: "bg-[#FFF1D6]",
      text: "text-[#92400E]",
      indicator: "bg-[#D97706]",
      label: "पर्व",
    },
    jayanti: {
      border: "border-[#9333EA]",
      background: "bg-[#FAF5FF]",
      text: "text-[#6B21A8]",
      indicator: "bg-[#9333EA]",
      label: "जयंती",
    },
    sankranti: {
      border: "border-[#EA580C]",
      background: "bg-[#FFF7ED]",
      text: "text-[#9A3412]",
      indicator: "bg-[#EA580C]",
      label: "संक्रांति",
    },
    regional: {
      border: "border-[#0891B2]",
      background: "bg-[#ECFEFF]",
      text: "text-[#155E75]",
      indicator: "bg-[#0891B2]",
      label: "क्षेत्रीय उत्सव",
    },
    seasonal: {
      border: "border-[#0D9488]",
      background: "bg-[#F0FDFA]",
      text: "text-[#115E59]",
      indicator: "bg-[#0D9488]",
      label: "ऋतु एवं कृषि पर्व",
    },
    national: {
      border: "border-[#2563EB]",
      background: "bg-[#EFF6FF]",
      text: "text-[#1E40AF]",
      indicator: "bg-[#2563EB]",
      label: "राष्ट्रीय दिवस",
    },
    "religious-mela": {
      border: "border-[#DB2777]",
      background: "bg-[#FDF2F8]",
      text: "text-[#9D174D]",
      indicator: "bg-[#DB2777]",
      label: "धार्मिक मेला",
    },
    festival: {
      border: "border-[#D97706]",
      background: "bg-[#FFF1D6]",
      text: "text-[#92400E]",
      indicator: "bg-[#D97706]",
      label: "त्योहार",
    },
    lunar: {
      border: "border-[#60A5FA]",
      background: "bg-[#EFF6FF]",
      text: "text-[#1D4ED8]",
      indicator: "bg-[#3B82F6]",
      label: "तिथि विशेष",
    },
    tithi: {
      border: "border-[#60A5FA]",
      background: "bg-[#EFF6FF]",
      text: "text-[#1D4ED8]",
      indicator: "bg-[#3B82F6]",
      label: "तिथि विशेष",
    },
  };

  const primaryCategory = primaryObservance
    ? getObservanceCategory(primaryObservance)
    : null;

  const observanceStyle = primaryCategory
    ? observanceStyles[primaryCategory] || null
    : null;

  const observanceCategories = [
    ...new Set(
      (Array.isArray(day?.events) ? day.events : [])
        .map(getObservanceCategory)
        .filter((category) => observanceStyles[category])
    ),
  ];

  const observanceIndicators = observanceCategories.map(
    (category) => observanceStyles[category]
  );


  const cellClassName = isSelected
    ? "border-[#8B2F25] bg-[#8B2F25] text-white shadow-[0_5px_16px_rgba(100,30,34,0.20)]"
    : observanceStyle
      ? `${observanceStyle.border} ${observanceStyle.background} ${observanceStyle.text}`
      : isToday
        ? "border-[#B28A45] bg-[#F5EDDD] text-[#54251F]"
        : "border-transparent bg-white text-[#39211D] hover:border-[#D9BC91] hover:bg-[#FAF5EB]";

  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={isSelected}
      aria-label={[
        dateNumber,
        tithi || "पंचांग विवरण उपलब्ध नहीं",
        primaryObservance
          ? getObservanceTitle(primaryObservance)
          : "",
        observanceStyle?.label || "",
      ]
        .filter(Boolean)
        .join(", ")}
      className={`group relative flex min-h-[86px] flex-col items-center rounded-xl border-2 p-2 text-center transition-all duration-200 sm:min-h-[112px] sm:p-3 ${cellClassName}`}
    >
      {/* TODAY INDICATOR */}

      {isToday && (
        <span
          className={`absolute right-2 top-2 h-1.5 w-1.5 rounded-full ${
            isSelected ? "bg-[#F5D89B]" : "bg-[#B28A45]"
          }`}
        />
      )}


      {/* EVENT CATEGORY INDICATORS */}

      {observanceIndicators.length > 0 && (
        <div
          className="absolute left-2 top-2 flex max-w-[65%] flex-wrap items-center gap-1"
          aria-label="दिन के आयोजन की श्रेणियाँ"
        >
          {observanceIndicators.map((style, index) => (
            <span
              key={`${observanceCategories[index]}-${index}`}
              className={`h-2 w-2 rounded-full ${
                isSelected ? "bg-[#FFE5B5]" : style.indicator
              }`}
              title={style.label}
            />
          ))}
        </div>
      )}


      {/* DATE */}

      <span className="text-base font-bold sm:text-lg">
        {dateNumber}
      </span>

      {/* PRIMARY OBSERVANCE */}

      {primaryObservance && (
        <div className="mt-1 flex w-full min-w-0 flex-col items-center gap-1">
          <ObservanceImage
            event={primaryObservance}
            className="h-8 w-8 rounded-lg border border-[#D8BD8D] object-cover sm:h-10 sm:w-10"
          />

          <span
            className={`w-full line-clamp-2 break-words text-[9px] font-bold leading-3 sm:text-[10px] ${
              isSelected
                ? "text-[#FFE5B5]"
                : observanceStyle?.text || "text-[#8B2F25]"
            }`}
            title={getObservanceTitle(primaryObservance)}
          >
            {getObservanceTitle(primaryObservance)}
          </span>

          {observanceStyle && (
            <span
              className={`rounded-full px-1.5 py-0.5 text-[8px] font-bold leading-3 ${
                isSelected
                  ? "bg-white/15 text-[#FFE5B5]"
                  : `${observanceStyle.background} ${observanceStyle.text}`
              }`}
            >
              {observanceStyle.label}
            </span>
          )}
        </div>
      )}

      {/* TITHI */}

      <span
        className={`mt-1 line-clamp-2 text-[10px] leading-4 sm:text-xs ${
          isSelected ? "text-white/90" : "text-[#8B2F25]"
        }`}
      >
        {tithi || "—"}
      </span>

      {/* ADHIK MAAS */}

      {monthInfo?.isAdhikMaas && (
        <span
          className={`mt-1 rounded-full px-2 py-0.5 text-[9px] ${
            isSelected
              ? "bg-white/15 text-white"
              : "bg-[#F5EDDD] text-[#8E6A30]"
          }`}
        >
          अधिक मास
        </span>
      )}
    </button>
  );
}

// ======================================================
// MAIN PAGE
// ======================================================

export default function HinduCalendarPage() {
  const today = useMemo(() => getIndiaToday(), []);

  const [visibleMonth, setVisibleMonth] = useState(() =>
    parseDateKey(getIndiaToday())
  );

  const [selectedDate, setSelectedDate] = useState(today);
  const [monthSystem, setMonthSystem] = useState("purnimanta");

  // Year/month selector
  const [yearPickerOpen, setYearPickerOpen] = useState(false);
  const [pickerYear, setPickerYear] = useState(() =>
    String(parseDateKey(getIndiaToday()).getFullYear())
  );

  const [location, setLocation] = useState(() => ({
    ...DEFAULT_PANCHANG_LOCATION,
  }));

  const [calendarData, setCalendarData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // ----------------------------------------------------
  // RESTORE SAVED LOCATION
  // ----------------------------------------------------

  useEffect(() => {
    const savedLocation = getSavedPanchangLocation();

    setLocation(normalizeClientLocation(savedLocation));

    const handleLocationChange = (event) => {
      const nextLocation =
        event.detail || getSavedPanchangLocation();

      setLocation(normalizeClientLocation(nextLocation));
    };

    window.addEventListener(
      PANCHANG_LOCATION_EVENT,
      handleLocationChange
    );

    return () => {
      window.removeEventListener(
        PANCHANG_LOCATION_EVENT,
        handleLocationChange
      );
    };
  }, []);

  // ----------------------------------------------------
  // FETCH MONTHLY CALENDAR DATA
  // ----------------------------------------------------

  const fetchCalendar = useCallback(
    async (signal) => {
      setLoading(true);
      setError("");

      try {
        const month = getMonthKey(visibleMonth);

        const params = new URLSearchParams({
          month,
          location: JSON.stringify(location),
          monthSystem,
        });

        const response = await fetch(
          `/api/hindu-calendar?${params.toString()}`,
          { signal }
        );

        const result = await response.json();

        if (!response.ok || !result.success) {
          throw new Error(
            result.error || "कैलेंडर डेटा प्राप्त नहीं हो सका।"
          );
        }

        setCalendarData(result);
      } catch (err) {
        if (err.name === "AbortError") return;

        setCalendarData(null);
        setError(
          err.message || "कैलेंडर डेटा प्राप्त करने में समस्या हुई।"
        );
      } finally {
        if (!signal.aborted) {
          setLoading(false);
        }
      }
    },
    [visibleMonth, location, monthSystem]
  );

  useEffect(() => {
    const controller = new AbortController();

    fetchCalendar(controller.signal);

    return () => controller.abort();
  }, [fetchCalendar]);

  // ----------------------------------------------------
  // CALENDAR GRID
  // ----------------------------------------------------

  const year = visibleMonth.getFullYear();
  const monthNumber = visibleMonth.getMonth() + 1;

  const daysInMonth = getMonthDays(year, monthNumber);

  const firstWeekday = new Date(
    year,
    monthNumber - 1,
    1
  ).getDay();

  const calendarDays = useMemo(() => {
    if (!calendarData?.days) return [];

    return calendarData.days;
  }, [calendarData]);

  const daysByDate = useMemo(() => {
    const map = {};

    calendarDays.forEach((day) => {
      map[day.date] = day;
    });

    return map;
  }, [calendarDays]);

  const selectedDay = daysByDate[selectedDate] || null;

    const selectedObservances = Array.isArray(selectedDay?.events)
    ? selectedDay.events
    : [];

  const selectedMonthInfo = getSelectedMonthInfo(
    selectedDay,
    monthSystem
  );

  const selectedEnglishDate = selectedDay?.englishDate;

  // ----------------------------------------------------
  // YEAR / MONTH SELECTION
  // ----------------------------------------------------

  const openYearPicker = () => {
    setPickerYear(String(year));
    setYearPickerOpen((previous) => !previous);
  };

  const selectCalendarMonth = (monthIndex) => {
    const selectedYear = Number(pickerYear);

    if (
      !Number.isInteger(selectedYear) ||
      selectedYear < 1 ||
      selectedYear > 9999
    ) {
      return;
    }

    const nextMonth = new Date(
      selectedYear,
      monthIndex,
      1,
      12,
      0,
      0
    );

    setVisibleMonth(nextMonth);

    setSelectedDate(
      formatDateKey(
        selectedYear,
        monthIndex + 1,
        1
      )
    );

    setYearPickerOpen(false);
  };

  const goToToday = () => {
    const todayDate = parseDateKey(today);

    setVisibleMonth(todayDate);
    setSelectedDate(today);
    setPickerYear(String(todayDate.getFullYear()));
    setYearPickerOpen(false);
  };

  const selectDate = (dateKey) => {
    setSelectedDate(dateKey);
  };

  const currentMonthSystemLabel =
    monthSystem === "purnimanta"
      ? "पूर्णिमांत मास"
      : "अमान्त मास";

  // ----------------------------------------------------
  // PAGE
  // ----------------------------------------------------

  return (
    <>
      <Head>
        <title>हिंदू कैलेंडर | सनातन पंचांग | AsthaPravah</title>

        <meta
          name="description"
          content="AsthaPravah हिंदू कैलेंडर में अंग्रेज़ी महीने की तारीखों के साथ तिथि, पक्ष, हिंदू मास और विस्तृत दैनिक पंचांग जानकारी देखें।"
        />

        <meta
          name="keywords"
          content="हिंदू कैलेंडर, Hindu Calendar, सनातन पंचांग, पूर्णिमांत, अमान्त, तिथि, पक्ष"
        />

        <meta
          property="og:title"
          content="हिंदू कैलेंडर | AsthaPravah"
        />

        <meta
          property="og:description"
          content="English Month Grid और विस्तृत Hindu Panchang Details।"
        />

        <meta property="og:type" content="website" />
      </Head>

      <main className="min-h-screen overflow-hidden bg-[#FFFDF8] text-[#292524]">

        {/* HERO */}

        <section className="relative overflow-hidden border-b border-[#E6D5B5] bg-[#F7F0E4]">
          <div className="mandala-pattern pointer-events-none absolute inset-0 opacity-50" />

          <div className="pointer-events-none absolute -left-24 -top-20 h-72 w-72 rounded-full border border-[#B28A45]/20" />
          <div className="pointer-events-none absolute -right-24 -bottom-28 h-80 w-80 rounded-full border border-[#B28A45]/20" />

          <div className="relative mx-auto max-w-7xl px-4 py-12 text-center sm:px-6 sm:py-16 lg:px-8">
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-[#D8BD8D] bg-white/65 px-4 py-2 text-xs font-bold tracking-[0.12em] text-[#8E6A30]">
              <Sparkles size={15} />
              SANATAN PANCHANG
            </div>

            <h1 className="text-3xl leading-tight text-[#641E22] sm:text-4xl lg:text-5xl">
              हिंदू कैलेंडर
            </h1>

            <div className="my-5">
              <HeritageDivider />
            </div>

            <p className="mx-auto max-w-2xl text-sm leading-8 text-[#78675B] sm:text-base">
              अंग्रेज़ी कैलेंडर की सरलता के साथ भारतीय सनातन परंपरा
              का पंचांग। किसी भी तारीख का हिंदू मास, पक्ष और तिथि
              एक ही स्थान पर जानें।
            </p>

            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <span className="rounded-full border border-[#D8BD8D] bg-white/70 px-4 py-2 text-xs font-semibold text-[#8B2F25]">
                English Month Grid
              </span>

              <span className="rounded-full border border-[#D8BD8D] bg-white/70 px-4 py-2 text-xs font-semibold text-[#8B2F25]">
                Hindu Panchang Details
              </span>
            </div>
          </div>
        </section>

        {/* CALENDAR */}

        <section className="mx-auto max-w-7xl px-3 py-8 sm:px-6 sm:py-12 lg:px-8">
          <div className="grid grid-cols-1 items-start gap-7 lg:grid-cols-[1.25fr_0.75fr]">

            {/* LEFT: MONTH GRID */}

            <section className="overflow-hidden rounded-2xl border border-[#E6D5B5] bg-white shadow-[0_8px_28px_rgba(71,45,25,0.07)]">

              {/* Calendar Header */}

              <div className="border-b border-[#EEE5D5] bg-gradient-to-r from-[#FAF5EB] to-[#F5EDDD] p-4 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-4">

                  {/* LEFT: CURRENT MONTH AND YEAR */}

                  <div>
                    <p className="text-xs font-bold tracking-[0.16em] text-[#A17B4D]">
                      MONTHLY CALENDAR
                    </p>

                    <h2 className="mt-1 text-2xl font-bold text-[#54251F] sm:text-3xl">
                      {HINDI_MONTHS[monthNumber - 1]} {year}
                    </h2>

                    <p className="mt-1 text-xs text-[#81736A]">
                      {currentMonthSystemLabel}
                    </p>
                  </div>

                  {/* RIGHT: TODAY AND YEAR SELECTOR */}

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={goToToday}
                      className="rounded-full border border-[#D8BD8D] bg-white px-3 py-2 text-xs font-bold text-[#8B2F25] transition hover:bg-[#F5EDDD]"
                    >
                      आज
                    </button>

                    <button
                      type="button"
                      onClick={openYearPicker}
                      aria-expanded={yearPickerOpen}
                      aria-controls="calendar-year-month-picker"
                      aria-label={`वर्ष ${year} बदलें`}
                      className="inline-flex items-center gap-1 rounded-full border border-[#D8BD8D] bg-white px-4 py-2 text-sm font-bold text-[#54251F] transition hover:border-[#B28A45] hover:bg-[#F5EDDD]"
                    >
                      {year}
                      <ChevronDown
                        size={16}
                        className={`transition-transform ${
                          yearPickerOpen ? "rotate-180" : ""
                        }`}
                      />
                    </button>
                  </div>
                </div>

                {/* YEAR INPUT AND 12 MONTHS */}

                {yearPickerOpen && (
                  <div
                    id="calendar-year-month-picker"
                    className="mt-5 rounded-xl border border-[#E6D5B5] bg-white p-4 shadow-sm"
                  >
                    <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                      <label
                        htmlFor="calendar-select-year"
                        className="text-sm font-bold text-[#54251F]"
                      >
                        वर्ष चुनें
                      </label>

                      <input
                        id="calendar-select-year"
                        type="number"
                        min="1"
                        max="9999"
                        step="1"
                        value={pickerYear}
                        onChange={(event) =>
                          setPickerYear(event.target.value)
                        }
                        className="w-28 rounded-lg border border-[#D8BD8D] bg-[#FAF7F1] px-3 py-2 text-center text-sm font-bold text-[#54251F] outline-none focus:border-[#8B2F25] focus:ring-2 focus:ring-[#8B2F25]/15"
                        aria-label="कैलेंडर का वर्ष"
                      />
                    </div>

                    <p className="mb-3 text-sm font-bold text-[#54251F]">
                      {pickerYear || "वर्ष"} — महीना चुनें
                    </p>

                    <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                      {HINDI_MONTHS.map((monthName, index) => {
                        const isActive =
                          Number(pickerYear) === year &&
                          visibleMonth.getMonth() === index;

                        return (
                          <button
                            key={monthName}
                            type="button"
                            onClick={() => selectCalendarMonth(index)}
                            aria-pressed={isActive}
                            disabled={
                              !Number.isInteger(Number(pickerYear)) ||
                              Number(pickerYear) < 1 ||
                              Number(pickerYear) > 9999
                            }
                            className={`rounded-lg border px-2 py-3 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-40 ${
                              isActive
                                ? "border-[#8B2F25] bg-[#8B2F25] text-white shadow-sm"
                                : "border-[#E6D5B5] bg-[#FAF7F1] text-[#54251F] hover:border-[#B28A45] hover:bg-[#F5EDDD]"
                            }`}
                          >
                            {monthName}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Month System Selector */}

                <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
                  <div className="inline-flex rounded-full border border-[#E6D5B5] bg-white p-1">
                    <button
                      type="button"
                      onClick={() => setMonthSystem("purnimanta")}
                      aria-pressed={monthSystem === "purnimanta"}
                      className={`rounded-full px-4 py-2 text-xs font-bold transition ${
                        monthSystem === "purnimanta"
                          ? "bg-[#8B2F25] text-white shadow-sm"
                          : "text-[#78675B] hover:bg-[#FAF5EB]"
                      }`}
                    >
                      पूर्णिमांत
                    </button>

                    <button
                      type="button"
                      onClick={() => setMonthSystem("amanta")}
                      aria-pressed={monthSystem === "amanta"}
                      className={`rounded-full px-4 py-2 text-xs font-bold transition ${
                        monthSystem === "amanta"
                          ? "bg-[#8B2F25] text-white shadow-sm"
                          : "text-[#78675B] hover:bg-[#FAF5EB]"
                      }`}
                    >
                      अमान्त
                    </button>
                  </div>

                  <span className="text-xs text-[#8E6A30]">
                    {monthSystem === "purnimanta"
                      ? "Purnimanta System"
                      : "Amanta System"}
                  </span>
                </div>
              </div>

              {/* Weekdays */}

              <div className="grid grid-cols-7 gap-1 border-b border-[#EEE5D5] bg-[#FAF7F1] px-2 py-3 sm:px-4">
                {WEEKDAYS.map((weekday, index) => (
                  <div
                    key={weekday}
                    className={`text-center text-[10px] font-bold tracking-wide sm:text-xs ${
                      index === 0
                        ? "text-[#A94D22]"
                        : "text-[#78675B]"
                    }`}
                  >
                    {weekday}
                  </div>
                ))}
              </div>

              {/* Days Grid */}

              <div className="grid grid-cols-7 gap-1 p-2 sm:gap-2 sm:p-4">
                {Array.from(
                  { length: firstWeekday },
                  (_, index) => (
                    <div
                      key={`empty-${index}`}
                      className="min-h-[86px] sm:min-h-[112px]"
                    />
                  )
                )}

                {Array.from(
                  { length: daysInMonth },
                  (_, index) => {
                    const dateNumber = index + 1;

                    const dateKey = formatDateKey(
                      year,
                      monthNumber,
                      dateNumber
                    );

                    const day = daysByDate[dateKey];

                    return (
                      <CalendarDay
                        key={dateKey}
                        day={day}
                        dateNumber={dateNumber}
                        isSelected={selectedDate === dateKey}
                        isToday={today === dateKey}
                        monthSystem={monthSystem}
                        onClick={() => selectDate(dateKey)}
                      />
                    );
                  }
                )}
              </div>

              {/* LEGEND */}


<div className="flex flex-wrap items-center gap-x-4 gap-y-2">
  <div className="flex items-center gap-2 text-xs text-[#78675B]">
    <span className="h-3 w-3 rounded-full bg-[#D97706]" />
    पर्व
  </div>

  <div className="flex items-center gap-2 text-xs text-[#78675B]">
    <span className="h-3 w-3 rounded-full bg-[#65A30D]" />
    व्रत
  </div>

  <div className="flex items-center gap-2 text-xs text-[#78675B]">
    <span className="h-3 w-3 rounded-full bg-[#9333EA]" />
    जयंती
  </div>

  <div className="flex items-center gap-2 text-xs text-[#78675B]">
    <span className="h-3 w-3 rounded-full bg-[#EA580C]" />
    संक्रांति
  </div>

  <div className="flex items-center gap-2 text-xs text-[#78675B]">
    <span className="h-3 w-3 rounded-full bg-[#0891B2]" />
    क्षेत्रीय उत्सव
  </div>

  <div className="flex items-center gap-2 text-xs text-[#78675B]">
    <span className="h-3 w-3 rounded-full bg-[#0D9488]" />
    ऋतु एवं कृषि पर्व
  </div>

  <div className="flex items-center gap-2 text-xs text-[#78675B]">
    <span className="h-3 w-3 rounded-full bg-[#2563EB]" />
    राष्ट्रीय दिवस
  </div>

  <div className="flex items-center gap-2 text-xs text-[#78675B]">
    <span className="h-3 w-3 rounded-full bg-[#DB2777]" />
    धार्मिक मेला
  </div>
</div>


              {loading && (
                <div className="flex items-center justify-center gap-2 border-t border-[#EEE5D5] bg-white px-4 py-3 text-xs text-[#8E6A30]">
                  <RefreshCw size={14} className="animate-spin" />
                  पंचांग की गणना हो रही है...
                </div>
              )}

              {error && (
                <div className="m-4 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
                  <AlertCircle size={19} className="mt-0.5 shrink-0" />

                  <div>
                    <p className="font-bold">
                      कैलेंडर डेटा प्राप्त नहीं हुआ
                    </p>

                    <p className="mt-1">
                      {error}
                    </p>

                    <button
                      type="button"
                      onClick={() => {
                        const controller = new AbortController();
                        fetchCalendar(controller.signal);
                      }}
                      className="mt-2 font-bold underline"
                    >
                      पुनः प्रयास करें
                    </button>
                  </div>
                </div>
              )}
            </section>

            {/* RIGHT: SELECTED DATE DETAILS */}

            <aside className="space-y-5">

              {/* Selected Date Card */}

              <section className="relative overflow-hidden rounded-2xl border border-[#D8BD8D] bg-[#54251F] p-5 text-white shadow-[0_10px_30px_rgba(71,45,25,0.12)] sm:p-6">
                <div className="mandala-pattern pointer-events-none absolute inset-0 opacity-20" />

                <div className="relative">
                  <div className="flex items-center gap-2 text-xs font-bold tracking-[0.15em] text-[#E5BD79]">
                    <CalendarDays size={15} />
                    SELECTED DATE
                  </div>

                  <p className="mt-4 text-3xl font-bold">
                    {selectedDate
                      ? parseDateKey(selectedDate).getDate()
                      : "—"}
                  </p>

                  <p className="mt-1 text-sm text-[#F3DDBD]">
                    {selectedDate
                      ? formatHindiDate(selectedDate)
                      : "तारीख चुनें"}
                  </p>

                  {selectedEnglishDate && (
                    <p className="mt-1 text-xs text-[#E8D5C4]">
                      {safeText(selectedEnglishDate)}
                    </p>
                  )}

                  <div className="my-5 h-px bg-white/15" />

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <p className="text-[11px] text-[#E5BD79]">
                        विक्रम संवत
                      </p>

                      <p className="mt-1 text-lg font-bold">
                        {safeText(selectedDay?.vikramSamvat)}
                      </p>
                    </div>

                    <div>
                      <p className="text-[11px] text-[#E5BD79]">
                        हिंदू मास
                      </p>

                      <p className="mt-1 text-lg font-bold">
                        {safeText(selectedMonthInfo?.month)}
                      </p>
                    </div>
                  </div>

                  {selectedMonthInfo?.isAdhikMaas && (
                    <div className="mt-4 inline-flex rounded-full border border-[#E5BD79]/50 bg-white/10 px-3 py-1.5 text-xs font-semibold text-[#FFE5B5]">
                      अधिक मास
                    </div>
                  )}
                </div>
              </section>

                            {/* ALL VRAT / PARV / FESTIVALS */}

              <section className="rounded-2xl border border-[#E6D5B5] bg-white p-5 shadow-[0_5px_20px_rgba(71,45,25,0.05)] sm:p-6">
                <div className="mb-4 flex items-center justify-between gap-3">
                  <div>
                    <h3 className="text-lg font-bold text-[#54251F]">
                      आज के व्रत एवं त्योहार
                    </h3>

                    <p className="mt-1 text-[11px] text-[#A17B4D]">
                      VRAT · PARV · FESTIVALS
                    </p>
                  </div>

                  <span className="rounded-full bg-[#F5EDDD] px-3 py-1 text-xs font-bold text-[#8B2F25]">
                    {selectedObservances.length}
                  </span>
                </div>

                {selectedObservances.length > 0 ? (
                  <div className="space-y-3">
                    {selectedObservances.map((event, index) => (
                      <div
                        key={`${event.eventId || event.id || "event"}-${event.date || selectedDate}-${index}`}
                        className="flex min-w-0 items-center gap-3 rounded-xl border border-[#EEE5D5] bg-[#FAF7F1] p-3"
                      >
                        <ObservanceImage
                          event={event}
                          className="h-16 w-16 shrink-0 rounded-lg border border-[#E6D5B5] object-cover"
                        />

                        <div className="min-w-0 flex-1">
                          <p className="break-words text-sm font-bold text-[#54251F]">
                            {getObservanceTitle(event)}
                          </p>

                          <p className="mt-1 text-[11px] font-semibold text-[#A17B4D]">
                            {getObservanceCategoryLabel(event)}
                          </p>

                          {event.subtitle ? (
                            <p className="mt-1 text-xs text-[#81736A]">
                              {event.subtitle}
                            </p>
                          ) : null}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="rounded-xl border border-dashed border-[#D8BD8D] bg-[#FAF7F1] px-4 py-6 text-center">
                    <p className="text-sm font-semibold text-[#78675B]">
                      इस तारीख को कोई व्रत या त्योहार दर्ज नहीं है।
                    </p>
                  </div>
                )}
              </section>

              {/* Tithi Card */}

              <section className="rounded-2xl border border-[#E6D5B5] bg-white p-5 shadow-[0_5px_20px_rgba(71,45,25,0.05)] sm:p-6">
                <div className="mb-4 flex items-center gap-2">
                  <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#F5EDDD] text-[#8B2F25]">
                    <Moon size={19} />
                  </div>

                  <div>
                    <h3 className="text-lg text-[#54251F]">
                      आज का पंचांग
                    </h3>

                    <p className="text-[11px] text-[#A17B4D]">
                      DAILY PANCHANG
                    </p>
                  </div>
                </div>

                <div className="rounded-xl border border-[#E8D8BD] bg-[#FAF5EB] p-4">
                  <p className="text-xs font-semibold text-[#8E6A30]">
                    तिथि
                  </p>

                  <p className="mt-1 text-xl font-bold text-[#641E22]">
                    {safeText(selectedDay?.tithi)}
                  </p>

                  <p className="mt-2 text-sm text-[#78675B]">
                    {safeText(selectedDay?.paksha)}
                  </p>
                </div>

                <div className="mt-4">
                  <PanchangDetail
                    label="हिंदू मास"
                    value={selectedMonthInfo?.month}
                  />

                  <PanchangDetail
                    label="पक्ष"
                    value={selectedDay?.paksha}
                  />

                  <PanchangDetail
                    label="वार"
                    value={selectedDay?.vara}
                  />

                  <PanchangDetail
                    label="नक्षत्र"
                    value={selectedDay?.nakshatra}
                  />

                  <PanchangDetail
                    label="योग"
                    value={selectedDay?.yoga}
                  />

                  <PanchangDetail
                    label="करण"
                    value={selectedDay?.karana}
                  />
                </div>
              </section>

              {/* Sunrise / Sunset */}

              <section className="rounded-2xl border border-[#E6D5B5] bg-white p-5 shadow-[0_5px_20px_rgba(71,45,25,0.05)] sm:p-6">
                <div className="mb-4 flex items-center gap-2">
                  <Clock3 size={19} className="text-[#8B2F25]" />

                  <h3 className="text-lg text-[#54251F]">
                    सूर्य एवं चंद्र समय
                  </h3>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <DetailItem
                    icon={Sunrise}
                    label="सूर्योदय"
                    value={selectedDay?.sunrise}
                  />

                  <DetailItem
                    icon={Sunset}
                    label="सूर्यास्त"
                    value={selectedDay?.sunset}
                  />

                  <DetailItem
                    icon={Moon}
                    label="चंद्रोदय"
                    value={selectedDay?.moonrise}
                  />

                  <DetailItem
                    icon={Moon}
                    label="चंद्रास्त"
                    value={selectedDay?.moonset}
                  />
                </div>
              </section>

              {/* Location */}

              <section className="rounded-2xl border border-[#E6D5B5] bg-[#FAF5EB] p-5">
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-[#8B2F25]">
                    <MapPin size={19} />
                  </div>

                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold tracking-wide text-[#8E6A30]">
                      गणना का स्थान
                    </p>

                    <p className="mt-1 break-words text-sm font-bold text-[#54251F]">
                      {safeText(location.displayName || location.name)}
                    </p>

                    <p className="mt-1 text-xs text-[#81736A]">
                      समय क्षेत्र: Asia/Kolkata (IST)
                    </p>

                    <Link
                      href="/sadhana/panchang"
                      className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-[#8B2F25] underline underline-offset-4"
                    >
                      स्थान बदलें
                      <ChevronRight size={14} />
                    </Link>
                  </div>
                </div>
              </section>

            </aside>
          </div>
        </section>

        {/* FOOTNOTE */}

        <section className="mx-auto max-w-7xl px-4 pb-12 sm:px-6 lg:px-8">
          <div className="rounded-2xl border border-[#E6D5B5] bg-[#FAF5EB] px-5 py-5 text-center">
            <div className="mb-2 flex items-center justify-center gap-2 text-[#8E6A30]">
              <Sun size={17} />
              <span className="text-xs font-bold tracking-[0.12em]">
                ASTHAPRAVAH PANCHANG
              </span>
            </div>

            <p className="text-xs leading-7 text-[#78675B]">
              पंचांग की गणना चयनित स्थान और भारतीय मानक समय के अनुसार
              की जाती है। पूर्णिमांत और अमान्त मास-पद्धतियों के अनुसार
              मास का नाम बदल सकता है।
            </p>

            <div className="mt-4">
              <HeritageDivider />
            </div>
          </div>
        </section>

      </main>
    </>
  );
}
