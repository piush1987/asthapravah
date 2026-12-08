import { useState } from "react";
import Head from "next/head";
import Image from "next/image";
import Link from "next/link";
import sadhanaConfig from "../data/sadhanaConfig";
import {
  ArrowUpRight,
  ArrowRight,
  CalendarDays,
  Clock3,
  Sparkles,
  Sun,
} from "lucide-react";

// ======================================================
// SANATAN PANCHANG - PAGE DATA
// सभी इमेज public/images/sanatan-panchang/ में रखें
// ======================================================

const iconMap = {
  "dainik-panchang": Sun,
  "hindu-calendar": CalendarDays,
  "vrat-tyohar": Sparkles,
  "shubh-muhurat": Clock3,
  "janam-kundali": Sun,
  "kundali-milan": Sparkles
};

const panchangCards = sadhanaConfig.cards
  .filter((card) => card.enabled)
  .sort((a, b) => a.displayOrder - b.displayOrder)
  .map((card) => ({
    ...card,
    icon: iconMap[card.id] || Sparkles
  }));

// ======================================================
// PANCHANG CARD
// ======================================================


function PanchangCard({ card }) {
  const Icon = card.icon;
  const [imageFailed, setImageFailed] = useState(false);

  const hasImage =
    typeof card.image === "string" &&
    card.image.trim() !== "" &&
    !imageFailed;

  const content = (
    <>
      {/* Image */}
      <div className="relative aspect-[16/10] overflow-hidden bg-[#F4E9D8]">

        {hasImage ? (
          <img
            src={card.image}
            alt={card.title || "AsthaPravah"}
            loading="lazy"
            decoding="async"
            className={`absolute inset-0 h-full w-full object-cover transition-transform duration-700 ease-out ${
              card.available ? "group-hover:scale-105" : ""
            }`}
            onError={() => setImageFailed(true)}
          />
        ) : (
          /* Image Fallback */
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-gradient-to-br from-[#F7EBDD] via-[#EBD8B9] to-[#DCC29B]">
            <div className="flex h-20 w-20 items-center justify-center rounded-full border border-[#B17A35]/40 bg-[#FFFDF8]/60 text-[#A94D22] shadow-sm">
              <Icon size={38} strokeWidth={1.3} />
            </div>

            <span className="mt-4 text-xs font-semibold tracking-[0.2em] text-[#873B20]/70">
              ASTHAPRAVAH
            </span>
          </div>
        )}

        <div className="absolute inset-0 bg-gradient-to-t from-[#32100F]/65 via-transparent to-transparent" />

        <span className="absolute bottom-4 left-5 text-xs font-semibold tracking-[0.22em] text-white/90">
          {card.subtitle}
        </span>

        <span className="absolute right-4 top-4 rounded-full border border-white/60 bg-[#FFFDF8]/95 px-3 py-1.5 text-xs font-semibold text-[#873B20] shadow-sm">
          {card.available ? "अभी उपलब्ध" : "जल्द उपलब्ध"}
        </span>

        <div className="absolute bottom-3 right-5 flex h-10 w-10 items-center justify-center rounded-full border border-white/50 bg-white/15 text-white backdrop-blur-sm transition-all duration-300 group-hover:bg-[#D89A3D] group-hover:text-[#32100F]">
          <Icon size={19} strokeWidth={1.7} />
        </div>
      </div>

      {/* Content */}
      <div className="flex flex-1 flex-col p-5 sm:p-6">
        <div className="mb-3 flex items-center justify-between">
          <span className="text-xs font-semibold tracking-[0.2em] text-[#B17A35]">
            {card.number} / 06
          </span>

          <span className="h-px w-12 bg-[#E7C99A]" />
        </div>

        <h2 className="mb-3 text-xl font-bold text-[#39211D] transition-colors duration-300 group-hover:text-[#A94D22] sm:text-2xl">
          {card.title}
        </h2>

        <p className="flex-1 text-sm leading-7 text-[#75665D]">
          {card.description}
        </p>

        <div className="mt-6 flex items-center justify-between border-t border-[#EDE1D0] pt-4">
          <span
            className={`text-sm font-semibold ${
              card.available ? "text-[#A94D22]" : "text-[#9A8D80]"
            }`}
          >
            {card.available ? "विस्तार से देखें" : "शीघ्र आ रहा है"}
          </span>

          <span
            className={`flex h-9 w-9 items-center justify-center rounded-full border transition-all duration-300 ${
              card.available
                ? "border-[#D9B77D] text-[#A94D22] group-hover:border-[#A94D22] group-hover:bg-[#A94D22] group-hover:text-white"
                : "border-[#E8DED1] text-[#A99D91]"
            }`}
          >
            {card.available ? (
              <ArrowUpRight size={18} />
            ) : (
              <ArrowRight size={17} />
            )}
          </span>
        </div>
      </div>
    </>
  );

  const cardClass =
    "group flex h-full flex-col overflow-hidden rounded-[1.25rem] border border-[#E7D5B9] bg-[#FFFEFC] shadow-[0_5px_24px_rgba(75,43,24,0.055)] transition-all duration-500";

  if (card.available && card.href) {
    return (
      <Link
        href={card.href}
        className={`${cardClass} cursor-pointer hover:-translate-y-1.5 hover:border-[#C99B5B] hover:shadow-[0_18px_42px_rgba(75,43,24,0.13)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B76B32] focus-visible:ring-offset-4`}
        aria-label={`${card.title} देखें`}
      >
        {content}
      </Link>
    );
  }

  return (
    <article className={`${cardClass} cursor-default`}>
      {content}
    </article>
  );
}

// ======================================================
// MAIN PAGE
// ======================================================

export default function SanatanPanchangPage() {
  return (
    <>
      <Head>
        <title>सनातन पंचांग | AsthaPravah</title>

        <meta
          name="description"
          content="AsthaPravah पर दैनिक पंचांग, हिंदू कैलेंडर, व्रत-त्योहार, शुभ मुहूर्त, जन्म कुंडली और कुंडली मिलान से जुड़ी सुविधाएँ प्राप्त करें।"
        />

        <meta
          name="keywords"
          content="सनातन पंचांग, दैनिक पंचांग, हिंदू कैलेंडर, व्रत त्योहार, शुभ मुहूर्त, जन्म कुंडली, कुंडली मिलान"
        />

        <meta
          property="og:title"
          content="सनातन पंचांग | AsthaPravah"
        />

        <meta
          property="og:description"
          content="सनातन परंपरा और पंचांग से जुड़ी महत्वपूर्ण जानकारियाँ एक ही स्थान पर।"
        />

        <meta property="og:type" content="website" />
      </Head>

      <main className="min-h-screen overflow-hidden bg-[#FFFDF9] text-[#292524]">

        {/* ==========================================
            HERO SECTION
        ========================================== */}

        <section className="relative overflow-hidden border-b border-[#E9D9C2] bg-[#F8F0E4]">
          <div className="pointer-events-none absolute -left-24 -top-24 h-80 w-80 rounded-full border border-[#D8B77F]/30" />
          <div className="pointer-events-none absolute -left-16 -top-16 h-64 w-64 rounded-full border border-[#D8B77F]/30" />
          <div className="pointer-events-none absolute -bottom-32 -right-20 h-96 w-96 rounded-full border border-[#D8B77F]/30" />

          <div className="relative mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8 lg:py-24">
            <div className="mx-auto max-w-3xl text-center">

              <div className="mb-6 inline-flex items-center gap-2 border-b border-t border-[#D8B77F] px-5 py-2.5 text-xs font-semibold tracking-[0.18em] text-[#95632D] sm:text-sm">
                <Sparkles size={15} />
                सनातन परंपरा का ज्ञान
              </div>

              <h1 className="font-[var(--font-heading)] text-4xl leading-tight text-[#54251F] sm:text-5xl lg:text-6xl">
                सनातन पंचांग
              </h1>

              <div className="mx-auto my-6 flex items-center justify-center gap-3">
                <span className="h-px w-12 bg-[#C69B5D]" />
                <span className="text-[#B17A35]">✦</span>
                <span className="h-px w-12 bg-[#C69B5D]" />
              </div>

              <p className="mx-auto max-w-2xl text-base leading-8 text-[#716057] sm:text-lg sm:leading-9">
                भारतीय सनातन परंपरा में समय, तिथि, पर्व और शुभ अवसरों
                का विशेष महत्व है। इनसे जुड़ी आवश्यक जानकारियाँ और
                उपयोगी सुविधाएँ अब एक ही स्थान पर।
              </p>

            </div>
          </div>
        </section>

        {/* ==========================================
            PANCHANG FEATURES
        ========================================== */}

        <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-16 lg:px-8">

          <div className="mb-9 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <span className="mb-3 block text-xs font-bold tracking-[0.2em] text-[#B17A35]">
                EXPLORE PANCHANG
              </span>

              <h2 className="font-[var(--font-heading)] text-2xl text-[#54251F] sm:text-3xl">
                पंचांग की प्रमुख सुविधाएँ
              </h2>

              <p className="mt-3 max-w-xl text-sm leading-7 text-[#796B60]">
                अपनी आवश्यकता के अनुसार सुविधा चुनें और सनातन ज्ञान से जुड़ें।
              </p>
            </div>

            <div className="hidden items-center gap-2 text-sm text-[#A17B4D] sm:flex">
              <span className="h-px w-10 bg-[#D9BC91]" />
              ज्ञान • परंपरा • संस्कृति
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {panchangCards.map((card) => (
              <PanchangCard key={card.id} card={card} />
            ))}
          </div>

        </section>

        {/* ==========================================
            CLOSING SECTION
        ========================================== */}

        <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 lg:px-8">
          <div className="relative overflow-hidden rounded-2xl border border-[#D9B77D] bg-[#54251F] px-6 py-10 text-center shadow-[0_12px_35px_rgba(67,31,25,0.12)] sm:px-12 sm:py-12">

            <div className="pointer-events-none absolute -right-16 -top-20 h-64 w-64 rounded-full border border-white/10" />
            <div className="pointer-events-none absolute -bottom-24 -left-16 h-64 w-64 rounded-full border border-white/10" />

            <div className="relative">
              <Sparkles
                size={27}
                strokeWidth={1.5}
                className="mx-auto mb-5 text-[#E5BD79]"
              />

              <h2 className="font-[var(--font-heading)] text-2xl text-[#FFF4DF] sm:text-3xl">
                सनातन संस्कृति से जुड़ें
              </h2>

              <p className="mx-auto mt-4 max-w-2xl text-sm leading-8 text-[#E8D5C4] sm:text-base">
                भारतीय संस्कृति, धार्मिक परंपराओं और आध्यात्मिक ज्ञान
                को सरलता से जानने और समझने की एक सार्थक पहल।
              </p>

              <div className="mx-auto mt-7 flex items-center justify-center gap-3 text-xs tracking-[0.15em] text-[#E5BD79]">
                <span className="h-px w-10 bg-[#C69B5D]/70" />
                ASTHAPRAVAH
                <span className="h-px w-10 bg-[#C69B5D]/70" />
              </div>
            </div>

          </div>
        </section>

      </main>
    </>
  );
}
