
import { useState } from "react";
import Image from "next/image";
import { Play, Video } from "lucide-react";

function getYouTubeId(value) {
  if (!value) return "";

  const input = String(value).trim();

  if (/^[a-zA-Z0-9_-]{11}$/.test(input)) {
    return input;
  }

  try {
    const url = new URL(input);

    if (url.hostname.includes("youtu.be")) {
      return url.pathname.split("/").filter(Boolean)[0] || "";
    }

    const videoId = url.searchParams.get("v");

    if (videoId) return videoId;

    const parts = url.pathname.split("/").filter(Boolean);

    const markerIndex = parts.findIndex((part) =>
      ["embed", "shorts", "live"].includes(part)
    );

    return markerIndex >= 0 ? parts[markerIndex + 1] || "" : "";
  } catch {
    return "";
  }
}

function formatDuration(duration) {
  if (!duration) return "";

  if (/^\d+:\d{2}(:\d{2})?$/.test(String(duration))) {
    return duration;
  }

  const match = String(duration).match(
    /PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/
  );

  if (!match) return String(duration);

  const hours = Number(match[1] || 0);
  const minutes = Number(match[2] || 0);
  const seconds = Number(match[3] || 0);

  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, "0")}:${String(
      seconds
    ).padStart(2, "0")}`;
  }

  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

export default function YouTubeVideoCard({ item, short = false }) {
  const [isPlaying, setIsPlaying] = useState(false);

  const videoId = getYouTubeId(
    item?.videoUrl ||
      item?.youtubeUrl ||
      item?.videoId ||
      item?.youtubeId ||
      item?.id ||
      ""
  );

  const thumbnail =
    item?.thumbnail ||
    item?.image ||
    (videoId
      ? `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`
      : "");

  const title = item?.title || "भक्ति वीडियो";
  const description = item?.description || "";
  const duration = formatDuration(item?.duration);

  const category =
    item?.category ||
    item?.channelTitle ||
    (short ? "भक्ति Shorts" : "भक्ति कथा");

  return (
    <article className="group h-full overflow-hidden rounded-3xl border border-amber-100 bg-white shadow-sm transition duration-300 hover:-translate-y-1 hover:shadow-xl">
      <div
        className={`relative w-full overflow-hidden bg-black ${
          short
            ? "aspect-[9/16]"
            : "aspect-video bg-gradient-to-br from-orange-950 via-orange-800 to-amber-500"
        }`}
      >
        {short && videoId ? (
          <iframe
            className="absolute inset-0 h-full w-full"
            src={`https://www.youtube-nocookie.com/embed/${videoId}?autoplay=0&playsinline=1&rel=0`}
            title={title}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            referrerPolicy="strict-origin-when-cross-origin"
            allowFullScreen
          />
        ) : isPlaying && videoId ? (
          <iframe
            className="absolute inset-0 h-full w-full"
            src={`https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&playsinline=1&rel=0`}
            title={title}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            referrerPolicy="strict-origin-when-cross-origin"
            allowFullScreen
          />
        ) : (
          <>
            {thumbnail ? (
              <Image
                src={thumbnail}
                alt={title}
                fill
                sizes={
                  short
                    ? "(max-width: 639px) 100vw, 33vw"
                    : "(max-width: 639px) 100vw, (max-width: 1023px) 50vw, 33vw"
                }
                unoptimized
                className="object-cover transition duration-500 group-hover:scale-105"
              />
            ) : (
              <div className="flex h-full w-full flex-col items-center justify-center gap-3 text-white">
                <Video size={42} />
                <span className="text-sm font-medium">
                  वीडियो शीघ्र उपलब्ध
                </span>
              </div>
            )}

            {videoId && (
              <button
                type="button"
                onClick={() => setIsPlaying(true)}
                aria-label={`${title} चलाएं`}
                className="absolute inset-0 flex items-center justify-center bg-black/10 transition hover:bg-black/30"
              >
                <span className="flex h-16 w-16 items-center justify-center rounded-full bg-white/95 text-orange-600 shadow-xl transition duration-300 group-hover:scale-110">
                  <Play size={28} fill="currentColor" />
                </span>
              </button>
            )}
          </>
        )}

        {item?.label && (
          <span className="absolute left-3 top-3 rounded-full bg-orange-600 px-3 py-1 text-xs font-semibold text-white shadow">
            {item.label}
          </span>
        )}

        {duration && !isPlaying && (
          <span className="absolute bottom-3 right-3 rounded-md bg-black/80 px-2 py-1 text-xs font-semibold text-white">
            {duration}
          </span>
        )}
      </div>

      <div className="p-5">
        {category && (
          <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-orange-600">
            <Video size={15} />
            <span>{category}</span>
          </div>
        )}

        <h3 className="mb-2 line-clamp-2 text-base font-bold leading-relaxed text-gray-900 transition group-hover:text-orange-700">
          {title}
        </h3>

        {description && (
          <p className="line-clamp-3 text-sm leading-relaxed text-gray-600">
            {description}
          </p>
        )}

        {!videoId && (
          <p className="mt-3 text-xs text-gray-500">
            वीडियो लिंक उपलब्ध नहीं है।
          </p>
        )}

        {item?.publishedAt && (
          <p className="mt-3 text-xs text-gray-400">
            {new Date(item.publishedAt).toLocaleDateString("hi-IN", {
              day: "numeric",
              month: "long",
              year: "numeric",
            })}
          </p>
        )}
      </div>
    </article>
  );
}
