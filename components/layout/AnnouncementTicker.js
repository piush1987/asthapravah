
import siteConfig from "@/data/siteConfig";

export default function AnnouncementTicker() {
  const { announcement } = siteConfig;

  if (!announcement.enabled || !announcement.text.trim()) {
    return null;
  }

  const message = (
    <span className="announcement-message">
      <span aria-hidden="true" className="mr-3">✦</span>
      {announcement.text}
    </span>
  );

  return (
    <div className="announcement-bar" role="status">
      <div className="announcement-track">
        {[0, 1, 2, 3].map((item) => (
          <div key={item} className="announcement-copy">
            {announcement.link ? (
              <a href={announcement.link} target="_blank" rel="noopener noreferrer">
                {message}
              </a>
            ) : (
              message
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
