
import Head from "next/head";
import "@/styles/globals.css";

// ======================================================
// SECTION 1: COMMON LAYOUT COMPONENTS
// ======================================================
import SiteHeader from "@/components/layout/SiteHeader";
import SiteFooter from "@/components/layout/SiteFooter";
import MobileBottomNav from "@/components/layout/MobileBottomNav";
import AnnouncementTicker from "@/components/layout/AnnouncementTicker";
import BackToHome from "@/components/layout/BackToHome";
import PanchangStrip from "@/components/layout/PanchangStrip";
// ======================================================
// SECTION 2: THIRD-PARTY INTEGRATIONS
// ======================================================
import GoogleAnalytics from "@/components/integrations/GoogleAnalytics";
import OneSignal from "@/components/integrations/OneSignal";

// ======================================================
// SECTION 3: MAIN APPLICATION COMPONENT
// सभी Pages पर Common Layout लागू करना
// ======================================================
export default function App({ Component, pageProps }) {
  return (
    <>
      {/* -----------------------------------------------
          SECTION 3.1: GLOBAL HEAD SETTINGS
      ------------------------------------------------ */}
      <Head>
        <meta name="theme-color" content="#EA580C" />
        <meta
          name="viewport"
          content="width=device-width, initial-scale=1"
        />
      </Head>

      {/* -----------------------------------------------
          SECTION 3.2: ANALYTICS AND NOTIFICATION SERVICES
      ------------------------------------------------ */}
      <GoogleAnalytics />
      <OneSignal />

      {/* -----------------------------------------------
          SECTION 3.3: WEBSITE HEADER AND ANNOUNCEMENT
          Language Selector अब SiteHeader के अंदर है
      ------------------------------------------------ */}
      <AnnouncementTicker />
      <SiteHeader />
      {/* GLOBAL PANCHANG STRIP: ALL PAGES */}
      <PanchangStrip />
      <BackToHome />
      {/* -----------------------------------------------
          SECTION 3.4: CURRENT PAGE CONTENT
      ------------------------------------------------ */}
      <Component {...pageProps} />

      {/* -----------------------------------------------
          SECTION 3.5: FOOTER AND MOBILE NAVIGATION
      ------------------------------------------------ */}
      <SiteFooter />
      <MobileBottomNav />
    </>
  );
}
