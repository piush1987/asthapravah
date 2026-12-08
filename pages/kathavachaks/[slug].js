
import Head from "next/head";
import Link from "next/link";
import Image from "next/image";
import {
  ArrowLeft,
  ArrowUpRight,
  BookOpen,
  Heart,
  Sparkles,
} from "lucide-react";
import siteConfig from "@/data/siteConfig";

function ProfileImage({ person }) {
  const image = person.image;

  return (
    <div className="relative mx-auto mt-8 flex h-40 w-40 items-center justify-center overflow-hidden rounded-full border-4 border-amber-200 bg-gradient-to-br from-amber-100 to-orange-200 shadow-xl sm:h-48 sm:w-48">
      {image ? (
        <Image
          src={image}
          alt={person.name || "कथावाचक"}
          fill
          sizes="(max-width: 639px) 160px, 192px"
          unoptimized
          className="object-cover"
          onError={(event) => {
            event.currentTarget.style.display = "none";
            event.currentTarget.nextElementSibling.style.display = "flex";
          }}
        />
      ) : null}

      <span
        className="absolute inset-0 h-full w-full items-center justify-center font-[var(--font-heading)] text-6xl text-orange-800"
        style={{ display: image ? "none" : "flex" }}
      >
        ॐ
      </span>
    </div>
  );
}

export default function KathavachakProfile({ person }) {
  if (!person) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#FFFDF9] px-5">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-stone-900">
            कथावाचक उपलब्ध नहीं हैं
          </h1>

          <Link
            href="/kathavachaks"
            className="mt-6 inline-flex items-center gap-2 rounded-full bg-orange-700 px-6 py-3 font-bold text-white"
          >
            <ArrowLeft size={17} />
            सभी कथावाचक देखें
          </Link>
        </div>
      </main>
    );
  }

  const socialLinks = person.socialLinks || {};

  const links = [
    {
      label: "YouTube",
      url: person.youtubeUrl || socialLinks.youtube,
    },
    {
      label: "Facebook",
      url: socialLinks.facebook,
    },
    {
      label: "Instagram",
      url: socialLinks.instagram,
    },
    {
      label: "WhatsApp",
      url: socialLinks.whatsapp,
    },
    {
      label: "Website",
      url: person.website || socialLinks.website,
    },
  ].filter((item) => item.url);

  const specialties = Array.isArray(person.specialties)
    ? person.specialties
    : [];

  const siteName = siteConfig.site?.name || "AsthaPravah";
  const pageTitle = `${person.name || "कथावाचक"} | ${siteName}`;

  const fullBio =
    person.fullBio ||
    person.bio ||
    person.detailedIntroduction ||
    "";

  return (
    <>
      <Head>
        <title>{pageTitle}</title>

        <meta
          name="description"
          content={
            person.description ||
            person.shortBio ||
            `${person.name} का विस्तृत परिचय।`
          }
        />

        <meta property="og:title" content={pageTitle} />

        {person.image && (
          <meta property="og:image" content={person.image} />
        )}
      </Head>

      <main className="min-h-screen bg-[#FFFDF9] px-5 py-14 text-stone-800 sm:py-20">
        <div className="mx-auto max-w-5xl">
          <Link
            href="/kathavachaks"
            className="mb-9 inline-flex items-center gap-2 rounded-full border border-orange-200 bg-white px-5 py-3 text-sm font-bold text-orange-800 transition hover:bg-orange-50"
          >
            <ArrowLeft size={17} />
            सभी कथावाचक
          </Link>

          <section className="overflow-hidden rounded-[2rem] border border-amber-100 bg-white shadow-lg">
            <div className="bg-gradient-to-br from-orange-950 via-orange-800 to-amber-600 px-7 py-12 text-center text-white sm:px-12">
              <span className="inline-flex items-center gap-2 rounded-full border border-amber-200/30 bg-white/10 px-4 py-2 text-xs font-bold tracking-widest text-amber-100">
                <Sparkles size={14} />
                संत वाणी एवं आध्यात्मिक परिचय
              </span>

              <ProfileImage person={person} />

              <h1 className="mt-7 font-[var(--font-heading)] text-3xl leading-tight sm:text-4xl">
                {person.name || "कथावाचक"}
              </h1>

              <p className="mt-3 font-semibold text-amber-200">
                {person.title || "आध्यात्मिक वक्ता"}
              </p>

              {person.description && (
                <p className="mx-auto mt-5 max-w-2xl text-sm leading-8 text-white/85">
                  {person.description}
                </p>
              )}
            </div>

            <div className="space-y-10 p-7 sm:p-12">
              {fullBio && (
                <section>
                  <h2 className="flex items-center gap-3 font-[var(--font-heading)] text-2xl text-stone-900">
                    <BookOpen className="text-orange-700" />
                    विस्तृत परिचय
                  </h2>

                  <div className="mt-5 whitespace-pre-line text-sm leading-8 text-stone-600 sm:text-base">
                    {fullBio}
                  </div>
                </section>
              )}

              {specialties.length > 0 && (
                <section>
                  <h2 className="flex items-center gap-3 font-[var(--font-heading)] text-2xl text-stone-900">
                    <Heart className="text-orange-700" />
                    कथा एवं आध्यात्मिक विशेषताएँ
                  </h2>

                  <div className="mt-5 flex flex-wrap gap-3">
                    {specialties.map((item, index) => (
                      <span
                        key={`${item}-${index}`}
                        className="rounded-full border border-amber-200 bg-amber-50 px-5 py-2.5 text-sm font-semibold text-orange-800"
                      >
                        {item}
                      </span>
                    ))}
                  </div>
                </section>
              )}

              {links.length > 0 && (
                <section>
                  <h2 className="font-[var(--font-heading)] text-2xl text-stone-900">
                    सोशल मीडिया एवं संपर्क
                  </h2>

                  <div className="mt-5 flex flex-wrap gap-3">
                    {links.map((item) => (
                      <a
                        key={item.label}
                        href={item.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 rounded-full bg-orange-700 px-5 py-3 text-sm font-bold text-white transition hover:-translate-y-1 hover:bg-orange-800"
                      >
                        {item.label}
                        <ArrowUpRight size={16} />
                      </a>
                    ))}
                  </div>
                </section>
              )}

              {!fullBio &&
                specialties.length === 0 &&
                links.length === 0 && (
                  <p className="text-sm leading-7 text-stone-500">
                    इस कथावाचक का विस्तृत परिचय और अन्य जानकारी शीघ्र उपलब्ध होगी।
                  </p>
                )}
            </div>
          </section>

          <div className="mt-10 text-center">
            <Link
              href="/kathavachaks"
              className="inline-flex items-center gap-2 rounded-full border border-orange-300 bg-white px-7 py-3.5 font-bold text-orange-800 transition hover:bg-orange-50"
            >
              <ArrowLeft size={17} />
              सभी कथावाचक देखें
            </Link>
          </div>
        </div>
      </main>
    </>
  );
}

function getSpeakerSlug(person) {
  return person.slug || person.id;
}

export async function getStaticPaths() {
  const speakers = siteConfig.homepage?.speakers || [];

  const paths = speakers
    .filter(
      (person) =>
        person.enabled === true &&
        Boolean(getSpeakerSlug(person))
    )
    .map((person) => ({
      params: {
        slug: String(getSpeakerSlug(person)),
      },
    }));

  return {
    paths,
    fallback: false,
  };
}

export async function getStaticProps({ params }) {
  const speakers = siteConfig.homepage?.speakers || [];

  const person = speakers.find(
    (item) =>
      item.enabled === true &&
      String(getSpeakerSlug(item)) === params.slug
  );

  return {
    props: {
      person: person || null,
    },
  };
}
