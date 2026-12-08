
import Head from "next/head";
import Link from "next/link";
import Image from "next/image";
import {
  ArrowLeft,
  ArrowUpRight,
  BellRing,
  CalendarDays,
} from "lucide-react";
import siteConfig from "@/data/siteConfig";

function formatDate(value) {
  if (!value) return "";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "";
  }

  return date.toLocaleDateString("hi-IN", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

function getUpdates() {
  const config = siteConfig.liveUpdates || {};

  if (
    config.enabled === false ||
    siteConfig.modules?.showLiveUpdates === false
  ) {
    return [];
  }

  return (config.items || [])
    .filter((item) => {
      if (!item || item.enabled === false) {
        return false;
      }

      return Boolean(
        item.image?.trim?.() ||
          item.title?.trim?.() ||
          item.description?.trim?.() ||
          item.date?.trim?.() ||
          item.category?.trim?.() ||
          item.link?.trim?.()
      );
    })
    .sort((a, b) => {
      if (Boolean(a.featured) !== Boolean(b.featured)) {
        return a.featured ? -1 : 1;
      }

      const orderA =
        a.displayOrder === undefined || a.displayOrder === null
          ? 9999
          : Number(a.displayOrder);

      const orderB =
        b.displayOrder === undefined || b.displayOrder === null
          ? 9999
          : Number(b.displayOrder);

      if (orderA !== orderB) {
        return orderA - orderB;
      }

      const dateA = new Date(a.date || 0).getTime();
      const dateB = new Date(b.date || 0).getTime();

      return dateB - dateA;
    });
}

export default function LiveUpdatesPage() {
  const updates = getUpdates();
  const siteName = siteConfig.site?.name || "AsthaPravah";

  return (
    <>
      <Head>
        <title>Live Updates | {siteName}</title>

        <meta
          name="description"
          content="आस्था प्रवाह की धार्मिक खबरें, विशेष घोषणाएँ और महत्वपूर्ण अपडेट्स।"
        />
      </Head>

      <main className="min-h-screen bg-[#FFFDF9] px-5 py-14 sm:py-20">
        <div className="mx-auto max-w-7xl">
          <Link
            href="/"
            className="mb-8 inline-flex items-center gap-2 rounded-full border border-amber-200 bg-white px-5 py-3 text-sm font-bold text-orange-800 transition hover:bg-orange-50"
          >
            <ArrowLeft size={17} />
            मुख्य पृष्ठ पर जाएँ
          </Link>

          <div className="mb-12 text-center">
            <span className="inline-flex items-center gap-2 rounded-full border border-amber-200 bg-amber-50 px-4 py-2 text-xs font-bold tracking-widest text-orange-800">
              <BellRing size={15} />
              LATEST UPDATES
            </span>

            <h1 className="mt-6 font-[var(--font-heading)] text-3xl text-stone-900 sm:text-5xl">
              सभी लाइव अपडेट्स
            </h1>

            <p className="mx-auto mt-4 max-w-2xl text-sm leading-7 text-stone-600 sm:text-base">
              धार्मिक समाचार, कथा-सत्संग से जुड़ी सूचनाएँ,
              विशेष घोषणाएँ और महत्वपूर्ण जानकारियाँ।
            </p>
          </div>

          {updates.length > 0 ? (
            <div className="grid gap-7 sm:grid-cols-2 lg:grid-cols-3">
              {updates.map((item, index) => (
                <article
                  key={item.id || index}
                  className="overflow-hidden rounded-3xl border border-amber-100 bg-white shadow-sm transition duration-300 hover:-translate-y-1 hover:shadow-xl"
                >
                  {item.image && (
                    <div className="relative h-56 overflow-hidden bg-amber-50 sm:h-64">
                      <Image
                        src={item.image}
                        alt={
                          item.title ||
                          item.category ||
                          "Live Update"
                        }
                        fill
                        sizes="(max-width: 639px) 100vw, (max-width: 1023px) 50vw, 33vw"
                        loading="lazy"
                        unoptimized
                        className="object-cover"
                      />
                    </div>
                  )}

                  <div className="p-6">
                    {item.category && (
                      <p className="text-xs font-bold tracking-wide text-orange-700">
                        {item.category}
                      </p>
                    )}

                    {item.title && (
                      <h2 className="mt-3 text-xl font-bold leading-relaxed text-stone-900">
                        {item.title}
                      </h2>
                    )}

                    {item.description && (
                      <p className="mt-3 whitespace-pre-line text-sm leading-7 text-stone-600">
                        {item.description}
                      </p>
                    )}

                    {item.date && formatDate(item.date) && (
                      <p className="mt-5 flex items-center gap-2 text-xs text-stone-500">
                        <CalendarDays size={15} />
                        {formatDate(item.date)}
                      </p>
                    )}

                    {item.link && (
                      <a
                        href={item.link}
                        target={
                          item.link.startsWith("/")
                            ? undefined
                            : "_blank"
                        }
                        rel={
                          item.link.startsWith("/")
                            ? undefined
                            : "noopener noreferrer"
                        }
                        className="mt-5 inline-flex items-center gap-2 font-bold text-orange-700 hover:text-orange-900"
                      >
                        अधिक जानकारी
                        <ArrowUpRight size={17} />
                      </a>
                    )}
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="rounded-3xl border border-dashed border-amber-300 bg-white px-6 py-16 text-center">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-orange-50 text-orange-700">
                <BellRing size={30} />
              </div>

              <h2 className="mt-5 text-xl font-bold text-stone-900">
                अभी कोई नया अपडेट उपलब्ध नहीं है
              </h2>

              <p className="mt-3 text-sm leading-7 text-stone-600">
                नए धार्मिक समाचारों और घोषणाओं के लिए कृपया बाद में पुनः आएँ।
              </p>

              <Link
                href="/"
                className="mt-7 inline-flex items-center gap-2 rounded-full bg-orange-700 px-6 py-3 font-bold text-white transition hover:bg-orange-800"
              >
                मुख्य पृष्ठ पर जाएँ
                <ArrowUpRight size={17} />
              </Link>
            </div>
          )}
        </div>
      </main>
    </>
  );
}
