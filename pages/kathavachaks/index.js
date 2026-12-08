
import Head from "next/head";
import Link from "next/link";
import Image from "next/image";
import { motion } from "framer-motion";
import {
  ArrowRight,
  ArrowUpRight,
  Heart,
  Sparkles,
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

function EmptyState() {
  return (
    <div className="rounded-3xl border border-dashed border-amber-300 bg-white px-6 py-14 text-center shadow-sm">
      <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-orange-50 text-orange-700">
        <Heart size={30} />
      </div>

      <h2 className="mt-5 text-xl font-bold text-stone-900">
        कथावाचकों का परिचय शीघ्र उपलब्ध होगा
      </h2>

      <p className="mx-auto mt-3 max-w-xl text-sm leading-7 text-stone-600">
        यहाँ सभी सक्रिय कथावाचकों के फोटो, परिचय और आध्यात्मिक सेवाओं की
        जानकारी प्रदर्शित होगी।
      </p>
    </div>
  );
}

export default function KathavachaksPage() {
  const home = siteConfig.homepage || {};
  const modules = siteConfig.modules || {};

  const speakers = (home.speakers || [])
    .filter(
      (person) =>
        person.enabled === true &&
        Boolean(person.slug || person.id)
    )
    .sort((a, b) => {
      const orderA = Number(a.displayOrder);
      const orderB = Number(b.displayOrder);

      return (
        (Number.isFinite(orderA) ? orderA : 999999) -
        (Number.isFinite(orderB) ? orderB : 999999)
      );
    });

  const siteName = siteConfig.site?.name || "AsthaPravah";
  const pageTitle = `कथावाचक एवं आध्यात्मिक मार्गदर्शक | ${siteName}`;

  return (
    <>
      <Head>
        <title>{pageTitle}</title>

        <meta
          name="description"
          content="आस्था प्रवाह पर सभी कथावाचकों एवं आध्यात्मिक मार्गदर्शकों का परिचय पढ़ें।"
        />

        <meta property="og:title" content={pageTitle} />
      </Head>

      <main className="min-h-screen bg-[#FFFDF9] px-5 py-16 text-stone-800 sm:py-20">
        <div className="mx-auto max-w-7xl">
          <div className="mx-auto mb-14 max-w-3xl text-center">
            <span className="inline-flex items-center gap-2 rounded-full border border-amber-200 bg-amber-50 px-4 py-2 text-xs font-bold tracking-widest text-orange-800">
              <Sparkles size={14} />
              संत वाणी
            </span>

            <h1 className="mt-6 font-[var(--font-heading)] text-3xl leading-tight text-stone-900 sm:text-4xl lg:text-5xl">
              कथावाचक एवं आध्यात्मिक मार्गदर्शक
            </h1>

            <p className="mx-auto mt-5 max-w-2xl text-sm leading-8 text-stone-600 sm:text-base">
              संतों और आध्यात्मिक वक्ताओं के जीवन, विचारों, कथा एवं
              आध्यात्मिक सेवाओं से परिचित हों।
            </p>

            <div className="mx-auto mt-7 flex w-28 items-center gap-2">
              <span className="h-px flex-1 bg-amber-300" />
              <span className="h-2 w-2 rotate-45 bg-orange-600" />
              <span className="h-px flex-1 bg-amber-300" />
            </div>
          </div>

          {!modules.showKathavachaks ? (
            <EmptyState />
          ) : speakers.length > 0 ? (
            <motion.div
              initial="hidden"
              animate="visible"
              variants={{
                visible: { transition: { staggerChildren: 0.1 } },
              }}
              className="grid gap-7 sm:grid-cols-2 lg:grid-cols-3"
            >
              {speakers.map((person, index) => {
                const profileSlug = person.slug || person.id;

                return (
                  <motion.article
                    key={person.id || profileSlug || index}
                    variants={fadeUp}
                    className="overflow-hidden rounded-3xl border border-amber-100 bg-white text-center shadow-sm transition duration-300 hover:-translate-y-1 hover:shadow-xl"
                  >
                    <Link
                      href={`/kathavachaks/${encodeURIComponent(profileSlug)}`}
                      className="block h-full"
                    >
                      <div className="px-7 pt-8">
                        <div className="relative mx-auto flex h-36 w-36 items-center justify-center overflow-hidden rounded-full border-4 border-amber-100 bg-gradient-to-br from-orange-100 to-amber-300">
                          {person.image ? (
                            <Image
                              src={person.image}
                              alt={person.name || "कथावाचक"}
                              fill
                              sizes="144px"
                              unoptimized
                              className="object-cover"
                              onError={(event) => {
                                event.currentTarget.style.display = "none";
                                event.currentTarget.nextElementSibling.style.display =
                                  "flex";
                              }}
                            />
                          ) : null}

                          <span
                            className="absolute inset-0 flex h-full w-full items-center justify-center font-[var(--font-heading)] text-5xl text-orange-800"
                            style={{
                              display: person.image ? "none" : "flex",
                            }}
                          >
                            ॐ
                          </span>
                        </div>

                        <h2 className="mt-6 text-xl font-bold text-stone-900">
                          {person.name || "कथावाचक"}
                        </h2>

                        <p className="mt-2 font-semibold text-orange-700">
                          {person.title || "आध्यात्मिक वक्ता"}
                        </p>

                        {person.description && (
                          <p className="mt-3 line-clamp-3 text-sm leading-7 text-stone-600">
                            {person.description}
                          </p>
                        )}
                      </div>

                      <div className="px-7 pb-7 pt-6">
                        <span className="inline-flex items-center justify-center gap-2 rounded-full bg-orange-700 px-6 py-3 text-sm font-bold text-white transition hover:bg-orange-800">
                          पूरा परिचय पढ़ें
                          <ArrowUpRight size={16} />
                        </span>
                      </div>
                    </Link>
                  </motion.article>
                );
              })}
            </motion.div>
          ) : (
            <EmptyState />
          )}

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
