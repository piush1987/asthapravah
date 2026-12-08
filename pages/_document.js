
import { Html, Head, Main, NextScript } from "next/document";

export default function Document() {
  return (
    <Html lang="hi">
      <Head>
        {/* Website Favicon */}
        <link
          rel="icon"
          href="/images/logo.png"
          type="image/png"
        />

        <link
          rel="apple-touch-icon"
          href="/images/logo.png"
        />

        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Noto+Sans+Devanagari:wght@400;500;600;700;800&family=Yatra+One&display=swap"
          rel="stylesheet"
        />
      </Head>

      <body>
        <Main />
        <NextScript />
      </body>
    </Html>
  );
}
