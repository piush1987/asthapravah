import Script from "next/script";
import siteConfig from "@/data/siteConfig";

export default function OneSignal() {
  const appId = siteConfig.integrations.oneSignalAppId?.trim();

  if (!appId) return null;

  return (
    <>
      <Script id="onesignal-init" strategy="afterInteractive">
        {`
          window.OneSignalDeferred = window.OneSignalDeferred || [];
          window.OneSignalDeferred.push(async function(OneSignal) {
            await OneSignal.init({
              appId: '${appId}',
              notifyButton: {
                enable: false
              }
            });
          });
        `}
      </Script>

      <Script
        src="https://cdn.onesignal.com/sdks/web/v16/OneSignalSDK.page.js"
        strategy="afterInteractive"
      />
    </>
  );
}