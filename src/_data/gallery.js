const gallery = require("../../content/gallery.json");

function assetPath(value) {
  return typeof value === "string" && /^\/assets\/[\w./-]+$/.test(value) && !value.includes("..");
}

for (const item of gallery.items) {
  if (!["image", "video"].includes(item.type) || !assetPath(item.src)) {
    throw new Error("Gallery items must use an image or video from /assets/.");
  }
  if (!item.id || !item.title || !item.alt || !item.caption) {
    throw new Error("Gallery items need an id, title, alt text and caption.");
  }
  if (item.type === "video" && !assetPath(item.poster)) {
    throw new Error("Gallery videos need a local poster image.");
  }
  if (item.captions && !assetPath(item.captions)) {
    throw new Error("Gallery captions must use a local WebVTT file.");
  }
}

const dateFormat = new Intl.DateTimeFormat("en-AU", {
  day: "numeric", month: "short", year: "numeric", timeZone: "Australia/Melbourne"
});

const social = gallery.social.map((post) => {
  const url = new URL(post.url);
  const instagram = post.provider === "instagram" &&
    url.hostname === "www.instagram.com" && /^\/(p|reel)\/[\w-]+\/$/.test(url.pathname);
  const facebook = post.provider === "facebook" &&
    url.hostname === "www.facebook.com" && /^\/YarraRiverDragons\/videos\/\d+\/?$/.test(url.pathname);
  if (url.protocol !== "https:" || (!instagram && !facebook)) {
    throw new Error("Gallery social posts need a supported public post URL.");
  }
  const date = new Date(post.publishedDate + "T12:00:00Z");
  if (!post.title || Number.isNaN(date.valueOf())) {
    throw new Error("Gallery social posts need a title and publication date.");
  }
  return { ...post, providerLabel: instagram ? "Instagram" : "Facebook", dateLabel: dateFormat.format(date) };
});

module.exports = { items: gallery.items, social };
