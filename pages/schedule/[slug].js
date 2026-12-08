
import Head from "next/head";
import Link from "next/link";
import Image from "next/image";
import {
  ArrowLeft,
  ArrowUpRight,
  CalendarDays,
  Clock3,
  MapPin,
  PlayCircle,
  Sparkles,
} from "lucide-react";
import siteConfig from "@/data/siteConfig";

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

function isValidExternalUrl(value) {
  if (!value) return false;

  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}

export async function getServerSideProps({ params }) {
  const scheduleConfig = siteConfig.schedule || {};

  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());

  const event =
    scheduleConfig.enabled === true
      ? (scheduleConfig.items || []).find(
          (item) =>
            item.enabled === true &&
            item.status === "published" &&
            String(item.slug) === String(params.slug) &&
            (!item.endDate || item.endDate >= today)
        )
      : null;

  if (!event) {
    return {
      notFound: true,
    };
  }

  return {
    props: {
      event,
      siteName: siteConfig.site?.name || "AsthaPravah",
    },
  };
}

export default function ScheduleDetailPage({ event, siteName }) {
  const pageTitle = `${event.title || "कथा कार्यक्रम"} | ${siteName}`;

  const gallery = Array.isArray(event.gallery)
    ? event.gallery
        .map((item) =>
          typeof item === "string" ? item : item?.image || item?.src || ""
        )
        .filter(Boolean)
    : [];

  const videoUrl = isValidExternalUrl(event.videoUrl)
    ? event.videoUrl
    : "";

  const dateText =
    event.startDate && event.endDate
      ? `${formatDate(event.startDate)} से ${formatDate(event.endDate)}`
      : formatDate(event.startDate || event.endDate);

  return (
    <>
      <Head>
        <title>{pageTitle}</title>

        <meta
          name="description"
          content={event.description || event.title || "कथा एवं धार्मिक कार्यक्रम"}
        />

        <meta property="og:title" content={pageTitle} />

        <meta
          property="og:description"
          content={event.description || "कथा एवं धार्मिक कार्यक्रम का पूरा विवरण"}
        />

        {event.image && (
          <meta property="og:image" content={event.image} />
        )}

        <meta property="og:type" content="article" />
      </Head>

      <main className="min-h-screen bg-[#FFFDF9] px-5 py-12 text-stone-800 sm:py-16">
        <div className="mx-auto max-w-5xl">
          <Link
            href="/schedule"
            className="mb-8 inline-flex items-center gap-2 rounded-full border border-orange-200 bg-white px-5 py-3 text-sm font-bold text-orange-800 transition hover:bg-orange-50"
          >
            <ArrowLeft size={17} />
            सभी कथा कार्यक्रम
          </Link>

          <article className="overflow-hidden rounded-[2rem] border border-amber-100 bg-white shadow-lg">
            <div className="relative flex min-h-64 items-center justify-center overflow-hidden bg-gradient-to-br from-orange-100 to-amber-200 sm:min-h-96">
              {event.image ? (
                <div className="relative min-h-64 w-full sm:min-h-96">
                  <Image
                    src={event.image}
                    alt={event.title || "कथा कार्यक्रम"}
                    fill
                    sizes="(max-width: 639px) 100vw, 80vw"
                    unoptimized
                    className="max-h-[560px] object-cover"
                  />
                </div>
              ) : (
                <div className="py-20 font-[var(--font-heading)] text-8xl text-orange-800">
                  ॐ
                </div>
              )}
            </div>

            <div className="p-6 sm:p-10 lg:p-12">
              <div className="inline-flex items-center gap-2 rounded-full border border-amber-200 bg-amber-50 px-4 py-2 text-xs font-bold tracking-wide text-orange-800">
                <Sparkles size={14} />
                कथा एवं धार्मिक आयोजन
              </div>

              <h1 className="mt-6 font-[var(--font-heading)] text-3xl leading-tight text-stone-900 sm:text-4xl lg:text-5xl">
                {event.title || "कथा कार्यक्रम"}
              </h1>

              <div className="mt-8 grid gap-4 rounded-2xl bg-orange-50/70 p-5 sm:grid-cols-2">
                {dateText && (
                  <div className="flex items-start gap-3">
                    <CalendarDays className="mt-1 shrink-0 text-orange-700" />
                    <div>
                      <p className="text-xs font-bold text-stone-500">
                        कार्यक्रम की तिथि
                      </p>
                      <p className="mt-1 font-semibold text-stone-800">
                        {dateText}
                      </p>
                    </div>
                  </div>
                )}

                {(event.startTime || event.endTime) && (
                  <div className="flex items-start gap-3">
                    <Clock3 className="mt-1 shrink-0 text-orange-700" />
                    <div>
                      <p className="text-xs font-bold text-stone-500">
                        कार्यक्रम का समय
                      </p>
                      <p className="mt-1 font-semibold text-stone-800">
                        {event.startTime || ""}
                        {event.startTime && event.endTime ? " से " : ""}
                        {event.endTime || ""}
                      </p>
                    </div>
                  </div>
                )}

                {event.location && (
                  <div className="flex items-start gap-3 sm:col-span-2">
                    <MapPin className="mt-1 shrink-0 text-orange-700" />
                    <div>
                      <p className="text-xs font-bold text-stone-500">
                        कार्यक्रम का स्थान
                      </p>
                      <p className="mt-1 font-semibold text-stone-800">
                        {event.location}
                      </p>
                    </div>
                  </div>
                )}
              </div>

              {event.description && (
                <section className="mt-10">
                  <h2 className="font-[var(--font-heading)] text-2xl text-stone-900">
                    कार्यक्रम का विस्तृत विवरण
                  </h2>

                  <div className="mt-4 whitespace-pre-line text-sm leading-8 text-stone-600 sm:text-base">
                    {event.description}
                  </div>
                </section>
              )}

              {gallery.length > 0 && (
                <section className="mt-10">
                  <h2 className="font-[var(--font-heading)] text-2xl text-stone-900">
                    कार्यक्रम की अतिरिक्त तस्वीरें
                  </h2>

                  <div className="mt-5 grid gap-4 sm:grid-cols-2">
                    {gallery.map((image, index) => (
                      <div
                        key={`${image}-${index}`}
                        className="relative aspect-[4/3] overflow-hidden rounded-2xl bg-amber-50"
                      >
                        <Image
                          src={image}
                          alt={`${event.title || "कार्यक्रम"} - तस्वीर ${index + 1}`}
                          fill
                          sizes="(max-width: 639px) 100vw, 50vw"
                          loading="lazy"
                          unoptimized
                          className="object-cover"
                        />
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {videoUrl && (
                <section className="mt-10">
                  <h2 className="font-[var(--font-heading)] text-2xl text-stone-900">
                    कथा का वीडियो
                  </h2>

                  <a
                    href={videoUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-5 inline-flex items-center gap-3 rounded-full bg-orange-700 px-6 py-3.5 font-bold text-white transition hover:bg-orange-800"
                  >
                    <PlayCircle size={20} />
                    वीडियो देखें
                    <ArrowUpRight size={17} />
                  </a>
                </section>
              )}
            </div>
          </article>

          <div className="mt-10 text-center">
            <Link
              href="/schedule"
              className="inline-flex items-center gap-2 rounded-full border border-orange-300 bg-white px-7 py-3.5 font-bold text-orange-800 transition hover:bg-orange-50"
            >
              <ArrowLeft size={17} />
              सभी कथा कार्यक्रम देखें
            </Link>
          </div>
        </div>
      </main>
    </>
  );
}
