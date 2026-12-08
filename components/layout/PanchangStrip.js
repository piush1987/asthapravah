
import { useEffect, useState } from "react";
import Link from "next/link";

import {
  CalendarDays,
  Sparkles,
  ArrowUpRight,
} from "lucide-react";

import {
  getSavedPanchangLocation,
  PANCHANG_LOCATION_EVENT,
} from "../../lib/panchangLocation.js";

export default function PanchangStrip() {
  const [panchangData, setPanchangData] = useState(null);
  const [englishDate, setEnglishDate] = useState("");
  const [hasError, setHasError] = useState(false);
  const [location, setLocation] = useState(null);

  useEffect(() => {
    setLocation(getSavedPanchangLocation());

    function handleLocationChange(event) {
      if (event.detail) {
        setLocation(event.detail);
      } else {
        setLocation(getSavedPanchangLocation());
      }
    }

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

  useEffect(() => {
    if (!location) return undefined;

    let active = true;
    let requestId = 0;

    async function updatePanchang() {
      const currentRequestId = ++requestId;

      try {
        const today = new Intl.DateTimeFormat("en-CA", {
          timeZone: "Asia/Kolkata",
          year: "numeric",
          month: "2-digit",
          day: "2-digit",
        }).format(new Date());

        const params = new URLSearchParams({
          date: today,
          location: JSON.stringify(location),
        });

        const response = await fetch(
          `/api/panchang?${params.toString()}`,
          {
            method: "GET",
          }
        );

        const result = await response.json();

        if (!response.ok) {
          throw new Error(
            result.error || "Panchang calculation failed."
          );
        }

        if (!active || currentRequestId !== requestId) {
          return;
        }

        setPanchangData(result);
        setEnglishDate(result.englishDate || "");
        setHasError(false);
      } catch (error) {
        console.error("Panchang calculation failed:", error);

        if (!active || currentRequestId !== requestId) {
          return;
        }

        setHasError(true);
      }
    }

    updatePanchang();

    const interval = setInterval(
      updatePanchang,
      60 * 1000
    );

    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [location]);

  return (
    <section
      aria-label="हिंदी और अंग्रेज़ी कैलेंडर"
      className="relative z-10 overflow-hidden border-y border-amber-400/30 bg-[#35130F] text-white"
    >
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_12%_50%,rgba(217,119,6,0.18),transparent_42%),radial-gradient(ellipse_at_90%_50%,rgba(180,83,9,0.16),transparent_40%)]" />

      <div className="relative mx-auto flex max-w-7xl flex-col gap-3 px-4 py-3 sm:px-6 lg:min-h-[104px] lg:flex-row lg:items-center lg:justify-between lg:gap-6 lg:px-8">

        {/* LEFT: PANCHANG INFORMATION */}

        <div className="flex min-w-0 items-center gap-3 sm:gap-4">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-amber-300/40 bg-amber-300/10 text-amber-300 sm:h-12 sm:w-12">
            <CalendarDays size={25} strokeWidth={1.8} />
          </div>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-1.5 text-[11px] font-semibold tracking-wide text-amber-200/80 sm:text-xs">
              <span>आज की हिंदी तारीख</span>
              <span className="text-amber-400/60">·</span>
              <span>दैनिक पंचांग</span>
            </div>

            <p
              className="mt-1 text-xl font-extrabold leading-tight text-white sm:text-2xl lg:text-[26px]"
              aria-live="polite"
            >
              {panchangData?.display ||
                (hasError
                  ? "पंचांग उपलब्ध नहीं है"
                  : "पंचांग की गणना हो रही है...")}
            </p>

            <p className="mt-1 text-xs font-medium text-amber-100/75 sm:text-sm">
              {englishDate}
            </p>

            {location && (
              <p className="mt-1 text-[11px] text-amber-200/70">
                <span className="inline-flex items-center gap-1">
                  <span aria-hidden="true">📍</span>
                  {location.displayName}
                </span>
              </p>
            )}
          </div>
        </div>

        {/* RIGHT: NAVIGATION BUTTONS */}

        <nav
          aria-label="साधना मेन्यू"
          className="flex w-full shrink-0 flex-wrap items-center justify-end gap-2 sm:gap-3 lg:ml-auto lg:w-auto"
        >
          <Link
            href="/sadhana/panchang"
            className="group inline-flex min-h-11 items-center gap-2 rounded-xl border border-amber-300/30 bg-white/[0.06] px-3 py-2 text-sm font-bold text-amber-50 transition-all duration-300 hover:border-amber-300/80 hover:bg-amber-300/10 sm:px-4"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-300/10 text-amber-300 transition group-hover:bg-amber-300 group-hover:text-[#35130F]">
              <CalendarDays size={18} />
            </span>

            <span>पंचांग देखें</span>

            <ArrowUpRight
              size={14}
              className="text-amber-300/70 transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
            />
          </Link>

          <Link
            href="/sadhana/jap-mala"
            className="group inline-flex min-h-11 items-center gap-2 rounded-xl border border-amber-300/30 bg-white/[0.06] px-3 py-2 text-sm font-bold text-amber-50 transition-all duration-300 hover:border-amber-300/80 hover:bg-amber-300/10 sm:px-4"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-300/10 text-amber-300 transition group-hover:bg-amber-300 group-hover:text-[#35130F]">
              <Sparkles size={18} />
            </span>

            <span>जाप माला</span>

            <ArrowUpRight
              size={14}
              className="text-amber-300/70 transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
            />
          </Link>
        </nav>
      </div>
    </section>
  );
}
