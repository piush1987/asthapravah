
import siteConfig from "@/data/siteConfig";

const YOUTUBE_API_BASE = "https://www.googleapis.com/youtube/v3";

let cachedResult = null;
let cacheExpiresAt = 0;

function getChannelHandle(channelUrl = "") {
  if (!channelUrl || typeof channelUrl !== "string") {
    return "";
  }

  try {
    const url = new URL(
      channelUrl.startsWith("http")
        ? channelUrl
        : `https://${channelUrl}`
    );

    const match = url.pathname.match(/^\/@([^/]+)/);

    return match?.[1] || "";
  } catch {
    return "";
  }
}

async function youtubeRequest(endpoint, params = {}) {
  const apiKey = process.env.YOUTUBE_API_KEY;

  if (!apiKey) {
    throw new Error("YouTube API key is not configured.");
  }

  const url = new URL(`${YOUTUBE_API_BASE}/${endpoint}`);

  Object.entries({
    ...params,
    key: apiKey,
  }).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") {
      url.searchParams.set(key, String(value));
    }
  });

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);

  try {
    const response = await fetch(url.toString(), {
      method: "GET",
      signal: controller.signal,
      cache: "no-store",
    });

    const data = await response.json();

    if (!response.ok) {
      console.error(
        "YouTube API error:",
        data?.error?.message || response.status
      );

      throw new Error("YouTube API request failed.");
    }

    return data;
  } finally {
    clearTimeout(timeout);
  }
}

async function resolveChannelId(liveStream) {
  const configuredId =
    typeof liveStream?.channelId === "string"
      ? liveStream.channelId.trim()
      : "";

  if (configuredId) {
    return configuredId;
  }

  const handle = getChannelHandle(liveStream?.channelUrl || "");

  if (!handle) {
    throw new Error("A valid YouTube channel ID or handle is required.");
  }

  const data = await youtubeRequest("channels", {
    part: "id",
    forHandle: handle,
    maxResults: 1,
  });

  const channelId = data?.items?.[0]?.id || "";

  if (!channelId) {
    throw new Error("YouTube channel could not be resolved.");
  }

  return channelId;
}

async function checkLiveStatus(liveStream) {
  const channelId = await resolveChannelId(liveStream);

  const data = await youtubeRequest("search", {
    part: "id,snippet",
    channelId,
    eventType: "live",
    type: "video",
    maxResults: 5,
  });

  const liveVideo = (data?.items || []).find((item) => {
    return (
      item?.id?.kind === "youtube#video" &&
      item?.id?.videoId &&
      item?.snippet?.liveBroadcastContent === "live"
    );
  });

  if (!liveVideo) {
    return {
      success: true,
      isLive: false,
      videoId: "",
      source: "offline",
      mode: "auto",
    };
  }

  return {
    success: true,
    isLive: true,
    videoId: liveVideo.id.videoId,
    source: "youtube",
    mode: "auto",
  };
}

export default async function handler(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");

    return res.status(405).json({
      success: false,
      message: "Method not allowed.",
    });
  }

  const liveStream = siteConfig?.liveStream || {};

  const cacheSeconds = Math.max(
    30,
    Number(liveStream.cacheSeconds) || 60
  );

  res.setHeader(
    "Cache-Control",
    `public, s-maxage=${cacheSeconds}, stale-while-revalidate=30`
  );

  if (liveStream.enabled === false) {
    return res.status(200).json({
      success: true,
      isLive: false,
      videoId: "",
      source: "offline",
      mode: liveStream.mode || "auto",
    });
  }

  if (
    liveStream.mode === "manual" ||
    liveStream.liveStreamType === "custom"
  ) {
    return res.status(200).json({
      success: true,
      isLive: false,
      videoId: "",
      source: "offline",
      mode: liveStream.mode || "auto",
    });
  }

  const now = Date.now();

  if (cachedResult && now < cacheExpiresAt) {
    return res.status(200).json(cachedResult);
  }

  try {
    const result = await checkLiveStatus(liveStream);

    cachedResult = result;
    cacheExpiresAt = Date.now() + cacheSeconds * 1000;

    return res.status(200).json(result);
  } catch (error) {
    console.error("Live API failed:", error.message);

    return res.status(200).json({
      success: false,
      isLive: false,
      videoId: "",
      source: "offline",
      mode: "auto",
    });
  }
}
