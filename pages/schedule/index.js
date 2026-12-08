
import Head from "next/head";
import Link from "next/link";
import Image from "next/image";
import { motion } from "framer-motion";
import {
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  Clock3,
  MapPin,
  Sparkles,
  Heart,
} from "lucide-react";
import siteConfig from "@/data/siteConfig";

const fadeUp = {
  hidden: { opacity: 0, y: 25 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.55 },
  },
};

function formatDate(date) {
  if (!date) return "";

  const parsedDate = new Date(`${date}T12:00:00+05:30`);

  return parsedDate.toLocaleDateString("hi-IN", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  });
}

function EmptyState() {
  return (
    <div className="rounded-3xl border border-dashed border-amber-300 bg-white px-6 py-14 text-center shadow-sm">
      <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-orange-50 text-orange-700">
        <Heart size={30} />
      </div>

      <h2 className="mt-5 text-xl font-bold text-stone-900">
        आगामी कार्यक्रमों की घोषणा शीघ्र होगी
      </h2>

      <p className="mx-auto mt-3 max-w-xl text-sm leading-7 text-stone-600">
        नई कथा, सत्संग और धार्मिक आयोजनों की जानकारी उपलब्ध होने पर यहाँ प्रदर्शित होगी।
      </p>
    </div>
  );
}

export async function getServerSideProps() {
  const scheduleConfig = siteConfig.schedule || {};

  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());

  const items =
    scheduleConfig.enabled === true &&
    scheduleConfig.listing?.enabled === true
      ? (scheduleConfig.items || [])
          .filter(
            (event) =>
              event.enabled === true &&
              event.status === "published" &&
              Boolean(event.slug) &&
              (!event.endDate || event.endDate >= today)
          )
          .sort((a, b) => {
            const orderA = Number(a.displayOrder);
            const orderB = Number(b.displayOrder);

            return (
              (Number.isFinite(orderA) ? orderA : 999999) -
              (Number.isFinite(orderB) ? orderB : 999999)
            );
          })
      : [];

  return {
    props: {
      items,
      pageEnabled:
        scheduleConfig.enabled === true &&
        scheduleConfig.listing?.enabled === true,
      siteName: siteConfig.site?.name || "AsthaPravah",
    },
  };
}

export default function SchedulePage({
  items,
  pageEnabled,
  siteName,
}) {
  const pageTitle = `कथा एवं धार्मिक कार्यक्रम | ${siteName}`;

  return (
    <>
      <Head>
        <title>{pageTitle}</title>

        <meta
          name="description"
          content="आस्था प्रवाह पर आगामी श्रीमद्भागवत कथा, श्रीराम कथा, सुंदरकांड पाठ, सत्संग और धार्मिक कार्यक्रमों की जानकारी प्राप्त करें।"
        />

        <meta property="og:title" content={pageTitle} />

        <meta
          property="og:description"
          content="आगामी कथाओं और धार्मिक आयोजनों का पूरा विवरण देखें।"
        />
      </Head>

      <main className="min-h-screen bg-[#FFFDF9] px-5 py-16 text-stone-800 sm:py-20">
        <div className="mx-auto max-w-7xl">

          {/* Page Heading */}

          <div className="mx-auto mb-14 max-w-3xl text-center">
            <span className="inline-flex items-center gap-2 rounded-full border border-amber-200 bg-amber-50 px-4 py-2 text-xs font-bold tracking-widest text-orange-800">
              <Sparkles size={14} />
              कथा • सत्संग • धर्म
            </span>

            <h1 className="mt-6 font-[var(--font-heading)] text-3xl leading-tight text-stone-900 sm:text-4xl lg:text-5xl">
              कथा एवं धार्मिक कार्यक्रम
            </h1>

            <p className="mx-auto mt-5 max-w-2xl text-sm leading-8 text-stone-600 sm:text-base">
              आगामी कथाओं, सत्संग, भजन संध्या और विशेष धार्मिक आयोजनों की जानकारी प्राप्त करें और इन पावन आयोजनों से जुड़ें।
            </p>

            <div className="mx-auto mt-7 flex w-28 items-center gap-2">
              <span className="h-px flex-1 bg-amber-300" />
              <span className="h-2 w-2 rotate-45 bg-orange-600" />
              <span className="h-px flex-1 bg-amber-300" />
            </div>
          </div>

          {/* Schedule Cards */}

          {!pageEnabled || items.length === 0 ? (
            <EmptyState />
          ) : (
            <motion.div
              initial="hidden"
              animate="visible"
              variants={{
                visible: { transition: { staggerChildren: 0.1 } },
              }}
              className="grid gap-7 md:grid-cols-2 lg:grid-cols-3"
            >
              {items.map((event) => (
                <motion.article
                  key={event.id}
                  variants={fadeUp}
                  className="overflow-hidden rounded-3xl border border-amber-100 bg-white shadow-sm transition duration-300 hover:-translate-y-1 hover:shadow-xl"
                >
                  <Link
                    href={`/schedule/${encodeURIComponent(event.slug)}`}
                    className="block h-full"
                  >
                    {/* Event Image */}

                    <div className="relative h-56 overflow-hidden bg-gradient-to-br from-orange-100 to-amber-200">
                      {event.image ? (
                        <Image
                          src={event.image}
                          alt={event.title || "धार्मिक कार्यक्रम"}
                          fill
                          sizes="(max-width: 767px) 100vw, (max-width: 1023px) 50vw, 33vw"
                          unoptimized
                          className="object-cover transition duration-500 hover:scale-105"
                        />
                      ) : (
                        <div className="flex h-full items-center justify-center font-[var(--font-heading)] text-6xl text-orange-800">
                          ॐ
                        </div>
                      )}

                      <div className="absolute bottom-4 left-4 rounded-2xl bg-white/95 px-4 py-3 text-center shadow-md">
                        <div className="text-xl font-black text-orange-800">
                          {new Date(
                            `${event.startDate}T12:00:00+05:30`
                          ).toLocaleDateString("hi-IN", {
                            day: "2-digit",
                            timeZone: "Asia/Kolkata",
                          })}
                        </div>

                        <div className="text-xs font-bold text-stone-600">
                          {new Date(
                            `${event.startDate}T12:00:00+05:30`
                          ).toLocaleDateString("hi-IN", {
                            month: "short",
                            timeZone: "Asia/Kolkata",
                          })}
                        </div>
                      </div>
                    </div>

                    {/* Event Details */}

                    <div className="p-6">
                      <h2 className="font-[var(--font-heading)] text-xl font-bold leading-snug text-stone-900">
                        {event.title}
                      </h2>

                      {event.description && (
                        <p className="mt-3 line-clamp-3 text-sm leading-7 text-stone-600">
                          {event.description}
                        </p>
                      )}

                      <div className="mt-5 space-y-3 text-sm text-stone-600">
                        <div className="flex items-start gap-3">
                          <CalendarDays
                            size={17}
                            className="mt-0.5 shrink-0 text-orange-700"
                          />

                          <span>
                            {formatDate(event.startDate)}

                            {event.endDate &&
                              event.endDate !== event.startDate &&
                              ` से ${formatDate(event.endDate)}`}
                          </span>
                        </div>

                        <div className="flex items-center gap-3">
                          <Clock3
                            size={17}
                            className="shrink-0 text-orange-700"
                          />

                          <span>
                            {event.startTime || "समय शीघ्र"}
                            {event.endTime && ` - ${event.endTime}`}
                          </span>
                        </div>

                        {event.location && (
                          <div className="flex items-start gap-3">
                            <MapPin
                              size={17}
                              className="mt-0.5 shrink-0 text-orange-700"
                            />

                            <span>{event.location}</span>
                          </div>
                        )}
                      </div>

                      <div className="mt-6 flex items-center justify-between border-t border-amber-100 pt-5">
                        <span className="inline-flex items-center gap-2 font-bold text-orange-700">
                          पूरा विवरण देखें
                          <ArrowUpRight size={17} />
                        </span>

                        <span className="flex h-9 w-9 items-center justify-center rounded-full bg-orange-50 text-orange-700">
                          <ArrowRight size={17} />
                        </span>
                      </div>
                    </div>
                  </Link>
                </motion.article>
              ))}
            </motion.div>
          )}

          {/* Back to Home */}

          <div className="mt-14 text-center">
            <Link
              href="/"
              className="inline-flex items-center gap-2 rounded-full border border-orange-300 bg-white px-7 py-3.5 text-sm font-bold text-orange-800 shadow-sm transition hover:-translate-y-1 hover:bg-orange-50"
            >
              <ArrowRight size={17} className="rotate-180" />
              मुख्य पृष्ठ पर वापस जाएँ
            </Link>
          </div>
        </div>
      </main>
    </>
  );
}
