
import siteConfig from "@/data/siteConfig";

const YOUTUBE_API_BASE = "https://www.googleapis.com/youtube/v3";

// ISO 8601 duration को seconds में बदलना
function getDurationInSeconds(duration = "") {
  const match = duration.match(
    /PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/
  );

  if (!match) return 0;

  return (
    Number(match[1] || 0) * 3600 +
    Number(match[2] || 0) * 60 +
    Number(match[3] || 0)
  );
}

// Channel URL से Handle या Channel ID निकालना
function getChannelIdentifier(channelUrl = "") {
  if (!channelUrl) return null;

  try {
    const url = new URL(channelUrl);
    const parts = url.pathname.split("/").filter(Boolean);

    if (parts[0]?.startsWith("@")) {
      return { type: "forHandle", value: parts[0] };
    }

    if (parts[0] === "channel" && parts[1]) {
      return { type: "id", value: parts[1] };
    }

    return null;
  } catch {
    return null;
  }
}

// API Request
async function youtubeRequest(endpoint, params, apiKey) {
  const url = new URL(`${YOUTUBE_API_BASE}/${endpoint}`);

  Object.entries({ ...params, key: apiKey }).forEach(
    ([key, value]) => {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
  );

  const response = await fetch(url.toString(), {
    headers: { Accept: "application/json" },
    signal: AbortSignal.timeout(15000),
  });

  const data = await response.json();

  if (!response.ok) {
    const error = new Error(
      data?.error?.message || "YouTube API request failed."
    );
    error.status = response.status;
    throw error;
  }

  return data;
}

// Channel की Uploads Playlist प्राप्त करना
async function resolveUploadsPlaylist(source, apiKey) {
  if (source.playlistId) {
    return source.playlistId;
  }

  let channelId = source.channelId;

  if (!channelId) {
    const identifier = getChannelIdentifier(source.channelUrl);

    if (!identifier) {
      throw new Error("Valid YouTube Channel URL or Channel ID is required.");
    }

    const params = { part: "id,contentDetails" };

    if (identifier.type === "forHandle") {
      params.forHandle = identifier.value;
    } else {
      params.id = identifier.value;
    }

    const channelData = await youtubeRequest(
      "channels",
      params,
      apiKey
    );

    const channel = channelData.items?.[0];

    if (!channel) {
      throw new Error("YouTube channel could not be found.");
    }

    const uploadsPlaylist =
      channel.contentDetails?.relatedPlaylists?.uploads;

    if (!uploadsPlaylist) {
      throw new Error("Channel uploads playlist was not found.");
    }

    return uploadsPlaylist;
  }

  const channelData = await youtubeRequest(
    "channels",
    { part: "contentDetails", id: channelId },
    apiKey
  );

  const uploadsPlaylist =
    channelData.items?.[0]?.contentDetails?.relatedPlaylists?.uploads;

  if (!uploadsPlaylist) {
    throw new Error("Channel uploads playlist was not found.");
  }

  return uploadsPlaylist;
}

// Playlist के Video IDs की जानकारी प्राप्त करना
async function fetchVideoDetails(videoIds, type, apiKey) {
  if (!videoIds.length) return [];

  const videoData = await youtubeRequest(
    "videos",
    {
      part: "snippet,contentDetails",
      id: videoIds.join(","),
    },
    apiKey
  );

  // API के परिणाम को Playlist के मूल क्रम में रखना
  const videoMap = new Map(
    (videoData.items || []).map((video) => [video.id, video])
  );

  return videoIds
    .map((id) => videoMap.get(id))
    .filter(Boolean)
    .map((video) => {
      const snippet = video.snippet || {};
      const contentDetails = video.contentDetails || {};
      const thumbnails = snippet.thumbnails || {};

      const durationSeconds = getDurationInSeconds(
        contentDetails.duration || ""
      );

      return {
        id: video.id,
        title: snippet.title || "",
        description: snippet.description || "",
        thumbnail:
          thumbnails.maxres?.url ||
          thumbnails.standard?.url ||
          thumbnails.high?.url ||
          thumbnails.medium?.url ||
          thumbnails.default?.url ||
          `https://i.ytimg.com/vi/${video.id}/hqdefault.jpg`,
        publishedAt: snippet.publishedAt || "",
        channelTitle: snippet.channelTitle || "",
        duration: contentDetails.duration || "",
        durationSeconds,
        videoUrl: `https://www.youtube.com/watch?v=${video.id}`,
        embedUrl: `https://www.youtube-nocookie.com/embed/${video.id}`,
        type,
      };
    });
}

// Shorts और Kathas का Filter
function filterVideos(videos, source, type) {
  if (type === "shorts") {
    const maxDuration = Number(source.maxDurationSeconds || 180);

    return videos.filter(
      (video) =>
        video.durationSeconds > 0 &&
        video.durationSeconds <= maxDuration
    );
  }

  const shortDurationLimit = Number(
    source.excludeShortsMaxDurationSeconds || 180
  );

  return videos.filter(
    (video) =>
      video.durationSeconds === 0 ||
      video.durationSeconds > shortDurationLimit
  );
}

// Pagination Cursor को सुरक्षित रूप से encode करना
function encodeCursor(cursor) {
  return Buffer.from(JSON.stringify(cursor)).toString("base64url");
}

// Pagination Cursor को decode करना
function decodeCursor(token) {
  if (!token) {
    return {
      playlistPageToken: null,
      pendingVideoIds: [],
    };
  }

  try {
    const decoded = JSON.parse(
      Buffer.from(token, "base64url").toString("utf8")
    );

    if (decoded?.version === 1) {
      return {
        playlistPageToken: decoded.playlistPageToken || null,
        pendingVideoIds: decoded.pendingVideoIds || [],
      };
    }
  } catch {
    // पुराने YouTube pageToken को भी स्वीकार करें
  }

  return {
    playlistPageToken: token,
    pendingVideoIds: [],
  };
}

// निर्धारित संख्या में Shorts / Kathas प्राप्त करना
async function fetchVideos(source, type, apiKey, pageToken) {
  const playlistId = await resolveUploadsPlaylist(source, apiKey);

  const targetCount = Math.min(
    Math.max(Number(source.maxResults) || 50, 1),
    50
  );

  const cursor = decodeCursor(pageToken);

  let playlistPageToken = cursor.playlistPageToken;
  let pendingVideoIds = cursor.pendingVideoIds;

  const videos = [];

  // एक अनुरोध में अधिकतम 5 Playlist pages जाँचेंगे
  // ताकि API request बहुत लंबी न हो
  let pagesScanned = 0;
  const maxPagesPerRequest = 5;

  while (
    videos.length < targetCount &&
    pagesScanned < maxPagesPerRequest
  ) {
    // पिछले पेज में बची हुई matching videos पहले लें
    if (pendingVideoIds.length > 0) {
      const pendingVideos = await fetchVideoDetails(
        pendingVideoIds,
        type,
        apiKey
      );

      const matchingPending = filterVideos(
        pendingVideos,
        source,
        type
      );

      const remaining = targetCount - videos.length;

      videos.push(...matchingPending.slice(0, remaining));

      pendingVideoIds = matchingPending
        .slice(remaining)
        .map((video) => video.id);

      if (videos.length >= targetCount) {
        break;
      }
    }

    // Playlist समाप्त हो गई और कोई pending video नहीं है
   if (
  !playlistPageToken &&
  (pagesScanned > 0 || cursor.pendingVideoIds.length > 0)
) {
  break;
}

    const playlistParams = {
      part: "snippet,contentDetails",
      playlistId,
      maxResults: 50,
    };

    if (playlistPageToken) {
      playlistParams.pageToken = playlistPageToken;
    }

    const playlistData = await youtubeRequest(
      "playlistItems",
      playlistParams,
      apiKey
    );

    pagesScanned++;

    playlistPageToken = playlistData.nextPageToken || null;

    const videoIds = (playlistData.items || [])
      .map(
        (item) =>
          item.contentDetails?.videoId ||
          item.snippet?.resourceId?.videoId
      )
      .filter(Boolean);

    if (videoIds.length === 0) {
      if (!playlistPageToken) break;
      continue;
    }

    const pageVideos = await fetchVideoDetails(
      videoIds,
      type,
      apiKey
    );

    const matchingVideos = filterVideos(
      pageVideos,
      source,
      type
    );

    const remaining = targetCount - videos.length;

    videos.push(...matchingVideos.slice(0, remaining));

    // यदि 50 से अधिक matching videos मिलीं तो बाकी अगले अनुरोध के लिए रखें
    pendingVideoIds = matchingVideos
      .slice(remaining)
      .map((video) => video.id);

    if (videos.length >= targetCount) {
      break;
    }

    if (!playlistPageToken && pendingVideoIds.length === 0) {
      break;
    }
  }

  const nextPageToken =
    pendingVideoIds.length > 0 || playlistPageToken
      ? encodeCursor({
          version: 1,
          playlistPageToken,
          pendingVideoIds,
        })
      : null;

  return {
    videos,
    nextPageToken,
  };
}

// API Route Handler
export default async function handler(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", ["GET"]);

    return res.status(405).json({
      success: false,
      message: "Method not allowed.",
    });
  }

  const type = req.query.type;

  if (!["kathas", "shorts"].includes(type)) {
    return res.status(400).json({
      success: false,
      message: "Invalid video type. Use kathas or shorts.",
    });
  }

  const youtubeConfig = siteConfig.youtube;

  if (!youtubeConfig?.enabled) {
    return res.status(503).json({
      success: false,
      message: "YouTube integration is disabled.",
    });
  }

  const source = youtubeConfig[type];

  if (!source?.enabled) {
    return res.status(503).json({
      success: false,
      message: `${type} source is disabled.`,
    });
  }

  const apiKey = process.env.YOUTUBE_API_KEY;

  if (!apiKey) {
    return res.status(500).json({
      success: false,
      message: "YouTube API Key is not configured on the server.",
    });
  }

  try {
    const result = await fetchVideos(
      source,
      type,
      apiKey,
      req.query.pageToken
    );

    const cacheSeconds = Math.max(
      Number(youtubeConfig.cacheSeconds) || 1800,
      60
    );

    res.setHeader(
      "Cache-Control",
      `public, s-maxage=${cacheSeconds}, stale-while-revalidate=3600`
    );

    return res.status(200).json({
      success: true,
      type,
      source: source.channelUrl || source.channelId || "",
      fetchedAt: new Date().toISOString(),
      totalVideos: result.videos.length,
      nextPageToken: result.nextPageToken,
      videos: result.videos,
    });
  } catch (error) {
    console.error("YouTube API Error:", {
      type,
      status: error.status || 500,
      message: error.message,
    });

    return res.status(502).json({
      success: false,
      message: "Unable to fetch YouTube videos.",
      error:
        process.env.NODE_ENV === "development"
          ? error.message
          : undefined,
    });
  }
}
