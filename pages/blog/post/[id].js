
import { useEffect, useState } from "react";
import { useRouter } from "next/router";
import Head from "next/head";
import Link from "next/link";
import {
  ArrowLeft,
  CalendarDays,
  Tag,
  ExternalLink,
  LoaderCircle,
  AlertCircle,
} from "lucide-react";
import Image from "next/image";

import siteConfig from "@/data/siteConfig";

export default function BlogArticlePage() {
  const router = useRouter();

  const [post, setPost] = useState(null);
  const [status, setStatus] = useState("loading");

  const articleId =
    typeof router.query.id === "string" ? router.query.id : "";

  useEffect(() => {
    if (!router.isReady || !articleId) return;

    const controller = new AbortController();

    async function loadArticle() {
      try {
        setStatus("loading");

        const response = await fetch("/api/blogger", {
          signal: controller.signal,
          cache: "no-store",
        });

        if (!response.ok) {
          throw new Error("Unable to load Blogger articles.");
        }

        const data = await response.json();

        if (!data.success || !Array.isArray(data.posts)) {
          throw new Error("Invalid Blogger API response.");
        }

        const article = data.posts.find(
          (item) => String(item.id) === articleId
        );

        if (!article) {
          setPost(null);
          setStatus("notFound");
          return;
        }

        // Remove the first duplicate image from article content.
// The same image is already displayed as the large featured image.
const featuredImage = article.thumbnail || "";

let cleanedContent = article.contentHtml || "";

if (featuredImage) {
  const featuredPath = featuredImage.split("/").pop();

  if (featuredPath) {
    const imageRegex = new RegExp(
      `<img\\b(?=[^>]*\\bsrc=["'][^"']*${featuredPath.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}["'])[^>]*>`,
      "i"
    );

    cleanedContent = cleanedContent.replace(imageRegex, "");
  }
}

setPost({
  ...article,
  contentHtml: cleanedContent,
});

setStatus("success");
      } catch (error) {
        if (error.name === "AbortError") return;

        console.error("Article Loading Error:", error);
        setStatus("error");
      }
    }

    loadArticle();

    return () => controller.abort();
  }, [router.isReady, articleId]);

  const siteName = siteConfig.site?.name || "AsthaPravah";

  const publishedDate = post?.published
    ? new Date(post.published)
    : null;

  const formattedDate =
    publishedDate && !Number.isNaN(publishedDate.getTime())
      ? publishedDate.toLocaleDateString("hi-IN", {
          day: "numeric",
          month: "long",
          year: "numeric",
        })
      : "";

  const description =
    post?.excerpt ||
    post?.title ||
    "AsthaPravah पर पूरा लेख पढ़ें।";

  return (
    <>
      <Head>
       <title>{post?.title ? `${post.title} | ${siteName}` : `लेख | ${siteName}`}</title>

        <meta name="description" content={description} />

        {post?.articleUrl && (
          <link rel="canonical" href={post.articleUrl} />
        )}

        <meta property="og:type" content="article" />

        <meta
          property="og:title"
          content={post?.title || siteName}
        />

        <meta
          property="og:description"
          content={description}
        />

        {post?.thumbnail && (
          <meta property="og:image" content={post.thumbnail} />
        )}
      </Head>

      <main className="min-h-screen bg-[#FFFDF9] pb-16">
        <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">

          {/* Back to Blog */}
          <Link
            href="/blog"
            className="mb-8 inline-flex items-center gap-2 rounded-full border border-orange-200 bg-white px-5 py-2.5 text-sm font-semibold text-orange-700 transition hover:bg-orange-50"
          >
            <ArrowLeft size={17} />
            सभी लेखों पर वापस जाएँ
          </Link>

          {/* Loading */}
          {status === "loading" && (
            <div className="flex min-h-[350px] flex-col items-center justify-center gap-4">
              <LoaderCircle
                size={42}
                className="animate-spin text-orange-600"
              />
              <p className="text-gray-600">
                लेख लोड हो रहा है...
              </p>
            </div>
          )}

          {/* Error */}
          {status === "error" && (
            <div className="mx-auto flex min-h-[300px] max-w-xl flex-col items-center justify-center rounded-2xl border border-red-200 bg-white p-8 text-center">
              <AlertCircle size={42} className="text-red-500" />

              <h2 className="mt-4 text-xl font-bold text-gray-800">
                लेख लोड नहीं हो पाया
              </h2>

              <p className="mt-2 text-gray-600">
                कृपया Internet Connection जाँचें और दोबारा प्रयास करें।
              </p>

              <button
                onClick={() => router.reload()}
                className="mt-5 rounded-full bg-orange-600 px-6 py-2.5 font-semibold text-white hover:bg-orange-700"
              >
                दोबारा प्रयास करें
              </button>
            </div>
          )}

          {/* Article Not Found */}
          {status === "notFound" && (
            <div className="mx-auto flex min-h-[300px] max-w-xl flex-col items-center justify-center rounded-2xl border border-orange-200 bg-white p-8 text-center">
              <AlertCircle size={42} className="text-orange-500" />

              <h2 className="mt-4 text-xl font-bold text-gray-800">
                यह लेख उपलब्ध नहीं है
              </h2>

              <p className="mt-2 text-gray-600">
                संभव है कि यह लेख Blogger से हटा दिया गया हो।
              </p>

              <Link
                href="/blog"
                className="mt-5 rounded-full bg-orange-600 px-6 py-2.5 font-semibold text-white hover:bg-orange-700"
              >
                Blog पर जाएँ
              </Link>
            </div>
          )}

          {/* Article Content */}
          {status === "success" && post && (
            <article className="overflow-hidden rounded-2xl border border-orange-100 bg-white shadow-sm">

              {/* Article Header */}
              <header className="px-5 pt-7 sm:px-8 sm:pt-10 lg:px-12">

                {/* Categories */}
                {post.labels?.length > 0 && (
                  <div className="mb-5 flex flex-wrap gap-2">
                    {post.labels.map((label) => (
                      <Link
                        key={label}
                        href={`/blog/category/${encodeURIComponent(label)}`}
                        className="inline-flex items-center gap-1.5 rounded-full bg-orange-50 px-3 py-1.5 text-xs font-semibold text-orange-700 transition hover:bg-orange-100"
                      >
                        <Tag size={13} />
                        {label}
                      </Link>
                    ))}
                  </div>
                )}

                {/* Title */}
                <h1 className="text-2xl font-extrabold leading-tight text-gray-900 sm:text-3xl lg:text-4xl">
                  {post.title}
                </h1>

                {/* Published Date */}
                {formattedDate && (
                  <div className="mt-5 flex items-center gap-2 text-sm text-gray-500">
                    <CalendarDays size={17} className="text-orange-600" />
                    <time dateTime={post.published}>
                      {formattedDate}
                    </time>
                  </div>
                )}

                {/* Author Byline */}
{post.author?.name && (
  <div className="mt-5 flex items-center gap-3">
    {post.author.image && (
      <Image
        src={post.author.image}
        alt={post.author.name}
        width={48}
        height={48}
        unoptimized
        className="h-12 w-12 rounded-full border-2 border-orange-100 object-cover"
/>
    )}

    <div>
      <p className="text-xs text-gray-500">
        लेख लिखा है
      </p>

      {post.author.profileUrl ? (
        <a
          href={post.author.profileUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="font-bold text-gray-800 transition hover:text-orange-700"
        >
          {post.author.name}
        </a>
      ) : (
        <p className="font-bold text-gray-800">
          {post.author.name}
        </p>
      )}
    </div>
  </div>
)}
              </header>

              {/* Main Image */}
              {post.thumbnail && (
                <div className="mt-7 px-5 sm:px-8 lg:px-12">
                 <Image
                    src={post.thumbnail}
                    alt={post.title || "Blog article"}
                    width={1200}
                    height={675}
                    unoptimized
                    priority
                    sizes="(max-width: 1024px) 100vw, 896px"
                    className="max-h-[560px] w-full rounded-xl bg-gray-50 object-contain"
                  />
                </div>
              )}

              {/* Full Article */}
              <div className="px-5 py-8 sm:px-8 lg:px-12 lg:py-10">
                <div
                  className="article-content"
                  dangerouslySetInnerHTML={{
                    __html: post.contentHtml || "",
                  }}
                />
              </div>

              {/* Article Footer */}
              <footer className="border-t border-orange-100 bg-orange-50/50 px-5 py-6 sm:px-8 lg:px-12">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">

                  <Link
                    href="/blog"
                    className="inline-flex items-center gap-2 font-semibold text-orange-700 hover:text-orange-900"
                  >
                    <ArrowLeft size={17} />
                    और लेख पढ़ें
                  </Link>

                  {post.articleUrl && (
                    <a
                      href={post.articleUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 text-sm text-gray-600 hover:text-orange-700"
                    >
                      मूल लेख Blogger पर
                      <ExternalLink size={15} />
                    </a>
                  )}
                </div>
              </footer>
            </article>
          )}
        </div>
      </main>

      <style jsx>{`
        .article-content {
          color: #374151;
          font-size: 1.05rem;
          line-height: 1.95;
          overflow-wrap: anywhere;
        }

        .article-content :global(p) {
          margin: 1.15rem 0;
        }

        .article-content :global(h1),
        .article-content :global(h2),
        .article-content :global(h3),
        .article-content :global(h4) {
          color: #292524;
          font-weight: 800;
          line-height: 1.45;
          margin-top: 2rem;
          margin-bottom: 1rem;
        }

        .article-content :global(h1) {
          font-size: 1.8rem;
        }

        .article-content :global(h2) {
          font-size: 1.55rem;
        }

        .article-content :global(h3) {
          font-size: 1.3rem;
        }

        .article-content :global(strong),
        .article-content :global(b) {
          color: #292524;
          font-weight: 750;
        }

        .article-content :global(a) {
          color: #c2410c;
          text-decoration: underline;
          text-underline-offset: 3px;
        }

        .article-content :global(ul),
        .article-content :global(ol) {
          margin: 1.2rem 0;
          padding-left: 1.7rem;
        }

        .article-content :global(ul) {
          list-style-type: disc;
        }

        .article-content :global(ol) {
          list-style-type: decimal;
        }

        .article-content :global(li) {
          margin: 0.45rem 0;
          padding-left: 0.2rem;
        }

        .article-content :global(blockquote) {
          margin: 1.5rem 0;
          border-left: 4px solid #ea580c;
          border-radius: 0 0.5rem 0.5rem 0;
          background: #fff7ed;
          padding: 1rem 1.25rem;
          color: #57534e;
        }

        .article-content :global(img) {
          display: block;
          max-width: 100%;
          height: auto;
          margin: 1.5rem auto;
          border-radius: 0.75rem;
        }

        .article-content :global(figure) {
          margin: 1.5rem 0;
        }

        .article-content :global(figcaption) {
          margin-top: 0.5rem;
          color: #78716c;
          font-size: 0.9rem;
          text-align: center;
        }

        .article-content :global(table) {
          display: block;
          width: 100%;
          max-width: 100%;
          overflow-x: auto;
          border-collapse: collapse;
          margin: 1.5rem 0;
        }

        .article-content :global(th),
        .article-content :global(td) {
          border: 1px solid #e7e5e4;
          padding: 0.65rem 0.8rem;
          text-align: left;
        }

        .article-content :global(th) {
          background: #fff7ed;
          color: #9a3412;
          font-weight: 700;
        }

        .article-content :global(hr) {
          margin: 2rem 0;
          border-color: #e7e5e4;
        }

        .article-content :global(pre) {
          max-width: 100%;
          overflow-x: auto;
          border-radius: 0.75rem;
          background: #f5f5f4;
          padding: 1rem;
        }

        @media (max-width: 640px) {
          .article-content {
            font-size: 1rem;
            line-height: 1.85;
          }

          .article-content :global(h1) {
            font-size: 1.5rem;
          }

          .article-content :global(h2) {
            font-size: 1.35rem;
          }

          .article-content :global(h3) {
            font-size: 1.2rem;
          }
        }
      `}</style>
    </>
  );
}
