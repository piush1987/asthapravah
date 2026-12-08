
import { useEffect, useState } from "react";
import Head from "next/head";
import Link from "next/link";
import Image from "next/image";
import {
  CalendarDays,
  Clock3,
  Radio,
  Video,
} from "lucide-react";

import siteConfig from "@/data/siteConfig";
import LivePlayer from "@/components/media/LivePlayer";

// --------------------------------------------------
// COUNTDOWN COMPONENT
// --------------------------------------------------

function Countdown({ dateTime }) {
  const [remaining, setRemaining] = useState(null);

  useEffect(() => {
    const target = new Date(dateTime).getTime();

    if (!Number.isFinite(target)) {
      return undefined;
    }

    function updateCountdown() {
      setRemaining(Math.max(0, target - Date.now()));
    }

    updateCountdown();

    const timer = setInterval(updateCountdown, 1000);

    return () => clearInterval(timer);
  }, [dateTime]);

  if (remaining === null) {
    return (
      <p className="text-sm text-stone-500">
        Countdown तैयार हो रहा है...
      </p>
    );
  }

  if (remaining <= 0) {
    return (
      <p className="font-bold text-orange-700">
        कार्यक्रम का समय हो गया है
      </p>
    );
  }

  const seconds = Math.floor(remaining / 1000);

  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;

  const units = [
    ["दिन", days],
    ["घंटे", hours],
    ["मिनट", minutes],
    ["सेकंड", secs],
  ];

  return (
    <div className="grid grid-cols-4 gap-2">
      {units.map(([label, value]) => (
        <div
          key={label}
          className="rounded-xl bg-orange-50 px-2 py-3 text-center"
        >
          <div className="text-xl font-bold tabular-nums text-orange-800">
            {String(value).padStart(2, "0")}
          </div>

          <div className="mt-1 text-xs text-stone-600">
            {label}
          </div>
        </div>
      ))}
    </div>
  );
}

// --------------------------------------------------
// FORMAT PROGRAM DATE
// --------------------------------------------------

function formatProgramDate(dateTime) {
  const date = new Date(dateTime);

  if (!Number.isFinite(date.getTime())) {
    return "";
  }

  return date.toLocaleString("hi-IN", {
    dateStyle: "long",
    timeStyle: "short",
  });
}

// --------------------------------------------------
// LIVE PAGE
// --------------------------------------------------

export default function LivePage() {
  const liveStream = siteConfig.liveStream || {};
  const social = siteConfig.socialLinks || {};

  const youtubeUrl =
    social.youtube || "https://www.youtube.com/";

  const [currentTime, setCurrentTime] = useState(null);

  useEffect(() => {
    function updateCurrentTime() {
      setCurrentTime(Date.now());
    }

    updateCurrentTime();

    const timer = setInterval(updateCurrentTime, 1000);

    return () => clearInterval(timer);
  }, []);

  const programs = (liveStream.upcomingPrograms || [])
    .filter((item) => {
      const programTime = new Date(item.dateTime).getTime();

      return (
        item.enabled !== false &&
        Number.isFinite(programTime) &&
        currentTime !== null &&
        programTime > currentTime
      );
    })
    .sort(
      (a, b) =>
        new Date(a.dateTime).getTime() -
        new Date(b.dateTime).getTime()
    );

  const announcements = (
    liveStream.announcements || []
  ).filter((item) => item.enabled !== false);

  const recordings = (
    liveStream.previousRecordings || []
  ).filter((item) => item.enabled !== false);

  return (
    <>
      <Head>
        <title>Live Katha एवं Satsang | AsthaPravah</title>

        <meta
          name="description"
          content="AsthaPravah पर लाइव कथा, सत्संग, भजन और आध्यात्मिक कार्यक्रम देखें।"
        />
      </Head>

      <main className="min-h-screen overflow-hidden bg-[#FFFDF9] text-stone-800">

        {/* Page Hero */}

        <section className="bg-gradient-to-br from-orange-950 via-orange-900 to-stone-950 px-5 py-16 text-center text-white">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-5 py-2 text-xs font-bold tracking-widest">
            <Radio size={15} />
            ASTHAPRAVAH LIVE
          </span>

          <h1 className="mt-6 font-[var(--font-heading)] text-4xl sm:text-5xl">
            लाइव कथा एवं सत्संग
          </h1>

          <p className="mx-auto mt-5 max-w-2xl text-sm leading-7 text-white/75 sm:text-base">
            कथा, भजन, सत्संग और आध्यात्मिक कार्यक्रमों से सीधे जुड़ें।
          </p>
        </section>

        {/* Live Player */}

        <section className="px-5 py-14">
          <div className="mx-auto max-w-6xl">
            <div className="overflow-hidden rounded-3xl border-4 border-white bg-stone-950 shadow-2xl">
              <LivePlayer
                liveStream={liveStream}
                youtubeUrl={youtubeUrl}
              />
            </div>
          </div>
        </section>

        {/* Announcements */}

        {announcements.length > 0 && (
          <section className="px-5 pb-14">
            <div className="mx-auto max-w-6xl">
              <div className="mb-8 text-center">
                <p className="text-xs font-bold tracking-widest text-orange-700">
                  LATEST UPDATES
                </p>

                <h2 className="mt-3 font-[var(--font-heading)] text-3xl text-stone-900">
                  महत्वपूर्ण घोषणाएँ
                </h2>
              </div>

              <div className="grid gap-6 md:grid-cols-2">
                {announcements.map((item) => (
                  <article
                    key={item.id || item.title}
                    className="overflow-hidden rounded-2xl border border-amber-100 bg-white shadow-sm"
                  >
                    {item.poster && (
                      <div className="relative max-h-72 overflow-hidden bg-amber-50">
                        <div className="relative aspect-[16/9]">
                          <Image
                            src={item.poster}
                            alt={item.title || "कार्यक्रम"}
                            fill
                            sizes="(max-width: 767px) 100vw, 50vw"
                            unoptimized
                            className="object-cover"
                          />
                        </div>
                      </div>
                    )}

                    <div className="p-6">
                      <h3 className="text-xl font-bold text-stone-900">
                        {item.title}
                      </h3>

                      <p className="mt-3 text-sm leading-7 text-stone-600">
                        {item.description}
                      </p>

                      {item.link && (
                        <a
                          href={item.link}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-4 inline-block font-bold text-orange-700"
                        >
                          अधिक जानकारी →
                        </a>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* Upcoming Programs */}

        <section className="bg-[#FFF8ED] px-5 py-16">
          <div className="mx-auto max-w-6xl">
            <div className="mb-10 text-center">
              <p className="text-xs font-bold tracking-widest text-orange-700">
                UPCOMING PROGRAMS
              </p>

              <h2 className="mt-3 font-[var(--font-heading)] text-3xl text-stone-900 sm:text-4xl">
                आगामी कथा एवं कार्यक्रम
              </h2>

              <p className="mt-3 text-sm text-stone-600">
                आगामी आध्यात्मिक आयोजनों की जानकारी और Countdown।
              </p>
            </div>

            {programs.length === 0 ? (
              <div className="rounded-3xl border border-dashed border-amber-300 bg-white px-6 py-12 text-center">
                <CalendarDays
                  className="mx-auto text-orange-700"
                  size={36}
                />

                <h3 className="mt-4 text-lg font-bold text-stone-900">
                  अभी कोई आगामी कार्यक्रम घोषित नहीं है
                </h3>

                <p className="mt-2 text-sm text-stone-600">
                  नए कार्यक्रम घोषित होते ही यहाँ जानकारी उपलब्ध होगी।
                </p>
              </div>
            ) : (
              <div className="grid gap-7 md:grid-cols-2">
                {programs.map((program) => (
                  <article
                    key={program.id || program.title}
                    className="overflow-hidden rounded-3xl border border-amber-100 bg-white shadow-sm"
                  >
                    {program.poster && (
                      <div className="relative aspect-[16/9] max-h-80 overflow-hidden bg-amber-50">
                        <Image
                          src={program.poster}
                          alt={program.title || "आगामी कार्यक्रम"}
                          fill
                          sizes="(max-width: 767px) 100vw, 50vw"
                          unoptimized
                          className="object-cover"
                        />
                      </div>
                    )}

                    <div className="p-6">
                      <h3 className="font-[var(--font-heading)] text-2xl text-stone-900">
                        {program.title}
                      </h3>

                      <p className="mt-3 text-sm leading-7 text-stone-600">
                        {program.description}
                      </p>

                      <div className="mt-5 flex flex-wrap gap-4 text-sm text-stone-600">
                        <span className="flex items-center gap-2">
                          <CalendarDays
                            size={17}
                            className="text-orange-700"
                          />

                          {formatProgramDate(program.dateTime)}
                        </span>

                        {program.location && (
                          <span>{program.location}</span>
                        )}
                      </div>

                      <div className="mt-6">
                        <p className="mb-3 flex items-center gap-2 text-sm font-bold text-orange-800">
                          <Clock3 size={17} />
                          कार्यक्रम शुरू होने में शेष समय
                        </p>

                        <Countdown dateTime={program.dateTime} />
                      </div>

                      {program.link && (
                        <a
                          href={program.link}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-6 inline-flex rounded-full bg-orange-700 px-5 py-3 text-sm font-bold text-white"
                        >
                          कार्यक्रम देखें
                        </a>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Previous Recordings */}

        <section className="px-5 py-16">
          <div className="mx-auto max-w-6xl">
            <div className="mb-10 text-center">
              <p className="text-xs font-bold tracking-widest text-orange-700">
                PREVIOUS LIVE
              </p>

              <h2 className="mt-3 font-[var(--font-heading)] text-3xl text-stone-900 sm:text-4xl">
                पिछले लाइव प्रसारण
              </h2>
            </div>

            {recordings.length === 0 ? (
              <div className="rounded-3xl border border-dashed border-amber-300 bg-white px-6 py-12 text-center">
                <Video
                  className="mx-auto text-orange-700"
                  size={36}
                />

                <h3 className="mt-4 text-lg font-bold text-stone-900">
                  रिकॉर्डिंग जल्द उपलब्ध होंगी
                </h3>

                <p className="mt-2 text-sm text-stone-600">
                  पिछले लाइव प्रसारण यहाँ देखे जा सकेंगे।
                </p>
              </div>
            ) : (
              <div className="grid gap-7 sm:grid-cols-2 lg:grid-cols-3">
                {recordings.map((recording) => {
                  const videoUrl =
                    recording.youtubeUrl ||
                    (recording.videoId
                      ? `https://www.youtube.com/watch?v=${recording.videoId}`
                      : "");

                  const thumbnail =
                    recording.thumbnail ||
                    (recording.videoId
                      ? `https://img.youtube.com/vi/${recording.videoId}/hqdefault.jpg`
                      : "");

                  return (
                    <article
                      key={recording.id || recording.title}
                      className="overflow-hidden rounded-2xl border border-amber-100 bg-white shadow-sm"
                    >
                      {thumbnail && (
                        <div className="relative aspect-video bg-amber-50">
                          <Image
                            src={thumbnail}
                            alt={recording.title || "पिछले लाइव प्रसारण"}
                            fill
                            sizes="(max-width: 639px) 100vw, (max-width: 1023px) 50vw, 33vw"
                            unoptimized
                            className="object-cover"
                          />
                        </div>
                      )}

                      <div className="p-5">
                        <h3 className="font-bold text-stone-900">
                          {recording.title}
                        </h3>

                        <p className="mt-2 text-sm leading-6 text-stone-600">
                          {recording.description}
                        </p>

                        {videoUrl && (
                          <a
                            href={videoUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="mt-5 inline-flex items-center gap-2 rounded-full bg-orange-700 px-5 py-3 text-sm font-bold text-white"
                          >
                            <Video size={17} />
                            रिकॉर्डिंग देखें
                          </a>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* YouTube Channel */}

        <section className="bg-orange-950 px-5 py-12 text-center text-white">
          <h2 className="font-[var(--font-heading)] text-2xl">
            AsthaPravah YouTube Channel
          </h2>

          <p className="mt-3 text-sm text-white/70">
            नए लाइव प्रसारण और आध्यात्मिक वीडियो के लिए हमारे चैनल से जुड़ें।
          </p>

          <a
            href={youtubeUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-6 inline-flex rounded-full bg-red-600 px-7 py-3 font-bold text-white"
          >
            YouTube चैनल खोलें
          </a>

          <div className="mt-8">
            <Link
              href="/"
              className="text-sm text-amber-200 hover:text-white"
            >
              ← होमपेज पर वापस जाएँ
            </Link>
          </div>
        </section>

      </main>
    </>
  );
}
