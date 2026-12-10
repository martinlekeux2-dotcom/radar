export const mainMenuSections = [
  { label: "Région", slug: "region" },
  { label: "Monde", slug: "monde" },
  { label: "Politique", slug: "politique" },
  { label: "Sport", slug: "sport" },
  { label: "Société", slug: "societe" },
  { label: "Culture", slug: "culture" },
  { label: "Éco/Conso", slug: "eco-conso" },
];

export const quickInfoIcons = [
  { value: "lightbulb", label: "Idée" },
  { value: "leaf", label: "Environnement" },
  { value: "location", label: "Lieu" },
  { value: "energy", label: "Énergie" },
];

export const articleVideoMarkers = {
  1: "[[video_1]]",
  2: "[[video_2]]",
};

export function slugifyContent(value) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export function isHttpUrl(value) {
  if (typeof value !== "string" || !value.trim()) return false;
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

export function getYouTubeVideoId(value) {
  if (!isHttpUrl(value)) return null;

  const url = new URL(value);
  const host = url.hostname.toLowerCase();
  let videoId = null;

  if (host === "youtu.be") {
    videoId = url.pathname.split("/").filter(Boolean)[0];
  } else if (["youtube.com", "www.youtube.com", "m.youtube.com", "youtube-nocookie.com", "www.youtube-nocookie.com"].includes(host)) {
    const segments = url.pathname.split("/").filter(Boolean);
    if (url.pathname === "/watch") {
      videoId = url.searchParams.get("v");
    } else if (["shorts", "embed", "live"].includes(segments[0])) {
      videoId = segments[1];
    }
  }

  return videoId && /^[A-Za-z0-9_-]{11}$/.test(videoId) ? videoId : null;
}
