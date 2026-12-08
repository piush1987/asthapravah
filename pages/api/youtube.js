
import siteConfig from "@/data/siteConfig";

const YOUTUBE_API_BASE = "https://www.googleapis.com/youtube/v3";
const MAX_RESULTS_LIMIT = 50;
const MAX_PAGES_PER_REQUEST = 5;
const CURSOR_VERSION = 2;

// --------------------------------------------------
// Duration Helpers
// --------------------------------------------------

function getDurationInSeconds(duration = "") {
  const match = String(duration).match(
    /PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/
  );

  if (!match) return 0;

  return (
    Number(match[1] || 0) * 3600 +
    Number(match[2] || 0) * 60 +
    Number(match[3] || 0)
  );
}

// --------------------------------------------------
// YouTube API Request
// --------------------------------------------------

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

// --------------------------------------------------
// Channel Helpers
// --------------------------------------------------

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

async function resolveChannel(source, apiKey) {
  let channelId = source.channelId || "";

  if (!channelId) {
    const identifier = getChannelIdentifier(source.channelUrl);

    if (!identifier) {
      throw new Error(
        "Valid YouTube Channel URL or Channel ID is required."
      );
    }

    const params = { part: "id,contentDetails" };

    if (identifier.type === "forHandle") {
      params.forHandle = identifier.value;
    } else {
      params.id = identifier.value;
    }

    const data = await youtubeRequest("channels", params, apiKey);
    channelId = data.items?.[0]?.id || "";
  }

  if (!channelId) {
    throw new Error("YouTube channel could not be found.");
  }

  const channelData = await youtubeRequest(
    "channels",
    {
      part: "id,contentDetails",
      id: channelId,
    },
    apiKey
  );

  const channel = channelData.items?.[0];

  if (!channel) {
    throw new Error("YouTube channel could not be found.");
  }

  const uploadsPlaylistId =
    channel.contentDetails?.relatedPlaylists?.uploads;

  if (!uploadsPlaylistId) {
    throw new Error("Channel uploads playlist was not found.");
  }

  return { channelId, uploadsPlaylistId };
}

// --------------------------------------------------
// Video Details
// --------------------------------------------------

async function fetchVideoDetails(videoIds, type, apiKey) {
  if (!videoIds.length) return [];

  const uniqueIds = [...new Set(videoIds)].slice(
    0,
    MAX_RESULTS_LIMIT
  );

  const videoData = await youtubeRequest(
    "videos",
    {
      part: "snippet,contentDetails",
      id: uniqueIds.join(","),
    },
    apiKey
  );

  const videoMap = new Map(
    (videoData.items || []).map((video) => [video.id, video])
  );

  return uniqueIds
    .map((id) => videoMap.get(id))
    .filter(Boolean)
    .map((video) => {
      const snippet = video.snippet || {};
      const details = video.contentDetails || {};
      const thumbnails = snippet.thumbnails || {};
      const durationSeconds = getDurationInSeconds(
        details.duration || ""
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
        duration: details.duration || "",
        durationSeconds,
        videoUrl: `https://www.youtube.com/watch?v=${video.id}`,
        embedUrl: `https://www.youtube-nocookie.com/embed/${video.id}`,
        type,
      };
    });
}

// --------------------------------------------------
// Video Classification
// --------------------------------------------------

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

function sortByPublishedDate(videos) {
  return [...videos].sort((a, b) => {
    const dateA = new Date(a.publishedAt || 0).getTime();
    const dateB = new Date(b.publishedAt || 0).getTime();
    return dateB - dateA;
  });
}

// ==================================================
// HOMEPAGE FETCH
// Playlist configured => ONLY that playlist
// No playlist => latest channel uploads
// This mode NEVER appends channel videos to a playlist.
// ==================================================

async function fetchHomepageVideos(source, type, apiKey) {
  const targetCount = type === "kathas" ? 3 : 4;

  // Homepage source selection is intentionally independent
  // of includeChannelVideos.
  let playlistId = source.playlistId || "";

  if (!playlistId) {
    const channel = await resolveChannel(source, apiKey);
    playlistId = channel.uploadsPlaylistId;
  }

  const videos = [];
  const seen = new Set();
  let pageToken = null;
  let pagesScanned = 0;

  while (
    videos.length < targetCount &&
    pagesScanned < MAX_PAGES_PER_REQUEST
  ) {
    const params = {
      part: "snippet,contentDetails",
      playlistId,
      maxResults: 50,
    };

    if (pageToken) params.pageToken = pageToken;

    const playlistData = await youtubeRequest(
      "playlistItems",
      params,
      apiKey
    );

    pagesScanned++;
    pageToken = playlistData.nextPageToken || null;

    const ids = (playlistData.items || [])
      .map(
        (item) =>
          item.contentDetails?.videoId ||
          item.snippet?.resourceId?.videoId
      )
      .filter((id) => id && !seen.has(id));

    ids.forEach((id) => seen.add(id));

    if (ids.length) {
      const details = await fetchVideoDetails(ids, type, apiKey);
      const matching = sortByPublishedDate(
        filterVideos(details, source, type)
      );

      videos.push(...matching);
    }

    if (!pageToken) break;
  }

  return {
    videos: sortByPublishedDate(videos).slice(0, targetCount),
    nextPageToken: null,
    sources: {
      playlistComplete: !pageToken,
      channelComplete: true,
      homepageSource: source.playlistId
        ? "configured-playlist"
        : "channel-uploads",
    },
  };
}

// --------------------------------------------------
// Cursor Helpers - Listing Pages
// --------------------------------------------------

function createEmptySourceState(done = false) {
  return {
    started: false,
    pageToken: null,
    pendingVideoIds: [],
    done,
  };
}

function createInitialCursor(source) {
  const featuredIds = Array.isArray(source.featuredVideoIds)
    ? [...new Set(source.featuredVideoIds)].filter(
        (id) =>
          typeof id === "string" &&
          /^[a-zA-Z0-9_-]{11}$/.test(id)
      )
    : [];

  return {
    version: CURSOR_VERSION,
    featuredPendingIds: featuredIds.slice(0, MAX_RESULTS_LIMIT),
    playlist: createEmptySourceState(!source.playlistId),
    channel: createEmptySourceState(!source.includeChannelVideos),
    seenIds: [],
  };
}

function encodeCursor(cursor) {
  return Buffer.from(JSON.stringify(cursor)).toString("base64url");
}

function decodeCursor(token, source) {
  if (!token) return createInitialCursor(source);

  try {
    if (typeof token !== "string" || token.length > 50000) {
      throw new Error("Invalid pagination cursor.");
    }

    const decoded = JSON.parse(
      Buffer.from(token, "base64url").toString("utf8")
    );

    if (decoded?.version !== CURSOR_VERSION) {
      throw new Error("Invalid cursor version.");
    }

    function normalizeState(state, defaultDone = false) {
      return {
        started: Boolean(state?.started),
        pageToken: state?.pageToken || null,
        pendingVideoIds: Array.isArray(state?.pendingVideoIds)
          ? state.pendingVideoIds.filter(
              (id) =>
                typeof id === "string" &&
                /^[a-zA-Z0-9_-]{11}$/.test(id)
            )
          : [],
        done:
          state?.done === undefined
            ? defaultDone
            : Boolean(state.done),
      };
    }

    return {
      version: CURSOR_VERSION,
      featuredPendingIds: Array.isArray(decoded.featuredPendingIds)
        ? decoded.featuredPendingIds.filter(
            (id) =>
              typeof id === "string" &&
              /^[a-zA-Z0-9_-]{11}$/.test(id)
          )
        : [],
      playlist: normalizeState(
        decoded.playlist,
        !source.playlistId
      ),
      channel: normalizeState(
        decoded.channel,
        !source.includeChannelVideos
      ),
      seenIds: Array.isArray(decoded.seenIds)
        ? decoded.seenIds
            .filter(
              (id) =>
                typeof id === "string" &&
                /^[a-zA-Z0-9_-]{11}$/.test(id)
            )
            .slice(-2000)
        : [],
    };
  } catch {
    throw new Error(
      "Pagination session expired or invalid. Please refresh the page."
    );
  }
}

// --------------------------------------------------
// Fetch One Listing Source
// --------------------------------------------------

async function fetchSourceBatch({
  playlistId,
  state,
  source,
  type,
  apiKey,
  limit,
  seenIds,
}) {
  const videos = [];
  const seen = new Set(seenIds);
  let pagesScanned = 0;

  while (
    videos.length < limit &&
    pagesScanned < MAX_PAGES_PER_REQUEST &&
    !state.done
  ) {
    if (state.pendingVideoIds.length > 0) {
      const pendingIds = state.pendingVideoIds;
      state.pendingVideoIds = [];

      const pendingVideos = await fetchVideoDetails(
        pendingIds,
        type,
        apiKey
      );

      const matchingVideos = sortByPublishedDate(
        filterVideos(pendingVideos, source, type).filter(
          (video) => !seen.has(video.id)
        )
      );

      const remaining = limit - videos.length;
      const selected = matchingVideos.slice(0, remaining);

      videos.push(...selected);
      selected.forEach((video) => seen.add(video.id));

      state.pendingVideoIds = matchingVideos
        .slice(remaining)
        .map((video) => video.id);

      if (
        videos.length >= limit ||
        state.pendingVideoIds.length > 0
      ) {
        break;
      }
    }

    if (state.started && !state.pageToken) {
      state.done = true;
      break;
    }

    if (state.done) break;

    const params = {
      part: "snippet,contentDetails",
      playlistId,
      maxResults: 50,
    };

    if (state.pageToken) params.pageToken = state.pageToken;

    const playlistData = await youtubeRequest(
      "playlistItems",
      params,
      apiKey
    );

    pagesScanned++;
    state.started = true;
    state.pageToken = playlistData.nextPageToken || null;

    const videoIds = (playlistData.items || [])
      .map(
        (item) =>
          item.contentDetails?.videoId ||
          item.snippet?.resourceId?.videoId
      )
      .filter(Boolean);

    if (videoIds.length) {
      const pageVideos = await fetchVideoDetails(
        videoIds,
        type,
        apiKey
      );

      const matchingVideos = sortByPublishedDate(
        filterVideos(pageVideos, source, type).filter(
          (video) => !seen.has(video.id)
        )
      );

      const remaining = limit - videos.length;
      const selected = matchingVideos.slice(0, remaining);

      videos.push(...selected);
      selected.forEach((video) => seen.add(video.id));

      state.pendingVideoIds = matchingVideos
        .slice(remaining)
        .map((video) => video.id);
    }

    if (!state.pageToken && !state.pendingVideoIds.length) {
      state.done = true;
    }

    if (
      videos.length >= limit ||
      state.pendingVideoIds.length > 0
    ) {
      break;
    }
  }

  return {
    videos,
    state,
    seenIds: [...seen],
  };
}

// --------------------------------------------------
// Listing Page Fetch Logic
// --------------------------------------------------

async function fetchVideos(source, type, apiKey, pageToken) {
  const targetCount = Math.min(
    Math.max(Number(source.maxResults) || 50, 1),
    MAX_RESULTS_LIMIT
  );

  const cursor = decodeCursor(pageToken, source);
  const videos = [];
  const seen = new Set(cursor.seenIds);

  // 1. Featured videos first
  if (cursor.featuredPendingIds.length > 0) {
    const featuredVideos = await fetchVideoDetails(
      cursor.featuredPendingIds,
      type,
      apiKey
    );

    const validFeatured = filterVideos(
      featuredVideos,
      source,
      type
    ).filter((video) => !seen.has(video.id));

    const selected = validFeatured.slice(0, targetCount);
    videos.push(...selected);
    selected.forEach((video) => seen.add(video.id));

    cursor.featuredPendingIds = validFeatured
      .slice(targetCount)
      .map((video) => video.id);

    if (cursor.featuredPendingIds.length > 0) {
      cursor.seenIds = [...seen].slice(-2000);

      return {
        videos,
        nextPageToken: encodeCursor(cursor),
        sources: {
          playlistComplete: cursor.playlist.done,
          channelComplete: cursor.channel.done,
        },
      };
    }
  }

  // 2. Configured playlist first
  if (
    videos.length < targetCount &&
    source.playlistId &&
    !cursor.playlist.done
  ) {
    const result = await fetchSourceBatch({
      playlistId: source.playlistId,
      state: cursor.playlist,
      source,
      type,
      apiKey,
      limit: targetCount - videos.length,
      seenIds: [...seen],
    });

    videos.push(...result.videos);
    result.seenIds.forEach((id) => seen.add(id));
    cursor.playlist = result.state;
  }

  // 3. Channel uploads only after playlist completes
  if (
    videos.length < targetCount &&
    source.includeChannelVideos &&
    cursor.playlist.done &&
    !cursor.channel.done
  ) {
    const channel = await resolveChannel(source, apiKey);

    const result = await fetchSourceBatch({
      playlistId: channel.uploadsPlaylistId,
      state: cursor.channel,
      source,
      type,
      apiKey,
      limit: targetCount - videos.length,
      seenIds: [...seen],
    });

    videos.push(...result.videos);
    result.seenIds.forEach((id) => seen.add(id));
    cursor.channel = result.state;
  }

  cursor.seenIds = [...seen].slice(-2000);

  const nextPageToken =
    cursor.featuredPendingIds.length > 0 ||
    !cursor.playlist.done ||
    !cursor.channel.done
      ? encodeCursor(cursor)
      : null;

  return {
    videos,
    nextPageToken,
    sources: {
      playlistComplete: cursor.playlist.done,
      channelComplete: cursor.channel.done,
    },
  };
}

// --------------------------------------------------
// API Route Handler
// --------------------------------------------------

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
    const isHomepage = req.query.homepage === "1";

    const result = isHomepage
      ? await fetchHomepageVideos(source, type, apiKey)
      : await fetchVideos(
          source,
          type,
          apiKey,
          req.query.pageToken || null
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
      mode: isHomepage ? "homepage" : "listing",
      source:
        source.channelUrl ||
        source.channelId ||
        "",
      fetchedAt: new Date().toISOString(),
      totalVideos: result.videos.length,
      nextPageToken: result.nextPageToken,
      sources: result.sources,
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
