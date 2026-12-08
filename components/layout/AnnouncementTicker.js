
import siteConfig from "@/data/siteConfig";

export default function AnnouncementTicker() {
  const announcements = (
    siteConfig.liveStream?.announcements || []
  ).filter(
    (item) =>
      item.enabled &&
      (item.title?.trim() || item.description?.trim())
  );

  if (announcements.length === 0) {
    return null;
  }

  const renderAnnouncements = (copy) => (
    <div className="ticker-content" key={copy}>
      {announcements.map((item, index) => {
        const message = (
          <span className="announcement-message">
            <span aria-hidden="true" className="mr-3 text-[#e8c77e]">
              ✦
            </span>

            {item.title && (
              <strong className="mr-2 font-bold text-[#f5d995]">
                {item.title}
              </strong>
            )}

            {item.description && (
              <span>{item.description}</span>
            )}
          </span>
        );

        return (
          <span
            key={item.id || `${copy}-${index}`}
            className="inline-flex shrink-0 items-center"
          >
            {item.link ? (
              <a
                href={item.link}
                target="_blank"
                rel="noopener noreferrer"
              >
                {message}
              </a>
            ) : (
              message
            )}
          </span>
        );
      })}
    </div>
  );

  return (
    <div
      className="announcement-ticker"
      role="region"
      aria-label="महत्वपूर्ण घोषणाएँ"
    >
      <div className="ticker-track">
        {renderAnnouncements("first")}
        {/*{renderAnnouncements("second")}*/}
      </div>
    </div>
  );
}
