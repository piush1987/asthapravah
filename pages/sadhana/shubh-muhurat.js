
import { useEffect, useMemo, useState } from "react";
import Head from "next/head";
import Link from "next/link";
import {
  AlertCircle,
  CalendarDays,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Compass,
  MapPin,
  Moon,
  Search,
  Sparkles,
  Sun,
  Sunrise,
  Sunset,
  Star,
  Telescope,
  Timer,
  X,
  Flower2,
  Heart,
  Home,
  Car,
  Plane,
  Baby,
  GraduationCap,
  BriefcaseBusiness,
  Landmark,
  Sprout,
  CalendarCheck,
  ShieldCheck,
} from "lucide-react";

import {
  DEFAULT_PANCHANG_LOCATION,
  getSavedPanchangLocation,
  normalizeClientLocation,
  PANCHANG_LOCATION_EVENT,
} from "../../lib/panchangLocation";

// ======================================================
// CONSTANTS
// ======================================================

const MONTHS = [
  "जनवरी", "फरवरी", "मार्च", "अप्रैल",
  "मई", "जून", "जुलाई", "अगस्त",
  "सितंबर", "अक्टूबर", "नवंबर", "दिसंबर",
];

const MONTHS_SHORT = [
  "जन", "फर", "मार्च", "अप्रैल",
  "मई", "जून", "जुलाई", "अग", "सित", "अक्ट", "नव", "दिसं",
];

const CATEGORIES = [
  { id: "all", label: "सभी मुहूर्त", icon: Sparkles, description: "सभी उपलब्ध श्रेणियाँ" },
  { id: "marriage", label: "विवाह एवं संबंध", icon: Heart, description: "विवाह, सगाई, रोका, तिलक" },
  { id: "house", label: "गृह एवं निर्माण", icon: Home, description: "गृह प्रवेश, भूमि पूजन, शिलान्यास" },
  { id: "vehicle", label: "वाहन", icon: Car, description: "वाहन खरीद एवं पूजा" },
  { id: "travel", label: "यात्रा", icon: Plane, description: "यात्रा आरंभ" },
  { id: "child", label: "बाल संस्कार", icon: Baby, description: "नामकरण, मुंडन, अन्नप्राशन" },
  { id: "education", label: "शिक्षा संस्कार", icon: GraduationCap, description: "विद्यारंभ, उपनयन, वेदारंभ" },
  { id: "business", label: "व्यापार एवं व्यवसाय", icon: BriefcaseBusiness, description: "दुकान, ऑफिस, उद्योग आरंभ" },
  { id: "religious", label: "धार्मिक अनुष्ठान", icon: Landmark, description: "यज्ञ, हवन, देव प्रतिष्ठा" },
  { id: "property", label: "संपत्ति", icon: ShieldCheck, description: "संपत्ति क्रय" },
  { id: "agriculture", label: "कृषि एवं मशीनरी", icon: Sprout, description: "कृषि कार्य एवं मशीनरी" },
  { id: "regional", label: "क्षेत्रीय संस्कार", icon: Flower2, description: "मान्य क्षेत्रीय परंपराएँ" },
];

const FESTIVAL_ITEMS = [
  { name: "महाशिवरात्रि", detail: "निशीथ काल एवं चार प्रहर पूजा", icon: Moon },
  { name: "जन्माष्टमी", detail: "निशीथ पूजा एवं लागू होने पर रोहिणी", icon: Star },
  { name: "गणेश चतुर्थी", detail: "मध्याह्न गणेश पूजा", icon: Sun },
  { name: "करवा चौथ", detail: "पूजा समय एवं चंद्रोदय", icon: Moon },
  { name: "हरतालिका तीज", detail: "प्रदोष पूजा", icon: Flower2 },
  { name: "वट सावित्री", detail: "स्थानीय परंपरा के अनुसार पूजा", icon: Flower2 },
  { name: "नवरात्रि", detail: "घटस्थापना एवं दैनिक पूजा", icon: Sparkles },
  { name: "दुर्गाष्टमी", detail: "अष्टमी पूजा एवं संधि पूजा", icon: Sun },
  { name: "राम नवमी", detail: "मध्याह्न राम जन्म पूजा", icon: Sun },
  { name: "दीपावली", detail: "प्रदोष काल लक्ष्मी पूजा एवं लागू होने पर निशीथ", icon: Sparkles },
  { name: "होलिका दहन", detail: "तिथि एवं भद्रा आधारित दहन मुहूर्त", icon: FlameIcon },
  { name: "मकर संक्रांति", detail: "पुण्य काल एवं महापुण्य काल", icon: Sun },
  { name: "छठ पूजा", detail: "सायंकालीन एवं प्रातःकालीन अर्घ्य", icon: Sunrise },
  { name: "रक्षाबंधन", detail: "राखी बाँधने का शुभ समय", icon: Heart },
];

// Flame icon wrapper to keep the icon list explicit.
function FlameIcon(props) {
  return <Sparkles {...props} />;
}

// ======================================================
// HELPERS
// ======================================================

function getIndiaToday() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());

  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
}

function parseDate(value) {
  const [year, month, day] = value.split("-").map(Number);
  return { year, month, day };
}

function makeDate(year, month, day) {
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function getMonthDays(year, monthIndex) {
  return new Date(year, monthIndex + 1, 0).getDate();
}

function getFirstDay(year, monthIndex) {
  return new Date(year, monthIndex, 1).getDay();
}

function formatDateHindi(date) {
  if (!date) return "";
  const { year, month, day } = parseDate(date);
  return `${day} ${MONTHS[month - 1]} ${year}`;
}

// ======================================================
// SMALL COMPONENTS
// ======================================================

function HeritageDivider() {
  return (
    <div className="flex items-center justify-center gap-3 text-[#B99452]">
      <span className="h-px w-12 bg-gradient-to-r from-transparent to-[#B99452]" />
      <span className="text-sm">✦</span>
      <span className="h-px w-12 bg-gradient-to-l from-transparent to-[#B99452]" />
    </div>
  );
}

function SectionHeading({ eyebrow, title, description, icon: Icon }) {
  return (
    <div className="mb-6">
      <div className="mb-2 flex items-center gap-2 text-xs font-bold tracking-[0.15em] text-[#A17B4D]">
        {Icon && <Icon size={15} />}
        {eyebrow}
      </div>
      <h2 className="text-xl font-bold text-[#54251F] sm:text-2xl">{title}</h2>
      {description && (
        <p className="mt-2 max-w-3xl text-sm leading-7 text-[#81736A]">
          {description}
        </p>
      )}
    </div>
  );
}

function PendingPanel({ title, description }) {
  return (
    <div className="rounded-2xl border border-dashed border-[#D8BD8D] bg-[#FFFEFB] p-6 text-center sm:p-8">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#F5EDDD] text-[#8B2F25]">
        <Clock3 size={22} />
      </div>
      <h3 className="mt-4 font-bold text-[#54251F]">{title}</h3>
      <p className="mx-auto mt-2 max-w-xl text-sm leading-7 text-[#81736A]">
        {description}
      </p>
      <span className="mt-4 inline-flex rounded-full border border-[#E6D5B5] bg-[#FAF5EB] px-3 py-1 text-[11px] font-bold text-[#8E6A30]">
        गणना/API एकीकरण शेष
      </span>
    </div>
  );
}

function StatusLegend() {
  return (
    <div className="flex flex-wrap gap-3 text-xs text-[#78675B]">
      <span className="inline-flex items-center gap-2">
        <span className="h-2.5 w-2.5 rounded-full bg-[#B99452]" />
        गणना उपलब्ध होने पर शुभ मुहूर्त
      </span>
      <span className="inline-flex items-center gap-2">
        <span className="h-2.5 w-2.5 rounded-full bg-[#C9BFB1]" />
        गणना लंबित
      </span>
    </div>
  );
}

// ======================================================
// YEAR-MONTH SELECTOR
// ======================================================

function YearMonthSelector({ year, month, onSelect }) {
  const [open, setOpen] = useState(false);
  const [stage, setStage] = useState("year");
  const [draftYear, setDraftYear] = useState(String(year));
  const [yearSearch, setYearSearch] = useState("");

  useEffect(() => {
    if (open) {
      setDraftYear(String(year));
      setStage("year");
      setYearSearch("");
    }
  }, [open, year]);

  const parsedYear = Number(draftYear);
  const validYear =
    /^\d{1,4}$/.test(draftYear) &&
    Number.isInteger(parsedYear) &&
    parsedYear >= 1 &&
    parsedYear <= 9999;

  const selectedYear = validYear ? parsedYear : year;

  const yearRangeStart =
    Math.floor((selectedYear - 1) / 12) * 12 + 1;

  const years = Array.from(
    { length: 12 },
    (_, index) => yearRangeStart + index
  ).filter(
    (value) =>
      value <= 9999 &&
      String(value).includes(yearSearch.trim())
  );

  function changeYearRange(amount) {
    const nextYear = Math.min(
      9999,
      Math.max(1, selectedYear + amount * 12)
    );

    setDraftYear(String(nextYear));
  }

  function selectYear(value = selectedYear) {
    if (
      !Number.isInteger(value) ||
      value < 1 ||
      value > 9999
    ) {
      return;
    }

    setDraftYear(String(value));
    setStage("month");
    setYearSearch("");
  }

  function chooseMonth(monthIndex) {
    if (!validYear) return;

    onSelect(selectedYear, monthIndex);
    setOpen(false);
  }

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-2 rounded-xl border border-amber-200 bg-white px-4 py-2.5 font-semibold text-stone-800 shadow-sm transition hover:border-amber-400"
      >
        <CalendarDays className="h-5 w-5 text-amber-700" />
        <span>
          {MONTHS[month]} {year}
        </span>
        <ChevronDown className="h-4 w-4 text-stone-500" />
      </button>

      {open && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md overflow-hidden rounded-2xl bg-[#FFFDF9] shadow-2xl">
            <div className="flex items-center justify-between border-b border-amber-100 bg-amber-50 px-5 py-4">
              <div>
                <h3 className="text-lg font-bold text-stone-900">
                  {stage === "year"
                    ? "वर्ष चुनें"
                    : `${selectedYear} के महीने चुनें`}
                </h3>
                <p className="mt-1 text-sm text-stone-600">
                  {stage === "year"
                    ? "पहले वर्ष चुनें"
                    : "अब अपना महीना चुनें"}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-full p-2 text-stone-500 hover:bg-amber-100 hover:text-stone-900"
                aria-label="बंद करें"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-5">
              {stage === "year" ? (
                <>
                  <label className="mb-2 block text-sm font-semibold text-stone-700">
                    वर्ष दर्ज करें
                  </label>

                  <div className="flex gap-2">
                    <input
                      type="number"
                      min="1"
                      max="9999"
                      value={draftYear}
                      onChange={(event) =>
                        setDraftYear(event.target.value)
                      }
                      onKeyDown={(event) => {
                        if (event.key === "Enter" && validYear) {
                          selectYear();
                        }
                      }}
                      placeholder="जैसे 2027"
                      className="min-w-0 flex-1 rounded-xl border border-amber-200 bg-white px-4 py-3 text-lg font-semibold text-stone-900 outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-100"
                    />

                    <button
                      type="button"
                      disabled={!validYear}
                      onClick={() => selectYear()}
                      className="rounded-xl bg-amber-700 px-4 py-3 font-semibold text-white transition hover:bg-amber-800 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      आगे
                    </button>
                  </div>

                  <div className="mt-5 flex items-center justify-between">
                    <button
                      type="button"
                      disabled={yearRangeStart <= 1}
                      onClick={() => changeYearRange(-1)}
                      className="inline-flex items-center gap-1 rounded-lg border border-amber-200 px-3 py-2 text-sm font-medium text-stone-700 hover:bg-amber-50 disabled:opacity-40"
                    >
                      <ChevronLeft className="h-4 w-4" />
                      पिछले वर्ष
                    </button>

                    <span className="text-sm font-semibold text-stone-700">
                      {yearRangeStart} –{" "}
                      {Math.min(yearRangeStart + 11, 9999)}
                    </span>

                    <button
                      type="button"
                      disabled={yearRangeStart + 12 > 9999}
                      onClick={() => changeYearRange(1)}
                      className="inline-flex items-center gap-1 rounded-lg border border-amber-200 px-3 py-2 text-sm font-medium text-stone-700 hover:bg-amber-50 disabled:opacity-40"
                    >
                      अगले वर्ष
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </div>

                  <input
                    type="text"
                    inputMode="numeric"
                    value={yearSearch}
                    onChange={(event) =>
                      setYearSearch(
                        event.target.value.replace(/\D/g, "").slice(0, 4)
                      )
                    }
                    placeholder="वर्ष खोजें"
                    className="mt-4 w-full rounded-xl border border-stone-200 bg-white px-4 py-2.5 text-sm outline-none focus:border-amber-500"
                  />

                  <div className="mt-4 grid grid-cols-3 gap-2">
                    {years.map((value) => (
                      <button
                        key={value}
                        type="button"
                        onClick={() => selectYear(value)}
                        className={`rounded-xl border px-3 py-3 text-sm font-semibold transition ${
                          value === selectedYear
                            ? "border-amber-700 bg-amber-700 text-white"
                            : value === year
                              ? "border-amber-300 bg-amber-50 text-amber-800"
                              : "border-stone-200 bg-white text-stone-700 hover:border-amber-400 hover:bg-amber-50"
                        }`}
                      >
                        {value}
                      </button>
                    ))}
                  </div>

                  {years.length === 0 && (
                    <p className="py-5 text-center text-sm text-stone-500">
                      इस खोज में कोई वर्ष नहीं मिला।
                    </p>
                  )}
                </>
              ) : (
                <>
                  <div className="mb-4 flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => setStage("year")}
                      className="inline-flex items-center gap-1 rounded-lg border border-amber-200 px-3 py-2 text-sm font-medium text-stone-700 hover:bg-amber-50"
                    >
                      <ChevronLeft className="h-4 w-4" />
                      वर्ष बदलें
                    </button>

                    <span className="font-bold text-amber-800">
                      {selectedYear}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    {MONTHS.map((monthName, index) => (
                      <button
                        key={monthName}
                        type="button"
                        onClick={() => chooseMonth(index)}
                        className={`rounded-xl border px-3 py-4 text-sm font-semibold transition ${
                          selectedYear === year && index === month
                            ? "border-amber-700 bg-amber-700 text-white"
                            : "border-amber-100 bg-white text-stone-700 hover:border-amber-400 hover:bg-amber-50"
                        }`}
                      >
                        {monthName}
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
// ======================================================
// MONTH CALENDAR
// ======================================================

function MonthCalendar({ year, month, selectedDate, onDateSelect }) {
  const days = getMonthDays(year, month);
  const offset = getFirstDay(year, month);
  const cells = [...Array(offset).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)];
  const weekdays = ["रवि", "सोम", "मंगल", "बुध", "गुरु", "शुक्र", "शनि"];

  return (
    <div className="rounded-2xl border border-[#E6D5B5] bg-white p-4 sm:p-5">
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h3 className="font-bold text-[#54251F]">{MONTHS[month]} {year}</h3>
          <p className="mt-1 text-xs text-[#9A7846]">तारीख चुनकर दैनिक विवरण देखें</p>
        </div>
        <CalendarDays size={21} className="text-[#9A7846]" />
      </div>

      <div className="grid grid-cols-7 gap-1.5">
        {weekdays.map((day) => (
          <div key={day} className="py-2 text-center text-[10px] font-bold text-[#9A7846] sm:text-xs">
            {day}
          </div>
        ))}

        {cells.map((day, index) => {
          if (!day) return <div key={`blank-${index}`} />;

          const date = makeDate(year, month + 1, day);
          const selected = selectedDate === date;

          return (
            <button
              type="button"
              key={date}
              onClick={() => onDateSelect(date)}
              className={`relative flex min-h-11 flex-col items-center justify-center rounded-lg border text-sm font-semibold transition sm:min-h-14 ${
                selected
                  ? "border-[#76272A] bg-[#76272A] text-white"
                  : "border-[#EEE5D5] bg-[#FFFEFB] text-[#54251F] hover:border-[#B99452] hover:bg-[#FAF5EB]"
              }`}
            >
              {day}
              <span className={`mt-1 h-1 w-1 rounded-full ${selected ? "bg-[#F4D69B]" : "bg-[#C9BFB1]"}`} />
            </button>
          );
        })}
      </div>

      <div className="mt-4 border-t border-[#EEE5D5] pt-3">
        <StatusLegend />
        <p className="mt-2 text-[10px] text-[#A3988B]">
          तारीखों पर उपलब्धता के संकेत वास्तविक गणना API जुड़ने के बाद प्रदर्शित होंगे।
        </p>
      </div>
    </div>
  );
}

// ======================================================
// MAIN PAGE
// ======================================================

export default function ShubhMuhurtaPage() {
  const today = getIndiaToday();
  const todayParts = parseDate(today);

  const [location, setLocation] = useState(() => ({
    ...DEFAULT_PANCHANG_LOCATION,
  }));

  const [year, setYear] = useState(todayParts.year);
  const [month, setMonth] = useState(todayParts.month - 1);
  const [selectedDate, setSelectedDate] = useState(today);
  const [activeView, setActiveView] = useState("annual");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [categorySearch, setCategorySearch] = useState("");
  const [festivalSearch, setFestivalSearch] = useState("");

  // ----------------------------------------------------
  // LOCATION
  // ----------------------------------------------------

  useEffect(() => {
    const savedLocation = getSavedPanchangLocation();
    setLocation(normalizeClientLocation(savedLocation));

    const handleLocationChange = (event) => {
      const nextLocation = event.detail || getSavedPanchangLocation();
      setLocation(normalizeClientLocation(nextLocation));
    };

    window.addEventListener(PANCHANG_LOCATION_EVENT, handleLocationChange);

    return () => {
      window.removeEventListener(PANCHANG_LOCATION_EVENT, handleLocationChange);
    };
  }, []);

  // ----------------------------------------------------
  // SELECTED PERIOD
  // ----------------------------------------------------

  function handlePeriodSelect(nextYear, nextMonth) {
    setYear(nextYear);
    setMonth(nextMonth);

    const maxDay = getMonthDays(nextYear, nextMonth);
    const currentDay = parseDate(selectedDate).day;
    const nextDay = Math.min(currentDay, maxDay);

    setSelectedDate(makeDate(nextYear, nextMonth + 1, nextDay));
  }

  function handleDateSelect(date) {
    setSelectedDate(date);
    setActiveView("daily");
  }

  const filteredCategories = useMemo(() => {
    const query = categorySearch.trim().toLowerCase();

    return CATEGORIES.filter((category) =>
      !query ||
      category.label.toLowerCase().includes(query) ||
      category.description.toLowerCase().includes(query)
    );
  }, [categorySearch]);

  const filteredFestivals = useMemo(() => {
    const query = festivalSearch.trim().toLowerCase();

    return FESTIVAL_ITEMS.filter((item) =>
      !query ||
      item.name.toLowerCase().includes(query) ||
      item.detail.toLowerCase().includes(query)
    );
  }, [festivalSearch]);

  const activeCategory = CATEGORIES.find((item) => item.id === selectedCategory);

  const views = [
    { id: "annual", label: "वार्षिक", english: "YEARLY", icon: CalendarDays },
    { id: "monthly", label: "मासिक", english: "MONTHLY", icon: CalendarCheck },
    { id: "daily", label: "दैनिक", english: "DAILY", icon: Clock3 },
  ];

  // ----------------------------------------------------
  // PAGE
  // ----------------------------------------------------

  return (
    <>
      <Head>
        <title>शुभ मुहूर्त | वार्षिक, मासिक एवं दैनिक पंचांग | AsthaPravah</title>
        <meta
          name="description"
          content="विवाह, गृह प्रवेश, वाहन, यात्रा, संस्कार और व्रत-पर्वों के शुभ मुहूर्त का वार्षिक, मासिक एवं दैनिक विवरण।"
        />
        <meta
          name="keywords"
          content="शुभ मुहूर्त, विवाह मुहूर्त, गृह प्रवेश, पूजा मुहूर्त, Shubh Muhurat, AsthaPravah"
        />
        <meta property="og:title" content="शुभ मुहूर्त | AsthaPravah" />
        <meta
          property="og:description"
          content="ग्रह, नक्षत्र, पंचांग और सनातन परंपरा के अनुसार शुभ समय।"
        />
        <meta property="og:type" content="website" />
      </Head>

      <main className="min-h-screen overflow-hidden bg-[#FFFDF8] text-[#292524]">

        {/* HERO */}

        <section className="relative overflow-hidden border-b border-[#B99452]/40 bg-gradient-to-br from-[#24171C] via-[#501D25] to-[#702B2C] text-white">
          <div className="mandala-pattern pointer-events-none absolute inset-0 opacity-20" />
          <div className="pointer-events-none absolute -left-24 -top-20 h-80 w-80 rounded-full border border-[#D5B77C]/20" />
          <div className="pointer-events-none absolute -right-20 -bottom-32 h-96 w-96 rounded-full border border-[#D5B77C]/20" />

          <div className="relative mx-auto max-w-7xl px-4 py-14 text-center sm:px-6 sm:py-20 lg:px-8">
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-[#D5B77C]/50 bg-white/5 px-4 py-2 text-[10px] font-bold tracking-[0.2em] text-[#E8CC91] sm:text-xs">
              <Sparkles size={15} />
              ASTHAPRAVAH · SANATAN PANCHANG
            </div>

            <h1 className="text-3xl font-bold leading-tight text-[#FFF4DD] sm:text-5xl lg:text-6xl">
              शुभ मुहूर्त
            </h1>

            <div className="my-6">
              <HeritageDivider />
            </div>

            <p className="mx-auto max-w-2xl text-sm leading-8 text-[#E8D8C3] sm:text-base">
              ग्रह, नक्षत्र, पंचांग और सनातन परंपरा के अनुसार
              जीवन के प्रत्येक शुभ कार्य के लिए शुभ समय।
            </p>

            <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
              {["वार्षिक मुहूर्त", "मासिक पंचांग", "दैनिक विश्लेषण", "व्रत-पर्व पूजा समय"].map((item) => (
                <span key={item} className="rounded-full border border-[#D5B77C]/40 bg-white/5 px-4 py-2 text-xs font-semibold text-[#F1DDB6]">
                  {item}
                </span>
              ))}
            </div>
          </div>
        </section>

        {/* PERIOD AND LOCATION BAR */}

        <section className="relative z-10 mx-auto -mt-6 max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-4 rounded-2xl border border-[#D8BD8D] bg-white p-4 shadow-[0_12px_40px_rgba(71,45,25,0.10)] sm:grid-cols-2 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#F5EDDD] text-[#8B2F25]">
                  <CalendarDays size={21} />
                </div>
                <div>
                  <p className="text-[10px] font-bold tracking-wider text-[#9A7846]">वर्ष एवं महीना</p>
                  <p className="mt-1 text-sm font-bold text-[#54251F]">अपनी अवधि चुनें</p>
                </div>
              </div>
              <YearMonthSelector
                year={year}
                month={month}
                onSelect={handlePeriodSelect}
              />
            </div>

            <div className="flex min-w-0 items-center gap-3 rounded-xl border border-[#EEE5D5] bg-[#FAF7F1] p-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-[#8B2F25]">
                <MapPin size={19} />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[10px] font-bold tracking-wider text-[#9A7846]">गणना का स्थान</p>
                <p className="mt-1 truncate text-sm font-bold text-[#54251F]">
                  {location.displayName || location.name || "स्थान उपलब्ध नहीं"}
                </p>
                <p className="mt-1 text-[11px] text-[#81736A]">
                  समय क्षेत्र: {location.timezone || "Asia/Kolkata"}
                </p>
              </div>
              <Link
                href="/sadhana/panchang"
                className="shrink-0 text-xs font-bold text-[#8B2F25] underline underline-offset-4"
              >
                बदलें
              </Link>
            </div>
          </div>
        </section>

        {/* VIEW TABS */}

        <section className="mx-auto max-w-7xl px-4 pt-9 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-xs font-bold tracking-[0.16em] text-[#A17B4D]">MUHURTA EXPLORER</p>
              <h2 className="mt-1 text-xl font-bold text-[#54251F] sm:text-2xl">
                मुहूर्त का विस्तृत कैलेंडर
              </h2>
            </div>

            <div className="flex rounded-xl border border-[#E6D5B5] bg-white p-1">
              {views.map(({ id, label, english, icon: Icon }) => (
                <button
                  type="button"
                  key={id}
                  onClick={() => setActiveView(id)}
                  className={`flex items-center gap-2 rounded-lg px-3 py-2.5 text-xs font-bold transition sm:px-5 ${
                    activeView === id
                      ? "bg-[#76272A] text-white shadow-sm"
                      : "text-[#78675B] hover:bg-[#FAF5EB]"
                  }`}
                >
                  <Icon size={15} />
                  <span>{label}</span>
                  <span className="hidden text-[9px] opacity-70 sm:inline">{english}</span>
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* CATEGORY SEARCH */}

        <section className="mx-auto max-w-7xl px-4 pt-7 sm:px-6 lg:px-8">
          <div className="rounded-2xl border border-[#E6D5B5] bg-white p-5 sm:p-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-bold text-[#54251F]">कार्य के अनुसार मुहूर्त खोजें</h3>
                <p className="mt-1 text-xs text-[#8E7B6B]">अपनी आवश्यकता की श्रेणी चुनें</p>
              </div>
              <span className="rounded-full bg-[#FAF5EB] px-3 py-1 text-[10px] font-bold text-[#8E6A30]">
                {CATEGORIES.length - 1} श्रेणियाँ
              </span>
            </div>

            <div className="relative mb-4">
              <Search size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#9A7846]" />
              <input
                type="search"
                value={categorySearch}
                onChange={(event) => setCategorySearch(event.target.value)}
                placeholder="जैसे विवाह, गृह प्रवेश, वाहन, नामकरण..."
                className="w-full rounded-xl border border-[#E6D5B5] bg-[#FAF7F1] py-3 pl-10 pr-4 text-sm outline-none transition focus:border-[#8B2F25]"
              />
            </div>

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
              {filteredCategories.map(({ id, label, description, icon: Icon }) => (
                <button
                  type="button"
                  key={id}
                  onClick={() => setSelectedCategory(id)}
                  className={`flex min-w-0 items-start gap-3 rounded-xl border p-3 text-left transition ${
                    selectedCategory === id
                      ? "border-[#8B2F25] bg-[#FAF1E7] shadow-sm"
                      : "border-[#EEE5D5] bg-white hover:border-[#D8BD8D] hover:bg-[#FFFEFB]"
                  }`}
                >
                  <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                    selectedCategory === id ? "bg-[#76272A] text-white" : "bg-[#F5EDDD] text-[#8B2F25]"
                  }`}>
                    <Icon size={17} />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-xs font-bold leading-5 text-[#54251F]">{label}</span>
                    <span className="mt-1 block text-[10px] leading-4 text-[#8A7B70]">{description}</span>
                  </span>
                </button>
              ))}
            </div>

            {filteredCategories.length === 0 && (
              <p className="py-5 text-center text-sm text-[#8A7B70]">
                इस नाम से कोई श्रेणी नहीं मिली।
              </p>
            )}
          </div>
        </section>

        {/* ANNUAL VIEW */}

        {activeView === "annual" && (
          <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
            <SectionHeading
              eyebrow="ANNUAL MUHURTA OVERVIEW"
              title={`${year} का वार्षिक शुभ मुहूर्त`}
              description="पूरे वर्ष के सभी महीनों और कार्य-श्रेणियों का वार्षिक सारांश। वास्तविक तिथियाँ और उपलब्धता गणना सेवा से प्राप्त होने पर यहाँ दिखाई जाएँगी।"
              icon={CalendarDays}
            />

            <PendingPanel
              title="वार्षिक मुहूर्त सारांश"
              description="इस भाग में प्रत्येक श्रेणी के कुल मुहूर्त, महीनेवार संख्या, उपलब्ध तारीखें और पूरे वर्ष का श्रेणीवार विवरण प्रदर्शित होगा। अभी वार्षिक API एकीकृत नहीं है।"
            />

            <div className="mt-7 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {MONTHS.map((name, index) => (
                <button
                  type="button"
                  key={name}
                  onClick={() => {
                    setMonth(index);
                    setActiveView("monthly");
                  }}
                  className={`rounded-xl border p-4 text-left transition ${
                    month === index
                      ? "border-[#8B2F25] bg-[#FAF1E7]"
                      : "border-[#E6D5B5] bg-white hover:border-[#B99452]"
                  }`}
                >
                  <span className="flex items-center justify-between">
                    <span className="font-bold text-[#54251F]">{name}</span>
                    <ChevronRight size={17} className="text-[#A17B4D]" />
                  </span>
                  <span className="mt-2 block text-[10px] text-[#9A8878]">
                    {year} · मासिक विवरण
                  </span>
                </button>
              ))}
            </div>

            <div className="mt-7 rounded-2xl border border-[#E6D5B5] bg-white p-5 sm:p-6">
              <h3 className="mb-4 font-bold text-[#54251F]">
                श्रेणीवार वार्षिक विवरण
              </h3>
              <div className="divide-y divide-[#EEE5D5]">
                {CATEGORIES.filter((item) => item.id !== "all").map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      type="button"
                      key={item.id}
                      onClick={() => setSelectedCategory(item.id)}
                      className={`flex w-full items-center gap-3 py-3 text-left ${
                        selectedCategory === item.id ? "text-[#8B2F25]" : "text-[#54251F]"
                      }`}
                    >
                      <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#F5EDDD] text-[#8B2F25]">
                        <Icon size={17} />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-bold">{item.label}</span>
                        <span className="mt-1 block text-xs text-[#8A7B70]">{item.description}</span>
                      </span>
                      <span className="text-[10px] text-[#A3988B]">डेटा लंबित</span>
                      <ChevronRight size={16} className="text-[#B99452]" />
                    </button>
                  );
                })}
              </div>
            </div>
          </section>
        )}

        {/* MONTHLY VIEW */}

        {activeView === "monthly" && (
          <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
            <SectionHeading
              eyebrow="MONTHLY MUHURTA CALENDAR"
              title={`${MONTHS[month]} ${year} — मासिक मुहूर्त`}
              description="महीने की सभी तारीखें, श्रेणीवार उपलब्धता और प्रत्येक दिन के मुहूर्तों की संख्या यहाँ प्रदर्शित होगी।"
              icon={CalendarDays}
            />

            <div className="grid gap-5 lg:grid-cols-[1.15fr_0.85fr]">
              <MonthCalendar
                year={year}
                month={month}
                selectedDate={selectedDate}
                onDateSelect={handleDateSelect}
              />

              <div className="space-y-4">
                <div className="rounded-2xl border border-[#E6D5B5] bg-white p-5">
                  <p className="text-xs font-bold tracking-wider text-[#9A7846]">चयनित तारीख</p>
                  <h3 className="mt-2 text-xl font-bold text-[#54251F]">
                    {formatDateHindi(selectedDate)}
                  </h3>
                  <p className="mt-2 text-xs leading-6 text-[#81736A]">
                    इस दिन की श्रेणीवार उपलब्धता और मुहूर्त संख्या वास्तविक गणना के बाद दिखाई जाएगी।
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveView("daily")}
                    className="mt-4 w-full rounded-xl bg-[#76272A] px-4 py-3 text-sm font-bold text-white transition hover:bg-[#5C1D22]"
                  >
                    दैनिक विस्तृत विश्लेषण देखें
                    <ChevronRight size={16} className="ml-1 inline" />
                  </button>
                </div>

                <PendingPanel
                  title="मासिक श्रेणीवार उपलब्धता"
                  description="यहाँ इस महीने की प्रत्येक तारीख पर विवाह, गृह प्रवेश, वाहन, संस्कार, व्यापार और अन्य श्रेणियों की उपलब्धता तथा मुहूर्त संख्या दिखाई जाएगी।"
                />
              </div>
            </div>

            <div className="mt-7">
              <PendingPanel
                title="महीने का विस्तृत मुहूर्त विवरण"
                description="मासिक API से प्राप्त सभी तारीखों, गणना स्थिति, उपलब्ध/अनुपलब्ध श्रेणियों और लंबित गणनाओं की सूची यहाँ दिखाई जाएगी।"
              />
            </div>
          </section>
        )}

        {/* DAILY VIEW */}

        {activeView === "daily" && (
          <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
            <SectionHeading
              eyebrow="DAILY PANCHANG & MUHURTA"
              title="दैनिक विस्तृत विश्लेषण"
              description="चयनित तारीख के पंचांग, ग्रह-नक्षत्र, शुभ-अशुभ समय और कार्य-विशेष मुहूर्त का पूरा विवरण।"
              icon={Clock3}
            />

            <div className="mb-6 rounded-2xl border border-[#D8BD8D] bg-white p-5">
              <label htmlFor="daily-muhurta-date" className="mb-2 block text-xs font-bold text-[#8E6A30]">
                दैनिक विश्लेषण की तारीख
              </label>
              <input
                id="daily-muhurta-date"
                type="date"
                value={selectedDate}
                onChange={(event) => {
                  if (!event.target.value) return;
                  const parts = parseDate(event.target.value);
                  setSelectedDate(event.target.value);
                  setYear(parts.year);
                  setMonth(parts.month - 1);
                }}
                className="w-full max-w-sm rounded-xl border border-[#E6D5B5] bg-[#FAF7F1] px-4 py-3 text-sm font-semibold text-[#54251F] outline-none focus:border-[#8B2F25]"
              />
              <p className="mt-2 text-xs text-[#81736A]">
                {formatDateHindi(selectedDate)} · {location.displayName || location.name}
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {[
                { label: "तिथि", icon: Moon, detail: "तिथि एवं सीमा" },
                { label: "नक्षत्र", icon: Star, detail: "नक्षत्र एवं चरण" },
                { label: "योग और करण", icon: Sparkles, detail: "योग, करण एवं सीमाएँ" },
                { label: "वार", icon: CalendarDays, detail: "स्थानीय वार" },
              ].map(({ label, icon: Icon, detail }) => (
                <div key={label} className="rounded-xl border border-[#E6D5B5] bg-white p-4">
                  <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#F5EDDD] text-[#8B2F25]">
                    <Icon size={19} />
                  </span>
                  <h3 className="mt-3 font-bold text-[#54251F]">{label}</h3>
                  <p className="mt-1 text-xs text-[#8A7B70]">{detail}</p>
                  <p className="mt-3 text-[10px] font-semibold text-[#A17B4D]">गणना लंबित</p>
                </div>
              ))}
            </div>

            <div className="mt-7 grid gap-5 lg:grid-cols-2">
              <div className="rounded-2xl border border-[#E6D5B5] bg-white p-5">
                <h3 className="mb-4 flex items-center gap-2 font-bold text-[#54251F]">
                  <Sunrise size={19} className="text-[#A17B4D]" />
                  सूर्योदय एवं सूर्यास्त
                </h3>
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-xl bg-[#FAF5EB] p-4">
                    <Sunrise size={20} className="text-[#A17B4D]" />
                    <p className="mt-2 text-xs text-[#8A7B70]">सूर्योदय</p>
                    <p className="mt-1 text-sm font-bold text-[#54251F]">गणना लंबित</p>
                  </div>
                  <div className="rounded-xl bg-[#FAF5EB] p-4">
                    <Sunset size={20} className="text-[#A17B4D]" />
                    <p className="mt-2 text-xs text-[#8A7B70]">सूर्यास्त</p>
                    <p className="mt-1 text-sm font-bold text-[#54251F]">गणना लंबित</p>
                  </div>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-3">
                  <div className="rounded-xl border border-[#EEE5D5] p-3">
                    <p className="text-xs text-[#8A7B70]">चंद्रोदय</p>
                    <p className="mt-1 text-sm font-bold text-[#54251F]">गणना लंबित</p>
                  </div>
                  <div className="rounded-xl border border-[#EEE5D5] p-3">
                    <p className="text-xs text-[#8A7B70]">चंद्रास्त</p>
                    <p className="mt-1 text-sm font-bold text-[#54251F]">गणना लंबित</p>
                  </div>
                </div>
              </div>

              <div className="rounded-2xl border border-[#E6D5B5] bg-white p-5">
                <h3 className="mb-4 flex items-center gap-2 font-bold text-[#54251F]">
                  <Timer size={19} className="text-[#A17B4D]" />
                  दैनिक काल
                </h3>
                <div className="space-y-3">
                  {["राहुकाल", "यमगण्ड", "गुलिक काल", "अभिजित मुहूर्त"].map((item) => (
                    <div key={item} className="flex items-center justify-between border-b border-[#EEE5D5] pb-3 last:border-0 last:pb-0">
                      <span className="text-sm font-semibold text-[#54251F]">{item}</span>
                      <span className="text-xs text-[#A17B4D]">गणना लंबित</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="mt-7">
              <PendingPanel
                title="ग्रह एवं नक्षत्र विश्लेषण"
                description="सूर्य से शनि, राहु-केतु, राशि, अंश, ग्रह गति, वक्री स्थिति, युति, दृष्टि, चंद्र राशि, नक्षत्र, चरण और लग्न का वास्तविक खगोलीय विवरण यहाँ प्रदर्शित होगा।"
              />
            </div>

            <div className="mt-7">
              <PendingPanel
                title="दैनिक शुभ एवं अशुभ समय की टाइमलाइन"
                description="प्रत्येक अवधि का वास्तविक आरंभ-अंत, उपयुक्त कार्य, संबंधित पंचांग आधार, शुभ अवधि और अशुभ अवधि यहाँ समयरेखा में दिखाई जाएगी।"
              />
            </div>

            <div className="mt-7">
              <PendingPanel
                title="चयनित श्रेणी का दैनिक मुहूर्त"
                description={`${
                  activeCategory?.label || "सभी श्रेणियों"
                } के लिए लागू नियमों के अनुसार वास्तविक मुहूर्त और उसका ज्योतिषीय आधार यहाँ आएगा।`}
              />
            </div>
          </section>
        )}

        {/* FESTIVAL PUJA MUHURTA */}

        <section className="border-y border-[#D8BD8D]/60 bg-[#F8F1E6]">
          <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
            <SectionHeading
              eyebrow="VRAT · PARVA · PUJA"
              title="व्रत एवं त्योहारों के विशेष पूजा मुहूर्त"
              description="त्योहार-विशेष पूजा विधि और परंपरा के अनुसार निशीथ, प्रहर, मध्याह्न, प्रदोष, संधि पूजा, पुण्य काल, चंद्रोदय और अर्घ्य का समय।"
              icon={Flower2}
            />

            <div className="relative mb-5">
              <Search size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#9A7846]" />
              <input
                type="search"
                value={festivalSearch}
                onChange={(event) => setFestivalSearch(event.target.value)}
                placeholder="त्योहार खोजें..."
                className="w-full rounded-xl border border-[#E6D5B5] bg-white py-3 pl-10 pr-4 text-sm outline-none focus:border-[#8B2F25]"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {filteredFestivals.map(({ name, detail, icon: Icon }) => (
                <div key={name} className="flex items-start gap-3 rounded-xl border border-[#E6D5B5] bg-white p-4">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#F5EDDD] text-[#8B2F25]">
                    <Icon size={19} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <h3 className="text-sm font-bold text-[#54251F]">{name}</h3>
                    <p className="mt-1 text-xs leading-5 text-[#81736A]">{detail}</p>
                    <p className="mt-2 text-[10px] font-bold text-[#A17B4D]">
                      वास्तविक तिथि एवं समय गणना API से आएगा
                    </p>
                  </div>
                </div>
              ))}
            </div>

            {filteredFestivals.length === 0 && (
              <p className="py-6 text-center text-sm text-[#81736A]">
                इस नाम का त्योहार नहीं मिला।
              </p>
            )}

            <div className="mt-6 rounded-xl border border-[#D8BD8D] bg-white/70 p-4">
              <p className="text-xs leading-7 text-[#78675B]">
                त्योहारों की वास्तविक तिथि और विशेष नियम मौजूदा Vrat/Festivals Catalog
                तथा Special Rule Evaluator से लिए जाएँगे। यहाँ दिखाई गई सूची UI में
                अपेक्षित पूजा-श्रेणियों का परिचय है; इसे गणना या उपलब्धता का परिणाम न मानें।
                आवश्यक डेटा न मिलने पर परिणाम लंबित या अधूरा रहेगा।
              </p>
            </div>
          </div>
        </section>

        {/* CALCULATION BASIS */}

        <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <SectionHeading
            eyebrow="CALCULATION METHODOLOGY"
            title="गणना का आधार"
            description="मुहूर्त केवल समय की सूची नहीं होगा। प्रत्येक परिणाम के साथ उसके नियम और गणना का आधार भी प्रदर्शित किया जाएगा।"
            icon={Compass}
          />

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[
              { icon: Telescope, title: "खगोलीय गणना", text: "ग्रहों, चंद्रमा, सूर्य और खगोलीय स्थितियों का चयनित इंजन से विश्लेषण।" },
              { icon: Star, title: "नक्षत्र एवं पंचांग", text: "तिथि, नक्षत्र, योग, करण और उनकी वास्तविक समय सीमाएँ।" },
              { icon: ShieldCheck, title: "कार्य-विशेष नियम", text: "हर संस्कार और कार्य के लिए प्रमाणित गतिविधि-विशिष्ट नियम।" },
              { icon: MapPin, title: "स्थानीय समय", text: "स्थान, अक्षांश, देशांतर, ऊँचाई और समय क्षेत्र के अनुसार गणना।" },
              { icon: Flower2, title: "पर्व परंपरा", text: "व्रत-पर्व की विशेष तिथि, पूजा नियम और स्थानीय परंपरा।" },
              { icon: CheckCircleIcon, title: "गणना सत्यापन", text: "उपलब्ध, अनुपलब्ध, लंबित, अधूरी और त्रुटिपूर्ण गणना की अलग स्थिति।" },
            ].map(({ icon: Icon, title, text }) => (
              <div key={title} className="rounded-xl border border-[#E6D5B5] bg-white p-5">
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#F5EDDD] text-[#8B2F25]">
                  <Icon size={19} />
                </span>
                <h3 className="mt-3 font-bold text-[#54251F]">{title}</h3>
                <p className="mt-2 text-xs leading-6 text-[#81736A]">{text}</p>
              </div>
            ))}
          </div>
        </section>

        {/* FOOTER NOTE */}

        <section className="mx-auto max-w-7xl px-4 pb-12 sm:px-6 lg:px-8">
          <div className="rounded-2xl border border-[#D8BD8D] bg-[#FAF5EB] px-5 py-7 text-center">
            <div className="mb-3 flex items-center justify-center gap-2 text-[#8E6A30]">
              <Sun size={17} />
              <span className="text-xs font-bold tracking-[0.15em]">ASTHAPRAVAH PANCHANG</span>
            </div>
            <HeritageDivider />
            <p className="mx-auto mt-4 max-w-3xl text-xs leading-7 text-[#78675B]">
              शुभ मुहूर्त की गणना चयनित स्थान, स्थानीय समय, पंचांग,
              खगोलीय स्थिति और प्रमाणित नियमों पर आधारित होगी।
              कोई भी समय आवश्यक डेटा और गणना सत्यापन के बिना उपलब्ध घोषित नहीं किया जाएगा।
            </p>
          </div>
        </section>
      </main>
    </>
  );
}

// Additional semantic icon wrappers.
function CheckCircleIcon(props) {
  return <ShieldCheck {...props} />;
}
