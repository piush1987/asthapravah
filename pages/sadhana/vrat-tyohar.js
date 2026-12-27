
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import Head from "next/head";
import {
  CalendarDays,
  ChevronDown,
  ChevronUp,
  ChevronLeft,
  ChevronRight,
  Moon,
  Sparkles,
  BookOpen,
  Flower2,
  Info,
  RefreshCw,
  Sunrise,
  MapPin,
} from "lucide-react";
import siteConfig from "../../data/siteConfig";
import {
  getSavedPanchangLocation,
  PANCHANG_LOCATION_EVENT,
} from "../../lib/panchangLocation.js";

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

const DEFAULT_IMAGE = "/images/festivals/festival-default.webp";

const HINDU_MONTHS = [
  "चैत्र", "वैशाख", "ज्येष्ठ", "आषाढ़",
  "श्रावण", "भाद्रपद", "आश्विन", "कार्तिक",
  "मार्गशीर्ष", "पौष", "माघ", "फाल्गुन",
];

const GREGORIAN_MONTHS = [
  "जनवरी", "फ़रवरी", "मार्च", "अप्रैल",
  "मई", "जून", "जुलाई", "अगस्त",
  "सितंबर", "अक्टूबर", "नवंबर", "दिसंबर",
];

const currentDate = new Date();
const currentYear = currentDate.getFullYear();
const currentMonth = currentDate.getMonth();

function getInitialVikramSamvat(date = new Date()) {
  return date.getFullYear() + (date.getMonth() >= 3 ? 57 : 56);
}


function normalizeCategory(value) {
  return String(value ?? "observance")
    .trim()
    .toLowerCase()
    .replace(/[\s_-]+/g, "-");
}

function isVratCategory(item) {
  return normalizeCategory(
    item?.categoryId ?? item?.category,
  ) === "vrat";
}

function isFixedDateObservance(item) {
  const dateBasis = normalizeCategory(item?.dateBasis);

  return [
    "fixed-gregorian-reference",
    "fixed-gregorian",
    "fixed-national-civil-date",
    "national-civil-date",
  ].includes(dateBasis);
}

function formatDate(dateString) {
  if (!dateString) return "तारीख उपलब्ध नहीं";

  const date = new Date(`${dateString}T12:00:00`);

  if (Number.isNaN(date.getTime())) return dateString;

  return new Intl.DateTimeFormat("hi-IN", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  }).format(date);
}

function formatTime(value) {
  if (!value) return "उपलब्ध नहीं";

  if (typeof value === "object") {
    if (value.display) return value.display;
    if (value.time) return value.time;

    value = value.utc ?? value.dateTime ?? value.value;
  }

  if (typeof value !== "string") {
    return "उपलब्ध नहीं";
  }

  const normalized = value.trim();

  if (!normalized) return "उपलब्ध नहीं";

  // पहले से formatted समय को ज्यों का त्यों रखें।
  if (
    /^\d{1,2}:\d{2}(\s*(AM|PM|am|pm))?$/.test(normalized)
  ) {
    return normalized;
  }

  const date = new Date(normalized);

  if (Number.isNaN(date.getTime())) {
    return normalized;
  }

  return new Intl.DateTimeFormat("hi-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
    timeZone: "Asia/Kolkata",
  }).format(date);
}

function getStatusText(status) {
  const labels = {
    verified: "प्रमाणित गणना",
    preliminary: "प्रारंभिक गणना",
    "special-rule-pending": "विशेष नियम सत्यापन लंबित",
    unavailable: "गणना उपलब्ध नहीं",
    "not-available": "गणना उपलब्ध नहीं",
    failed: "गणना विफल",
  };

  return labels[status] || "स्थिति उपलब्ध नहीं";
}

function getCalculationReasonText(reason) {
  const messages = {
    NEXT_DWADASHI_PARANA_WINDOW_VALIDATED:
      "द्वादशी तिथि और पारण का समय पंचांग गणना के अनुसार सत्यापित है।",

    NEXT_DWADASHI_NOT_CONFIRMED:
      "अगले दिन द्वादशी तिथि की पुष्टि नहीं हो सकी है। पारण का निर्णय अभी लंबित है।",

    PARANA_REQUIRED_DATA_NOT_AVAILABLE:
      "पारण का समय निर्धारित करने के लिए आवश्यक पंचांग जानकारी उपलब्ध नहीं है।",

    PARANA_REQUIRES_SEPARATE_PARANA_DATE_VALIDATION:
      "पारण की अलग तारीख और समय का सत्यापन अभी आवश्यक है।",

    "This is a catalog candidate. Final observance validation is still required.":
      "यह व्रत या पर्व पंचांग में दर्ज है। इसकी अंतिम तिथि और विशेष नियमों की पुष्टि अभी बाकी है।",
  };

  return messages[reason] ||
    (reason
      ? "इस व्रत या पर्व की गणना का सत्यापन अभी पूरा नहीं हुआ है।"
      : "");
}

function getStatusClass(status) {
  return status === "verified"
    ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-100"
    : "bg-amber-50 text-amber-700 ring-1 ring-amber-100";
}

function getPanchangValue(value) {
  if (
    value === null ||
    value === undefined ||
    value === ""
  ) {
    return "उपलब्ध नहीं";
  }

  return value;
}

function getCoverageStatusText(status) {
  const normalized = String(status || "").toLowerCase();

  if (["complete", "completed", "full"].includes(normalized)) {
    return "चयनित स्थान के लिए त्योहार डेटा कवरेज पूर्ण है।";
  }

  if (["partial", "incomplete"].includes(normalized)) {
    return "चयनित स्थान के लिए त्योहार डेटा आंशिक है। कुछ स्थानीय त्योहार उपलब्ध नहीं हो सकते।";
  }

  if (
    ["missing", "unavailable", "not-available"].includes(normalized)
  ) {
    return "चयनित स्थान के लिए त्योहार डेटा उपलब्ध नहीं है।";
  }

  return "चयनित स्थान के लिए त्योहार डेटा की पूर्णता की पुष्टि उपलब्ध नहीं है।";
}

function getMissingStateLabel(entry) {
  if (typeof entry === "string") return entry;

  if (entry && typeof entry === "object") {
    return (
      entry.name ||
      entry.stateName ||
      entry.stateCode ||
      entry.label ||
      "राज्य डेटा अधूरा"
    );
  }

  return "राज्य डेटा अधूरा";
}

function SectionEyebrow({ children, centered = false }) {
  return (
    <div className={`flex items-center gap-2 ${centered ? "justify-center" : ""}`}>
      <span className="h-px w-6 bg-[#B28A45]" />
      <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#B28A45]">
        {children}
      </span>
      <span className="h-px w-6 bg-[#B28A45]" />
    </div>
  );
}

function GoldDivider({ className = "" }) {
  return (
    <div className={`flex items-center justify-center gap-2 ${className}`}>
      <span className="h-px w-10 bg-[#E8D7B5]" />
      <span className="h-1.5 w-1.5 rotate-45 bg-[#B28A45]" />
      <span className="h-px w-10 bg-[#E8D7B5]" />
    </div>
  );
}

/* वर्ष का छोटा बटन और महीने चुनने की popup window */
function YearMonthPicker({
  year,
  month,
  onYearChange,
  onMonthChange,
}) {
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef(null);

  useEffect(() => {
    function handleOutsideClick(event) {
      if (
        wrapperRef.current &&
        !wrapperRef.current.contains(event.target)
      ) {
        setOpen(false);
      }
    }

    function handleEscape(event) {
      if (event.key === "Escape") setOpen(false);
    }

    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleEscape);

    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleEscape);
    };
  }, []);

  return (
    <div ref={wrapperRef} className="relative inline-block">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-label={`वर्ष ${year}, महीना चुनें`}
        className="inline-flex h-9 min-w-[72px] items-center justify-center gap-1.5 rounded-xl bg-[#541C2B] px-2.5 text-sm font-bold tracking-wide text-white shadow-sm transition hover:bg-[#35111D] active:scale-95"
      >
        <span>{year}</span>
        <ChevronDown
          size={13}
          className={`transition-transform ${open ? "rotate-180" : ""}`}
        />
      </button>

      {open && (
        <div className="absolute left-0 top-full z-50 mt-2 w-[min(290px,calc(100vw-32px))] rounded-2xl border border-[#F0E5D5] bg-white p-3 shadow-[0_16px_45px_rgba(53,17,29,0.18)]">
          <div className="mb-3 flex items-center justify-between">
            <button
              type="button"
              onClick={() => onYearChange(year - 1)}
              aria-label="पिछला वर्ष"
              className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#F8F2E8] text-[#541C2B] transition hover:bg-[#EFE2D1]"
            >
              <ChevronLeft size={16} />
            </button>

            <span className="text-sm font-bold text-[#541C2B]">
              {year}
            </span>

            <button
              type="button"
              onClick={() => onYearChange(year + 1)}
              aria-label="अगला वर्ष"
              className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#F8F2E8] text-[#541C2B] transition hover:bg-[#EFE2D1]"
            >
              <ChevronRight size={16} />
            </button>
          </div>

          <div className="grid grid-cols-3 gap-2">
            {GREGORIAN_MONTHS.map((name, index) => (
              <button
                key={name}
                type="button"
                onClick={() => {
                  onMonthChange(index);
                  setOpen(false);
                }}
                className={`rounded-lg px-2 py-2 text-xs font-semibold transition active:scale-95 ${
                  month === index
                    ? "bg-[#541C2B] text-white shadow-sm"
                    : "bg-[#FAF6EF] text-[#65564B] hover:bg-[#F0E5D5] hover:text-[#541C2B]"
                }`}
              >
                {name}
              </button>
            ))}
          </div>

          <p className="mt-3 text-center text-[10px] text-[#9A8D80]">
            महीना चुनते ही यह विंडो बंद हो जाएगी
          </p>
        </div>
      )}
    </div>
  );
}

/* छोटे, टेक्स्ट के अनुसार आकार लेने वाले filter buttons */
function CompactOption({ active, onClick, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`inline-flex min-h-8 items-center justify-center rounded-full px-3 py-1.5 text-xs font-semibold transition-all duration-200 active:scale-95 ${
        active
          ? "bg-[#541C2B] text-white shadow-sm shadow-[#541C2B]/15"
          : "bg-[#F7F2EA] text-[#65564B] hover:bg-[#EFE3D3] hover:text-[#541C2B]"
      }`}
    >
      {children}
    </button>
  );
}

function FilterGroup({ label, children }) {
  return (
    <div className="min-w-0">
      <div className="mb-2 text-[11px] font-bold text-[#8A7B6E]">
        {label}
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        {children}
      </div>
    </div>
  );
}

function CompactSelect({ label, value, onChange, children }) {
  return (
    <label className="inline-flex items-center gap-2">
      <span className="text-[11px] font-semibold text-[#81766B]">
        {label}
      </span>
      <select
        value={value}
        onChange={onChange}
        className="h-9 max-w-full rounded-xl border border-[#E9DFCE] bg-white px-2.5 text-xs font-semibold text-[#541C2B] outline-none transition focus:border-[#B28A45] focus:ring-2 focus:ring-[#E8D7B5]/40"
      >
        {children}
      </select>
    </label>
  );
}

function PanchangChip({ label, value, icon: Icon }) {
  return (
    <div className="rounded-xl bg-[#FAF7F1] px-3 py-2.5">
      <div className="flex items-center gap-1.5 text-[10px] font-semibold text-[#8A7B6E]">
        {Icon ? <Icon size={12} className="text-[#B95B24]" /> : null}
        {label}
      </div>
      <div className="mt-1 text-sm font-semibold leading-5 text-[#332820]">
        {getPanchangValue(value)}
      </div>
    </div>
  );
}

function DetailList({ title, items, icon: Icon }) {
  if (!Array.isArray(items) || items.length === 0) {
    return null;
  }

  return (
    <section className="mt-5">
      <h4 className="mb-2 flex items-center gap-2 text-sm font-bold text-[#541C2B]">
        {Icon ? <Icon size={16} className="text-[#B95B24]" /> : null}
        {title}
      </h4>

      <ol className="space-y-2 pl-5 text-sm leading-7 text-[#665D54]">
        {items.map((item, index) => (
          <li key={`${title}-${index}`} className="list-decimal">
            {item}
          </li>
        ))}
      </ol>
    </section>
  );
}

/*
 * Localized text को Hindi में पढ़ें।
 * यदि Hindi उपलब्ध नहीं है तो English fallback लें।
 */
function getHindiDetailValue(value) {
  if (typeof value === "string") {
    return value.trim();
  }

  if (!value || typeof value !== "object") {
    return "";
  }

  if (
    typeof value.hi === "string" &&
    value.hi.trim()
  ) {
    return value.hi.trim();
  }

  if (
    typeof value.en === "string" &&
    value.en.trim()
  ) {
    return value.en.trim();
  }

  return "";
}

/*
 * Localized list को Hindi में पढ़ें।
 */
function getHindiDetailList(value) {
  let source = value;

  if (
    source &&
    typeof source === "object" &&
    !Array.isArray(source)
  ) {
    source = source.hi ?? source.en;
  }

  if (typeof source === "string") {
    return source.trim() ? [source.trim()] : [];
  }

  if (!Array.isArray(source)) {
    return [];
  }

  return source.filter(
    (entry) =>
      typeof entry === "string" &&
      entry.trim().length > 0,
  ).map((entry) => entry.trim());
}

/*
 * कई संभावित sources में से पहला non-empty text चुनें।
 */
function getFirstHindiDetailValue(...values) {
  for (const value of values) {
    const result = getHindiDetailValue(value);

    if (result) {
      return result;
    }
  }

  return "";
}

/*
 * कई संभावित sources में से पहली non-empty list चुनें।
 * खाली Array को valid data मानकर fallback बंद नहीं करेंगे।
 */
function getFirstHindiDetailList(...values) {
  for (const value of values) {
    const result = getHindiDetailList(value);

    if (result.length > 0) {
      return result;
    }
  }

  return [];
}

function ObservanceCard({ item, expanded, onToggle }) {
  const fallbackImage =
    item.imageFallback ||
    item.fallbackImage ||
    DEFAULT_IMAGE;

  const primaryImage =
    item.image ||
    item.image_url ||
    fallbackImage;

  const [imageFailed, setImageFailed] = useState(false);
  const [imageSrc, setImageSrc] = useState(primaryImage);

  useEffect(() => {
    setImageSrc(primaryImage);
    setImageFailed(false);
  }, [item.id, primaryImage]);

  function handleImageError() {
    if (imageSrc !== fallbackImage) {
      setImageSrc(fallbackImage);
      return;
    }

    setImageFailed(true);
  }

  const showImage = Boolean(imageSrc) && !imageFailed;

  /*
   * API flattened fields और details दोनों को support करें।
   * Empty flattened arrays होने पर details से data लिया जाएगा।
   */
  const details = item.details || {};

  const importance = getFirstHindiDetailValue(
    item.importance,
    details.importance,
    item.significance,
  );

  const story = getFirstHindiDetailValue(
    item.story,
    details.story,
  );

  const pujaMaterials = getFirstHindiDetailList(
    item.pujaMaterials,
    details.pujaMaterials,
  );

  const pujaVidhi = getFirstHindiDetailList(
    item.pujaVidhi,
    details.pujaVidhi,
  );

  const vratRules = getFirstHindiDetailList(
    item.vratRules,
    details.vratRules,
  );

  const mantra = getFirstHindiDetailList(
    item.mantra,
    details.mantra,
  );

  const traditions = getFirstHindiDetailList(
    item.traditions,
    details.traditions,
  );

  const whatToDo = getFirstHindiDetailList(
    item.whatToDo,
    details.whatToDo,
  );

  return (
    <article className="group overflow-hidden rounded-2xl border border-[#EFE6D9] bg-white shadow-[0_5px_22px_rgba(67,42,26,0.045)] transition duration-300 hover:-translate-y-0.5 hover:shadow-[0_12px_32px_rgba(67,42,26,0.09)]">
      <div className="grid grid-cols-1 sm:grid-cols-[190px_minmax(0,1fr)]">
        <div className="relative flex min-h-[185px] items-center justify-center overflow-hidden bg-gradient-to-br from-[#F8F0E4] to-[#F1E4D1] sm:min-h-full">
          {showImage ? (
            <img
              src={imageSrc}
              alt={item.imageAlt || item.title}
              className="absolute inset-0 h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]"
              loading="lazy"
              onError={handleImageError}
            />
          ) : (
            <div className="flex min-h-[185px] w-full flex-col items-center justify-center gap-3 px-3 text-center text-[#8C4326]">
              <span className="flex h-20 w-20 items-center justify-center rounded-full border border-[#E4D1B2] bg-white/70 text-5xl shadow-sm">
                {item.symbol || "ॐ"}
              </span>

              <span className="text-xs font-semibold text-[#81766B]">
                {item.title}
              </span>
            </div>
          )}
        </div>

        <div className="p-4 sm:p-5">
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-[#F8F0E5] px-3 py-1 text-[11px] font-bold text-[#7B3B25]">
              {item.categoryLabel ||
                (isVratCategory(item) ? "व्रत" : "पर्व")}
            </span>

            <span
              className={`rounded-full px-3 py-1 text-[10px] font-semibold ${getStatusClass(item.calculationStatus)}`}
            >
              {item.calculationStatusLabel ||
                getStatusText(item.calculationStatus)}
            </span>
          </div>

          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <h3 className="text-xl font-bold leading-snug text-[#541C2B]">
                {item.title}
              </h3>

              {item.subtitle ? (
                <p className="mt-1 text-sm font-medium text-[#B95B24]">
                  {item.subtitle}
                </p>
              ) : null}
            </div>

            <div className="shrink-0 rounded-xl bg-[#FAF6EF] px-3 py-2 text-left sm:text-right">
              <div className="text-[10px] font-semibold text-[#81766B]">
                {item.weekday || "वार"}
              </div>

              <div className="mt-1 text-sm font-bold text-[#332820]">
                {formatDate(item.date)}
              </div>
            </div>
          </div>

{item.calculationReason ? (
  <div className="mt-3 rounded-xl bg-[#FAF6EF] px-3 py-2.5 text-xs leading-6 text-[#66564A]">
    <span className="font-bold text-[#541C2B]">
      गणना संबंधी सूचना:
    </span>
    <span className="ml-1">
      {getCalculationReasonText(item.calculationReason)}
    </span>
  </div>
) : null}
          {item.description ? (
            <p className="mt-3 text-sm leading-7 text-[#665D54]">
              {item.description}
            </p>
          ) : null}

          <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
            <PanchangChip
              label="हिंदू मास"
              value={item.month}
            />

            <PanchangChip
              label="पक्ष"
              value={item.paksha}
              icon={Moon}
            />

            <PanchangChip
              label="तिथि"
              value={item.tithi}
              icon={CalendarDays}
            />

            <PanchangChip
              label="विक्रम संवत"
              value={
                item.vikramSamvat
                  ? `विक्रम संवत ${item.vikramSamvat}`
                  : null
              }
            />

            <PanchangChip
              label="सूर्योदय"
              value={formatTime(item.sunrise)}
              icon={Sunrise}
            />

            <PanchangChip
              label="चंद्र उदय"
              value={formatTime(item.moonrise)}
              icon={Moon}
            />
          </div>

          <button
            type="button"
            onClick={onToggle}
            aria-expanded={expanded}
            className="mt-4 flex w-full items-center justify-between rounded-xl bg-[#F8F3EB] px-4 py-3 text-sm font-bold text-[#541C2B] transition hover:bg-[#F0E5D5]"
          >
            <span>
              {expanded
                ? "विवरण बंद करें"
                : "पूजा-विधि और पूरा विवरण देखें"}
            </span>

            {expanded
              ? <ChevronUp size={18} />
              : <ChevronDown size={18} />}
          </button>

          {expanded ? (
            <div className="mt-4 border-t border-[#EFE6D9] pt-4">
              {importance ? (
                <section>
                  <h4 className="flex items-center gap-2 text-sm font-bold text-[#541C2B]">
                    <Sparkles
                      size={16}
                      className="text-[#B28A45]"
                    />
                    धार्मिक महत्व
                  </h4>

                  <p className="mt-2 text-sm leading-7 text-[#665D54]">
                    {importance}
                  </p>
                </section>
              ) : null}

              {story ? (
                <section className="mt-5">
                  <h4 className="flex items-center gap-2 text-sm font-bold text-[#541C2B]">
                    <BookOpen
                      size={16}
                      className="text-[#B95B24]"
                    />
                    धार्मिक कथा
                  </h4>

                  <p className="mt-2 text-sm leading-7 text-[#665D54]">
                    {story}
                  </p>
                </section>
              ) : null}

              <DetailList
                title="क्या करें — विशेष निर्देश"
                items={whatToDo}
                icon={Flower2}
              />

              <DetailList
                title="पूजा सामग्री"
                items={pujaMaterials}
                icon={Flower2}
              />

              <DetailList
                title="पूजा-विधि"
                items={pujaVidhi}
                icon={BookOpen}
              />

              <DetailList
                title="व्रत के नियम"
                items={vratRules}
                icon={Info}
              />

              <DetailList
                title="मंत्र"
                items={mantra}
                icon={Sparkles}
              />

              <DetailList
                title="परंपराएँ एवं रीति-रिवाज"
                items={traditions}
                icon={Flower2}
              />

              <section className="mt-5 rounded-xl bg-[#FAF7F0] p-4">
                <h4 className="text-sm font-bold text-[#541C2B]">
                  तिथि का समय
                </h4>

                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <div>
                    <div className="text-xs text-[#81766B]">
                      तिथि प्रारंभ
                    </div>

                    <div className="mt-1 text-sm font-semibold text-[#332820]">
                      {formatTime(item.tithiStart)}
                    </div>
                  </div>

                  <div>
                    <div className="text-xs text-[#81766B]">
                      तिथि समाप्ति
                    </div>

                    <div className="mt-1 text-sm font-semibold text-[#332820]">
                      {formatTime(item.tithiEnd)}
                    </div>
                  </div>
                </div>

                <p className="mt-3 text-xs leading-6 text-[#81766B]">
                  {item.tithiBoundaryStatus === "end-available-start-unavailable"
                    ? "इंजन से अगली तिथि-सीमा मिली है। तिथि प्रारंभ का समय उपलब्ध डेटा से प्रमाणित नहीं हुआ है।"
                    : "तिथि की दोनों सीमाएँ उपलब्ध डेटा से प्रमाणित नहीं हुई हैं।"}
                </p>
              </section>

              {Array.isArray(item.specialRuleRequired) &&
              item.specialRuleRequired.length > 0 ? (
                <section className="mt-4 rounded-xl bg-amber-50 p-4 ring-1 ring-amber-100">
                  <h4 className="text-sm font-bold text-amber-900">
                    विशेष नियम जिनकी पुष्टि आवश्यक है
                  </h4>

                  <ul className="mt-2 space-y-1 text-sm leading-6 text-amber-900/90">
                    {item.specialRuleRequired.map((rule, index) => (
                      <li key={`${item.id}-special-${index}`}>
                        • {rule}
                      </li>
                    ))}
                  </ul>
                </section>
              ) : null}

              {item.specialMuhurta ? (
                <section className="mt-4 rounded-xl bg-[#F8F2E8] p-4">
                  <h4 className="text-sm font-bold text-[#541C2B]">
                    विशेष मुहूर्त
                  </h4>

                  <p className="mt-2 text-sm leading-6 text-[#665D54]">
                    {item.specialMuhurta}
                  </p>
                </section>
              ) : null}


            </div>
          ) : null}
        </div>
      </div>
    </article>
  );
}

export default function VratTyoharPage() {
  const [calendar, setCalendar] = useState("gregorian");
  const [year, setYear] = useState(currentYear);
  const [month, setMonth] = useState(currentMonth);

  const [hinduMonthIndex, setHinduMonthIndex] = useState(8);
  const [vikramSamvat, setVikramSamvat] = useState(
    getInitialVikramSamvat(),
  );

  const [isAdhikMaas, setIsAdhikMaas] = useState("any");
  const [monthSystem, setMonthSystem] = useState("purnimanta");

  const [items, setItems] = useState([]);
  const [range, setRange] = useState(null);
  const [locationName, setLocationName] = useState("");
  const [warnings, setWarnings] = useState([]);
  const [summary, setSummary] = useState(null);

  const [panchangLocation, setPanchangLocation] = useState(null);
  const [locationReady, setLocationReady] = useState(false);

  const [coverageStatus, setCoverageStatus] = useState(null);
  const [missingStateData, setMissingStateData] = useState([]);

  const [pakshaFilter, setPakshaFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [expandedKey, setExpandedKey] = useState(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const requestSequenceRef = useRef(0);

  /*
   * Panchang Location को उसी shared location storage से पढ़ें
   * जिसे Panchang page और PanchangStrip उपयोग करते हैं।
   *
   * Location बदलने पर PANCHANG_LOCATION_EVENT के माध्यम से
   * यह पेज अपने आप नया डेटा लोड करेगा।
   */
  useEffect(() => {
    function syncPanchangLocation() {
      const savedLocation = getSavedPanchangLocation();

      setPanchangLocation(savedLocation);
      setLocationReady(true);
    }

    syncPanchangLocation();

    window.addEventListener(
      PANCHANG_LOCATION_EVENT,
      syncPanchangLocation,
    );

    return () => {
      window.removeEventListener(
        PANCHANG_LOCATION_EVENT,
        syncPanchangLocation,
      );
    };
  }, []);

  const loadObservances = useCallback(async () => {
    if (!locationReady || !panchangLocation) return;

    const requestId = ++requestSequenceRef.current;

    setLoading(true);
    setError("");
    setWarnings([]);
    setExpandedKey(null);

    try {
      const params = new URLSearchParams({
        calendar,
        monthSystem,
      });

      params.set(
        "location",
        JSON.stringify(panchangLocation),
      );

      if (calendar === "gregorian") {
        params.set("year", String(year));
        params.set("month", String(month));
      } else {
        params.set(
          "monthIndex",
          String(hinduMonthIndex),
        );

        params.set(
          "vikramSamvat",
          String(vikramSamvat),
        );

        if (isAdhikMaas !== "any") {
          params.set("isAdhikMaas", isAdhikMaas);
        }
      }

      const response = await fetch(
        `/api/vrat-festivals?${params.toString()}`,
      );

      const data = await response.json();

      /*
       * नया request शुरू हो चुका हो तो पुराने response को
       * UI state बदलने की अनुमति नहीं मिलेगी।
       */
      if (requestId !== requestSequenceRef.current) {
        return;
      }

      if (!response.ok || !data.success) {
        throw new Error(
          data.error ||
          "व्रत-पर्व डेटा प्राप्त नहीं हुआ।",
        );
      }

      setItems(
        Array.isArray(data.items)
          ? data.items
          : [],
      );

      setRange(data.range || null);
      setLocationName(data.location?.name || "");

      setWarnings(
        Array.isArray(data.warnings)
          ? data.warnings
          : [],
      );

      setSummary(data.summary || null);

      const coverage = data.coverage || null;

      setCoverageStatus(
        data.coverageStatus ||
        coverage?.status ||
        null,
      );

      setMissingStateData(
        Array.isArray(data.missingStateData)
          ? data.missingStateData
          : Array.isArray(coverage?.missingStateData)
            ? coverage.missingStateData
            : [],
      );
    } catch (requestError) {
      if (requestId !== requestSequenceRef.current) {
        return;
      }

      setItems([]);
      setRange(null);
      setSummary(null);
      setCoverageStatus(null);
      setMissingStateData([]);

      setError(
        requestError?.message ||
        "डेटा लोड करते समय समस्या आई।",
      );
    } finally {
      if (requestId === requestSequenceRef.current) {
        setLoading(false);
      }
    }
  }, [
    calendar,
    monthSystem,
    year,
    month,
    hinduMonthIndex,
    vikramSamvat,
    isAdhikMaas,
    panchangLocation,
    locationReady,
  ]);

  useEffect(() => {
  if (!locationReady || !panchangLocation) {
    requestSequenceRef.current += 1;
    setLoading(false);
    setItems([]);
    setRange(null);
    setSummary(null);
    return;
  }

  loadObservances();
}, [
  loadObservances,
  locationReady,
  panchangLocation,
]);

  /*
   * Component unmount होने पर पुराने requests invalidate करें।
   */
  useEffect(() => {
    return () => {
      requestSequenceRef.current += 1;
    };
  }, []);

  /*
   * Category normalization:
   * Catalog में vrat, parva, jayanti, sankranti,
   * regional, seasonal, national आदि categories हैं।
   *
   * UI का "पर्व" filter सभी non-vrat categories दिखाएगा।
   */
  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      const isDateBased = isFixedDateObservance(item);

      if (
        !isDateBased &&
        pakshaFilter !== "all" &&
        item.paksha !== pakshaFilter
      ) {
        return false;
      }

      if (
        categoryFilter === "vrat" &&
        !isVratCategory(item)
      ) {
        return false;
      }

      if (
        categoryFilter === "festival" &&
        isVratCategory(item)
      ) {
        return false;
      }

      return true;
    });
  }, [
    items,
    pakshaFilter,
    categoryFilter,
  ]);

  const pageTitle =
    siteConfig?.site?.name ||
    siteConfig?.name ||
    "आस्था प्रवाह";

  const selectedMonthLabel =
    calendar === "gregorian"
      ? `${GREGORIAN_MONTHS[month]} ${year}`
      : `${HINDU_MONTHS[hinduMonthIndex]} • विक्रम संवत ${vikramSamvat}`;

  const hasCoverageInformation =
    Boolean(coverageStatus) ||
    missingStateData.length > 0;

  return (
    <>
      <Head>
        <title>व्रत एवं त्योहार | {pageTitle}</title>
        <meta
          name="description"
          content="हिंदू पंचांग के अनुसार व्रत, त्योहार, तिथि, पूजा-विधि और धार्मिक महत्व की जानकारी।"
        />
      </Head>

      <main className="min-h-screen bg-[#FFFCF7] pb-16 text-[#332820]">
        {/* Premium hero */}
        <header className="relative isolate overflow-hidden bg-gradient-to-br from-[#35111D] via-[#541C2B] to-[#783B32]">
          <div className="pointer-events-none absolute -right-24 -top-28 h-80 w-80 rounded-full border border-white/10" />
          <div className="pointer-events-none absolute -right-12 -top-16 h-56 w-56 rounded-full border border-white/10" />
          <div className="pointer-events-none absolute -bottom-36 -left-20 h-72 w-72 rounded-full bg-[#B28A45]/10 blur-3xl" />

          <div className="relative mx-auto max-w-6xl px-4 pb-11 pt-10 sm:pb-14 sm:pt-14">
            <div className="text-center">
              <SectionEyebrow centered>
                सनातन परंपरा · धर्म · आस्था
              </SectionEyebrow>

              <div className="mx-auto mt-5 flex h-14 w-14 items-center justify-center rounded-2xl border border-[#E8D7B5]/40 bg-white/10 text-3xl text-[#F3DCA9] shadow-lg backdrop-blur">
                ॐ
              </div>

              <h1 className="mt-5 text-3xl font-bold tracking-tight text-white sm:text-4xl">
                व्रत एवं त्योहार
              </h1>

              <GoldDivider className="mt-4" />

              <p className="mx-auto mt-4 max-w-2xl text-sm leading-7 text-white/75 sm:text-base">
                हिंदू पंचांग के अनुसार व्रत-पर्व की तिथि, धार्मिक महत्व,
                पूजा-विधि और आवश्यक नियमों की विस्तृत जानकारी।
              </p>
            </div>
          </div>
        </header>

        <div className="mx-auto max-w-6xl px-4">
          {/* Compact calendar controls */}
          <section className="relative z-10 -mt-5 rounded-2xl border border-[#F0E7DA] bg-white p-4 shadow-[0_12px_35px_rgba(53,17,29,0.07)] sm:p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 text-sm font-bold text-[#541C2B]">
                  <CalendarDays size={17} className="text-[#B95B24]" />
                  पंचांग चयन
                </div>
                <p className="mt-1 text-xs text-[#8A7B6E]">
                  कैलेंडर और गणना पद्धति चुनें
                </p>
              </div>

              {calendar === "gregorian" ? (
                <YearMonthPicker
                  year={year}
                  month={month}
                  onYearChange={setYear}
                  onMonthChange={setMonth}
                />
              ) : (
                <span className="rounded-xl bg-[#F8F2E8] px-3 py-2 text-xs font-bold text-[#541C2B]">
                  हिंदू पंचांग
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-start gap-x-8 gap-y-4">
              <FilterGroup label="कैलेंडर">
                <CompactOption
                  active={calendar === "gregorian"}
                  onClick={() => setCalendar("gregorian")}
                >
                  ग्रेगोरियन
                </CompactOption>

                <CompactOption
                  active={calendar === "hindu"}
                  onClick={() => setCalendar("hindu")}
                >
                  हिंदू मास
                </CompactOption>
              </FilterGroup>

              <FilterGroup label="मास पद्धति">
                <CompactOption
                  active={monthSystem === "purnimanta"}
                  onClick={() => setMonthSystem("purnimanta")}
                >
                  पूर्णिमांत
                </CompactOption>

                <CompactOption
                  active={monthSystem === "amanta"}
                  onClick={() => setMonthSystem("amanta")}
                >
                  अमांत
                </CompactOption>
              </FilterGroup>
            </div>

            {calendar === "hindu" ? (
              <div className="mt-4 flex flex-wrap items-end gap-3 border-t border-[#F0E9DF] pt-4">
                <CompactSelect
                  label="हिंदू मास"
                  value={hinduMonthIndex}
                  onChange={(event) =>
                    setHinduMonthIndex(
                      Number(event.target.value),
                    )
                  }
                >
                  {HINDU_MONTHS.map((name, index) => (
                    <option key={name} value={index}>
                      {name}
                    </option>
                  ))}
                </CompactSelect>

                <label className="inline-flex items-center gap-2">
                  <span className="text-[11px] font-semibold text-[#81766B]">
                    विक्रम संवत
                  </span>

                  <input
                    type="number"
                    min="1900"
                    max="2200"
                    value={vikramSamvat}
                    onChange={(event) =>
                      setVikramSamvat(
                        Number(event.target.value),
                      )
                    }
                    className="h-9 w-24 rounded-xl border border-[#E9DFCE] bg-white px-2.5 text-xs font-semibold text-[#541C2B] outline-none focus:border-[#B28A45]"
                  />
                </label>

                <CompactSelect
                  label="अधिक मास"
                  value={isAdhikMaas}
                  onChange={(event) =>
                    setIsAdhikMaas(event.target.value)
                  }
                >
                  <option value="any">सभी मास</option>
                  <option value="true">अधिक मास</option>
                  <option value="false">सामान्य मास</option>
                </CompactSelect>
              </div>
            ) : null}

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#F0E9DF] pt-4">
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#B28A45]">
                  चयनित अवधि
                </div>

                <div className="mt-1 text-sm font-bold text-[#541C2B]">
                  {selectedMonthLabel}
                </div>
              </div>

              <button
                type="button"
                onClick={loadObservances}
                disabled={
                  loading ||
                  !locationReady ||
                  !panchangLocation
                }
                className="inline-flex h-9 items-center gap-2 rounded-xl bg-[#541C2B] px-4 text-xs font-bold text-white shadow-sm transition hover:bg-[#35111D] active:scale-95 disabled:opacity-50"
              >
                <RefreshCw
                  size={14}
                  className={loading ? "animate-spin" : ""}
                />
                {loading ? "गणना जारी..." : "व्रत-पर्व देखें"}
              </button>
            </div>
          </section>

          {range ? (
            <section className="mt-4 rounded-2xl border border-[#F0E7DA] bg-gradient-to-r from-[#FBF5EB] to-[#FFFDF9] p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-bold text-[#541C2B]">
                    {selectedMonthLabel}
                  </div>

                  <div className="mt-1 text-xs text-[#81766B]">
                    {range.from && range.to
                      ? `${formatDate(range.from)} से ${formatDate(range.to)}`
                      : "इस चयन के लिए मास-सीमा उपलब्ध नहीं हुई।"}
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  <span className="rounded-full bg-white px-3 py-2 text-xs font-semibold text-[#66564A] shadow-sm">
                    {summary?.dayCount || 0} दिन
                  </span>

                  <span className="rounded-full bg-white px-3 py-2 text-xs font-semibold text-[#66564A] shadow-sm">
                    {summary?.observanceCount || 0} व्रत-पर्व
                  </span>
                </div>
              </div>
            </section>
          ) : null}

          {/* Compact result filters */}
          <section className="mt-6 rounded-2xl border border-[#F0E7DA] bg-white p-4 shadow-[0_5px_22px_rgba(67,42,26,0.035)] sm:p-5">
            <div className="mb-4 flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#F8F0E5] text-[#8C4326]">
                <Moon size={16} />
              </div>

              <div>
                <h2 className="text-sm font-bold text-[#541C2B]">
                  व्रत-पर्व फ़िल्टर
                </h2>

                <p className="text-[11px] text-[#8A7B6E]">
                  सूची को अपनी आवश्यकता के अनुसार छाँटें
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-start gap-x-10 gap-y-4">
              <FilterGroup label="पक्ष">
                <CompactOption
                  active={pakshaFilter === "all"}
                  onClick={() => setPakshaFilter("all")}
                >
                  सभी
                </CompactOption>

                <CompactOption
                  active={pakshaFilter === "शुक्ल पक्ष"}
                  onClick={() => setPakshaFilter("शुक्ल पक्ष")}
                >
                  शुक्ल पक्ष
                </CompactOption>

                <CompactOption
                  active={pakshaFilter === "कृष्ण पक्ष"}
                  onClick={() => setPakshaFilter("कृष्ण पक्ष")}
                >
                  कृष्ण पक्ष
                </CompactOption>
              </FilterGroup>

              <FilterGroup label="श्रेणी">
                <CompactOption
                  active={categoryFilter === "all"}
                  onClick={() => setCategoryFilter("all")}
                >
                  सभी
                </CompactOption>

                <CompactOption
                  active={categoryFilter === "vrat"}
                  onClick={() => setCategoryFilter("vrat")}
                >
                  व्रत
                </CompactOption>

                <CompactOption
                  active={categoryFilter === "festival"}
                  onClick={() => setCategoryFilter("festival")}
                >
                  पर्व
                </CompactOption>
              </FilterGroup>
            </div>

            {(pakshaFilter !== "all" ||
              categoryFilter !== "all") ? (
              <div className="mt-4 border-t border-[#F0E9DF] pt-3">
                <button
                  type="button"
                  onClick={() => {
                    setPakshaFilter("all");
                    setCategoryFilter("all");
                  }}
                  className="text-xs font-semibold text-[#9A5635] transition hover:text-[#541C2B]"
                >
                  फ़िल्टर हटाएँ ×
                </button>
              </div>
            ) : null}
          </section>

          {locationName ? (
            <p className="mt-4 flex flex-wrap items-center gap-2 text-xs text-[#81766B]">
              <MapPin size={13} className="text-[#B95B24]" />

              <span className="font-semibold text-[#66564A]">
                गणना स्थान:
              </span>

              {locationName}

              <span className="text-[#B28A45]">·</span>

              समय क्षेत्र:
              {panchangLocation?.timezone || "Asia/Kolkata"}
            </p>
          ) : null}

          {warnings.length > 0 ? (
            <section className="mt-4 rounded-2xl bg-amber-50 p-4 ring-1 ring-amber-100">
              <h3 className="flex items-center gap-2 text-sm font-bold text-amber-900">
                <Info size={16} />
                गणना संबंधी सूचना
              </h3>

              <ul className="mt-2 space-y-1 text-xs leading-6 text-amber-900/90">
                {warnings.slice(0, 8).map((warning, index) => (
                  <li key={`warning-${index}`}>
                    • {
                      typeof warning === "string"
                        ? warning
                        : warning.message ||
                          warning.description ||
                          "गणना संबंधी सूचना उपलब्ध है।"
                    }
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {hasCoverageInformation ? (
            <section className="mt-4 rounded-2xl border border-[#F0E7DA] bg-white p-4">
              <h3 className="flex items-center gap-2 text-sm font-bold text-[#541C2B]">
                <Info size={16} />
                त्योहार डेटा कवरेज
              </h3>

              <p className="mt-2 text-xs leading-6 text-[#81766B]">
                {getCoverageStatusText(coverageStatus)}
              </p>

              {missingStateData.length > 0 ? (
                <ul className="mt-2 space-y-1 text-xs leading-6 text-[#81766B]">
                  {missingStateData.map((entry, index) => (
                    <li key={`missing-state-${index}`}>
                      • {getMissingStateLabel(entry)}
                    </li>
                  ))}
                </ul>
              ) : null}
            </section>
          ) : null}

          {error ? (
            <div className="mt-6 rounded-xl border border-red-100 bg-red-50 p-4 text-sm text-red-800">
              {error}
            </div>
          ) : null}

          {loading ? (
            <div className="flex min-h-52 flex-col items-center justify-center gap-3 text-[#8C4326]">
              <RefreshCw size={26} className="animate-spin" />

              <p className="text-sm font-semibold">
                चुने हुए मास का पंचांग और व्रत-पर्व निकाले जा रहे हैं...
              </p>
            </div>
          ) : filteredItems.length > 0 ? (
            <section className="mt-8">
              <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
                <div>
                  <SectionEyebrow>
                    धार्मिक तिथियाँ
                  </SectionEyebrow>

                  <h2 className="mt-2 text-2xl font-bold text-[#541C2B]">
                    इस मास के व्रत एवं त्योहार
                  </h2>
                </div>

                <span className="rounded-full bg-[#F8F2E8] px-3 py-1.5 text-xs font-semibold text-[#66564A]">
                  {filteredItems.length} परिणाम
                </span>
              </div>

              <div className="space-y-5">
                {filteredItems.map((item) => (
                  <ObservanceCard
                    key={item.id}
                    item={item}
                    expanded={expandedKey === item.id}
                    onToggle={() =>
                      setExpandedKey((current) =>
                        current === item.id
                          ? null
                          : item.id,
                      )
                    }
                  />
                ))}
              </div>
            </section>
          ) : !loading && !error ? (
            <section className="mt-8 rounded-2xl border border-dashed border-[#DCC9A8] bg-white px-5 py-12 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#F8F2E8] text-3xl text-[#8C4326]">
                ॐ
              </div>

              <h2 className="mt-4 text-lg font-bold text-[#541C2B]">
                इस चयन में कोई व्रत-पर्व नहीं मिला
              </h2>

              <p className="mx-auto mt-2 max-w-md text-sm leading-7 text-[#81766B]">
                चुने हुए मास में उपलब्ध नियमों से कोई व्रत-पर्व मेल नहीं खाया।
                दूसरा मास या फ़िल्टर चुनकर देखें।
              </p>
            </section>
          ) : null}

          <section className="mt-8 rounded-2xl border border-[#EFE5D7] bg-gradient-to-r from-[#FAF5EC] to-[#FFFDF9] p-4 sm:p-5">
            <div className="flex items-start gap-3">
              <Info
                className="mt-0.5 shrink-0 text-[#8C4326]"
                size={17}
              />

              <div>
                <h3 className="text-sm font-bold text-[#541C2B]">
                  पंचांग एवं व्रत-निर्णय संबंधी सूचना
                </h3>

                <p className="mt-2 text-xs leading-6 text-[#81766B]">
                  धार्मिक व्रतों की वास्तविक observance date कई बार केवल सूर्योदय
                  की तिथि से तय नहीं होती। एकादशी, प्रदोष, शिवरात्रि, जन्माष्टमी,
                  संकष्टी और अन्य विशेष व्रतों में संबंधित मुहूर्त, तिथि-व्याप्ति,
                  भद्रा, चंद्रोदय या पारण नियमों की पुष्टि आवश्यक हो सकती है।
                  इसलिए अपुष्ट गणना को प्रमाणित मुहूर्त न मानें।
                </p>
              </div>
            </div>
          </section>
        </div>
      </main>
    </>
  );
}
