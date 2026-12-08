
import { useEffect, useState } from "react";
import { Radio } from "lucide-react";
import { SiYoutube } from "@icons-pack/react-simple-icons";

// --------------------------------------------------
// Extract YouTube Video ID
// --------------------------------------------------

function getYouTubeId(value = "") {
  if (!value || typeof value !== "string") {
    return "";
  }

  const input = value.trim();

  // Direct YouTube Video ID
  if (/^[a-zA-Z0-9_-]{11}$/.test(input)) {
    return input;
  }

  try {
    const url = new URL(
      input.startsWith("http") ? input : `https://${input}`
    );

    let id = "";

    if (url.hostname.includes("youtu.be")) {
      id = url.pathname.split("/").filter(Boolean)[0] || "";
    } else if (
      url.hostname.includes("youtube.com") ||
      url.hostname.includes("youtube-nocookie.com")
    ) {
      id =
        url.searchParams.get("v") ||
        url.pathname.match(
          /\/(?:embed|shorts|live)\/([^/?]+)/
        )?.[1] ||
        "";
    }

    return /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : "";
  } catch {
    return "";
  }
}

// --------------------------------------------------
// LIVE PLAYER COMPONENT
// --------------------------------------------------

export default function LivePlayer({
  liveStream = {},
  youtubeUrl = "",
}) {
  // --------------------------------------------------
  // Configuration
  // --------------------------------------------------

  const streamType =
    liveStream?.liveStreamType || "youtube";

  const streamMode =
    liveStream?.mode || "auto";

  const customUrl =
    typeof liveStream?.customStreamUrl === "string"
      ? liveStream.customStreamUrl.trim()
      : "";

  const isDirectVideo =
    /\.(mp4|webm|ogg)(\?.*)?$/i.test(customUrl);

  const manualVideoId =
    streamMode === "manual"
      ? getYouTubeId(liveStream?.liveYoutubeId || "")
      : "";

  const requiresLiveCheck =
    liveStream?.enabled !== false &&
    streamType === "youtube" &&
    streamMode !== "manual";

  // Identify the exact configuration for which the API result applies.
  const checkKey = JSON.stringify([
    streamType,
    streamMode,
    liveStream?.enabled,
    liveStream?.liveYoutubeId,
    liveStream?.channelId,
    liveStream?.channelUrl,
    liveStream?.pollIntervalSeconds,
  ]);

  // --------------------------------------------------
  // State
  // --------------------------------------------------

  const [liveData, setLiveData] = useState(null);

  const checking =
    requiresLiveCheck &&
    liveData?.checkKey !== checkKey;

  // --------------------------------------------------
  // Check YouTube Live Status
  // --------------------------------------------------

  useEffect(() => {
    if (
      liveStream?.enabled === false ||
      streamType !== "youtube" ||
      streamMode === "manual"
    ) {
      return undefined;
    }

    let active = true;
    let inFlight = false;
    let controller = null;

    async function loadLiveStatus() {
      if (inFlight) {
        return;
      }

      inFlight = true;
      controller = new AbortController();

      let timeoutId = null;
      let timedOut = false;

      try {
        // API timeout: maximum 10 seconds
        timeoutId = setTimeout(() => {
          timedOut = true;
          controller?.abort();
        }, 10000);

        const response = await fetch("/api/live", {
          method: "GET",
          cache: "no-store",
          signal: controller.signal,
        });

        if (!response.ok) {
          throw new Error("Live API request failed.");
        }

        const data = await response.json();

        if (!active) {
          return;
        }

        const videoId =
          data?.success === true && data?.isLive === true
            ? getYouTubeId(data?.videoId || "")
            : "";

        setLiveData({
          checkKey,
          success: data?.success === true,
          isLive: Boolean(videoId),
          videoId,
          source: data?.source || "offline",
        });
      } catch (error) {
        if (!active) {
          return;
        }

        if (timedOut) {
          console.warn(
            "Live API timed out. Showing offline screen."
          );
        } else if (error.name !== "AbortError") {
          console.error("Live status check failed:", error);
        }

        // API failure or timeout is not a confirmed Live status.
        setLiveData({
          checkKey,
          success: false,
          isLive: false,
          videoId: "",
          source: "offline",
        });
      } finally {
        if (timeoutId) {
          clearTimeout(timeoutId);
        }

        inFlight = false;
      }
    }

    // Initial check
    loadLiveStatus();

    // Automatic polling
    const pollSeconds = Math.max(
      30,
      Number(liveStream?.pollIntervalSeconds) || 90
    );

    const interval = setInterval(
      loadLiveStatus,
      pollSeconds * 1000
    );

    // Cleanup
    return () => {
      active = false;
      clearInterval(interval);
      controller?.abort();
    };
  }, [
    checkKey,
    streamType,
    streamMode,
    liveStream?.enabled,
    liveStream?.pollIntervalSeconds,
  ]);

  // --------------------------------------------------
  // Custom Stream Player
  // --------------------------------------------------

  if (
    streamType === "custom" &&
    liveStream?.enabled !== false &&
    customUrl
  ) {
    return (
      <div className="aspect-video overflow-hidden bg-black">
        {isDirectVideo ? (
          <video
            className="h-full w-full"
            src={customUrl}
            controls
            playsInline
            preload="metadata"
          />
        ) : (
          <iframe
            className="h-full w-full"
            src={customUrl}
            title="AsthaPravah Custom Live Stream"
            allow="autoplay; fullscreen; picture-in-picture"
            allowFullScreen
          />
        )}
      </div>
    );
  }

  // --------------------------------------------------
  // Manual YouTube Player
  // --------------------------------------------------

  if (
    streamType === "youtube" &&
    liveStream?.enabled !== false &&
    streamMode === "manual" &&
    manualVideoId
  ) {
    return (
      <div className="aspect-video overflow-hidden bg-black">
        <iframe
          key={manualVideoId}
          className="h-full w-full"
          src={`https://www.youtube-nocookie.com/embed/${manualVideoId}?autoplay=1&mute=1&playsinline=1`}
          title="AsthaPravah YouTube Video"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          allowFullScreen
        />
      </div>
    );
  }

  // --------------------------------------------------
  // YouTube Automatic Live Player
  // --------------------------------------------------

  const liveId =
    liveData?.checkKey === checkKey && liveData?.isLive === true
      ? getYouTubeId(liveData?.videoId || "")
      : "";

  if (
    requiresLiveCheck &&
    liveId
  ) {
    return (
      <div className="aspect-video overflow-hidden bg-black">
        <iframe
          key={liveId}
          className="h-full w-full"
          src={`https://www.youtube-nocookie.com/embed/${liveId}?autoplay=1&mute=1&playsinline=1`}
          title="AsthaPravah Live"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          allowFullScreen
        />
      </div>
    );
  }

  // --------------------------------------------------
  // Checking Screen
  // --------------------------------------------------

  if (checking) {
    return (
      <div className="flex aspect-video flex-col items-center justify-center bg-gradient-to-br from-orange-950 via-orange-900 to-stone-950 px-6 text-center text-white">
        <Radio
          size={48}
          className="mb-5 animate-pulse text-amber-300"
        />

        <h3 className="font-[var(--font-heading)] text-2xl">
          लाइव प्रसारण जाँचा जा रहा है
        </h3>

        <p className="mt-4 text-sm text-white/70">
          कृपया कुछ क्षण प्रतीक्षा करें।
        </p>
      </div>
    );
  }

  // --------------------------------------------------
  // Offline Banner
  // --------------------------------------------------

  return (
    <div className="relative flex aspect-video flex-col items-center justify-center overflow-hidden bg-gradient-to-br from-orange-950 via-orange-900 to-stone-950 px-6 text-center text-white">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(251,191,36,0.14),transparent_65%)]" />

      <div className="relative z-10 flex flex-col items-center">
        <Radio
          size={52}
          className="mb-5 text-amber-300"
        />

        <h3 className="font-[var(--font-heading)] text-3xl font-bold">
          {liveStream?.offlineTitle || "अगला लाइव प्रसारण"}
        </h3>

        <p className="mt-4 max-w-md text-sm leading-7 text-white/80">
          {liveStream?.offlineMessage ||
            "अभी कोई लाइव प्रसारण उपलब्ध नहीं है। आगामी लाइव प्रसारण देखने के लिए हमारे YouTube चैनल से जुड़ें।"}
        </p>

        {youtubeUrl && (
          <a
            href={youtubeUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-6 inline-flex items-center gap-2 rounded-full bg-red-600 px-6 py-3 font-bold text-white shadow-lg transition hover:scale-105 hover:bg-red-700"
          >
            <SiYoutube size={19} />
            YouTube चैनल खोलें
          </a>
        )}
      </div>
    </div>
  );
}
