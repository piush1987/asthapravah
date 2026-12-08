
const libraryConfig = {
  enabled: true,
  name: "ग्रंथशाला",
  nameEn: "Digital Library",

  pagination: {
    defaultLimit: 20,
    maxLimit: 50,
  },

  homepage: {
    enabled: true,
    language: "hi",
    maxBooks: 8,
    selectionMode: "admin",
    orderField: "homepageDisplayOrder",
  },

  listing: {
    searchEnabled: true,
    languageFilter: true,
    categoryFilter: true,
    defaultContentType: "book",
  },

  visibility: {
    hideEmptyLanguages: true,
    hideEmptyCategories: true,
    countOnlyPublished: true,
    requireVerifiedRights: true,
  },

  reader: {
    enabled: true,
    formats: ["html", "epub", "pdf"],
    rememberPosition: true,
    bookmarks: true,
  },

  downloads: {
    enabled: true,
    formats: ["pdf", "epub"],
    requireVerifiedRights: true,
  },

  rights: {
    publishableStatuses: [
      "public_domain_verified",
      "open_license_verified",
      "permission_granted",
    ],
    nonPublishableStatuses: [
      "restricted",
      "unknown",
      "unverified",
    ],
  },

  publication: {
    statuses: [
      "draft",
      "pending_review",
      "published",
      "unpublished",
      "rejected",
    ],
  },

  performance: {
    cacheSeconds: 900,
    lazyCover: true,
    searchDebounce: 400,
    apiDefaultLimit: 20,
    apiMaxLimit: 50,
  },

  sources: {
    wikisource: { enabled: true },
    wikibooks: { enabled: true },
    gutenberg: { enabled: true },
    openLibrary: { enabled: true },
    googleBooks: { enabled: true },
    internetArchive: { enabled: true },
  },
};

export default libraryConfig;
