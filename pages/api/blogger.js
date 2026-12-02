import siteConfig from "@/data/siteConfig";
import sanitizeHtml from "sanitize-html";

function getText(value) {
  if (typeof value === "string") {
    return value;
  }

  if (typeof value?.$t === "string") {
    return value.$t;
  }

  return "";
}

function getAlternateUrl(links = []) {
  const alternate = links.find(
    (link) => link.rel === "alternate"
  );

  return alternate?.href || "";
}

function getPostId(entry, articleUrl) {
  const atomId = getText(entry?.id);
  const atomMatch = atomId.match(/post-(\d+)/);

  if (atomMatch) {
    return atomMatch[1];
  }

  try {
    const url = new URL(articleUrl);

    const queryId = url.searchParams.get("p");

    if (queryId) {
      return queryId;
    }

    const pathMatch = url.pathname.match(/\/(\d+)\.html$/);

    if (pathMatch) {
      return pathMatch[1];
    }
  } catch {
    // Use Blogger Atom ID if URL parsing fails.
  }

  return atomId || articleUrl;
}

function extractImage(html = "") {
  const match = html.match(
    /<img[^>]+src=["']([^"']+)["']/i
  );

  return match?.[1] || "";
}

function getHighResolutionImage(url = "") {
  if (!url) return "";

  return url.replace(
    /\/(?:s\d+[^/]*|w\d+-h\d+[^/]*)\//,
    "/s1600/"
  );
}

const articleSanitizerOptions = {
  allowedTags: [
    "p", "br",
    "h1", "h2", "h3", "h4", "h5", "h6",
    "strong", "b", "em", "i", "u",
    "s", "strike", "del", "ins",
    "sup", "sub",
    "blockquote",
    "ul", "ol", "li",
    "div", "span",
    "figure", "figcaption",
    "img", "a",
    "table", "thead", "tbody", "tfoot",
    "tr", "th", "td",
    "hr", "pre", "code"
  ],

  allowedAttributes: {
    a: ["href", "name", "target", "rel", "title"],
    img: ["src", "alt", "title", "width", "height"],
    td: ["colspan", "rowspan"],
    th: ["colspan", "rowspan"],
    ol: ["start", "type"],
    li: ["value"]
  },

  allowedSchemes: ["http", "https", "mailto", "tel"],

  transformTags: {
    a: (tagName, attribs) => ({
      tagName,
      attribs: {
        ...attribs,
        target: "_blank",
        rel: "noopener noreferrer"
      }
    }),

    img: (tagName, attribs) => ({
      tagName,
      attribs: {
        ...attribs,
        loading: "lazy",
        decoding: "async"
      }
    })
  }
};

function createExcerpt(html = "", maxLength = 220) {
  const plainText = html
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, "")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/\s+/g, " ")
    .trim();

  if (plainText.length <= maxLength) {
    return plainText;
  }

  return `${plainText.slice(0, maxLength).trim()}...`;
}

function normalizePost(entry) {
  const articleUrl = getAlternateUrl(entry.link || []);

 const rawContentHtml =
  getText(entry.content) || getText(entry.summary);

const contentHtml = sanitizeHtml(
  rawContentHtml,
  articleSanitizerOptions
);
  const labels = (entry.category || [])
    .map((category) => getText(category.term))
    .filter(Boolean);

  // Prefer the image inside the actual article.
  const contentImage = extractImage(contentHtml);

  const thumbnail = getHighResolutionImage(
    contentImage ||
    entry.media$thumbnail?.url ||
    ""
  );

  const postId = getPostId(entry, articleUrl);

  const authorEntry = Array.isArray(entry.author)
  ? entry.author[0]
  : entry.author;

const author = {
  name: getText(authorEntry?.name),
  profileUrl: getText(authorEntry?.uri),
  image: getText(authorEntry?.["gd$image"]?.src),
};

  return {
    id: postId,
    author,
    title: getText(entry.title),
    articleUrl,
    published: getText(entry.published),
    updated: getText(entry.updated),
    labels,
    thumbnail,
    excerpt: createExcerpt(contentHtml),
    contentHtml
  };
}

export default async function handler(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", ["GET"]);

    return res.status(405).json({
      success: false,
      message: "Method not allowed"
    });
  }

  const feedUrl = siteConfig.blog?.bloggerFeedUrl;

  if (!feedUrl) {
    return res.status(500).json({
      success: false,
      message: "Blogger Feed URL is not configured."
    });
  }

  try {
    const response = await fetch(feedUrl, {
      headers: {
        Accept: "application/json"
      },
      signal: AbortSignal.timeout(15000)
    });

    if (!response.ok) {
      throw new Error(
        `Blogger returned HTTP ${response.status}`
      );
    }

    const data = await response.json();

    const rawEntries = data?.feed?.entry || [];

    const entries = Array.isArray(rawEntries)
      ? rawEntries
      : [rawEntries];

    const posts = entries
      .map((entry) => normalizePost(entry))
      .filter((post) => post.id && post.title);

    const categoryMap = new Map();

    posts.forEach((post) => {
      post.labels.forEach((label) => {
        const existingCount = categoryMap.get(label) || 0;

        categoryMap.set(label, existingCount + 1);
      });
    });

    const categories = Array.from(categoryMap.entries())
      .map(([label, count]) => ({
        label,
        count,
        slug: encodeURIComponent(label)
      }))
      .sort((a, b) => a.label.localeCompare(b.label));

    res.setHeader(
      "Cache-Control",
      "public, s-maxage=300, stale-while-revalidate=600"
    );

    return res.status(200).json({
      success: true,
      source: siteConfig.blog?.bloggerWebsiteUrl || "",
      fetchedAt: new Date().toISOString(),
      totalPosts: posts.length,
      totalCategories: categories.length,
      categories,
      posts
    });

  } catch (error) {
    console.error("Blogger API Error:", error);

    return res.status(502).json({
      success: false,
      message: "Unable to fetch Blogger content.",
      error:
        process.env.NODE_ENV === "development"
          ? error.stack || error.message
          : undefined
    });
  }
}
