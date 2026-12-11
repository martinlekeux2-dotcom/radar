import { createClient } from "@supabase/supabase-js";

let supabase;

function getPublicClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) return null;

  if (!supabase) {
    supabase = createClient(url, anonKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
  }
  return supabase;
}

async function readRows(query, label) {
  const { data, error } = await query;
  if (error) throw new Error(`Impossible de charger ${label} : ${error.message}`);
  return data ?? [];
}

export async function getPublishedArticles({ homeOnly = false, reportageOnly = false, menuSection = null } = {}) {
  const client = getPublicClient();
  if (!client) return null;

  let query = client
    .from("articles")
    .select("id, title, slug, excerpt, content, category, location, author_name, cover_image_url, cover_image_caption, tags, status, published_at, show_on_home, pinned_in_latest, featured_on_home, show_as_reportage, menu_section")
    .eq("status", "published")
    .order("featured_on_home", { ascending: false })
    .order("published_at", { ascending: false });

  if (homeOnly) query = query.eq("show_on_home", true);
  if (reportageOnly) query = query.eq("show_as_reportage", true);
  if (menuSection) query = query.eq("menu_section", menuSection);
  return readRows(query, "les articles");
}

export async function getPublishedVideos() {
  const client = getPublicClient();
  if (!client) return null;

  const query = client
    .from("videos")
    .select("id, title, slug, description, video_url, thumbnail_url, duration_seconds, category, featured_position, published_at")
    .eq("status", "published")
    .order("featured_position", { ascending: true, nullsFirst: false })
    .order("published_at", { ascending: false });
  return readRows(query, "les vidéos");
}

export async function getPublishedEvents({ all = false } = {}) {
  const client = getPublicClient();
  if (!client) return null;

  let query = client
    .from("events")
    .select("id, title, slug, description, category, venue, city, starts_at, ends_at, ticket_url, image_url, featured_position")
    .eq("status", "published")
    .gte("starts_at", new Date().toISOString());
  if (all) {
    query = query.order("starts_at", { ascending: true });
  } else {
    query = query
      .order("featured_position", { ascending: true, nullsFirst: false })
      .order("starts_at", { ascending: true })
      .limit(3);
  }
  const events = await readRows(query, "les événements");
  if (all) return events;
  const featuredEvents = events.filter((event) => event.featured_position !== null);
  return featuredEvents.length ? featuredEvents : events;
}

export async function getPublishedQuickInfos() {
  const client = getPublicClient();
  if (!client) return null;

  const query = client
    .from("quick_infos")
    .select("id, category, icon, title, copy, position")
    .eq("status", "published")
    .order("position", { ascending: true })
    .order("created_at", { ascending: false });
  return readRows(query, "les infos rapides");
}

export async function getDailyFact() {
  const client = getPublicClient();
  if (!client) return null;

  const { data, error } = await client
    .from("daily_fact")
    .select("value, suffix, description")
    .eq("id", 1)
    .maybeSingle();

  if (error) throw new Error(`Impossible de charger le chiffre du jour : ${error.message}`);
  return data;
}

export async function getPublishedLiveUpdate() {
  const client = getPublicClient();
  if (!client) return null;

  let timelineAvailable = true;
  let coverImageAvailable = true;
  let featuredArticlePublishedAtAvailable = true;
  const readLiveUpdate = () => {
    const columns = ["title", "copy"];
    if (coverImageAvailable) columns.push("cover_image_url", "cover_image_caption");
    if (featuredArticlePublishedAtAvailable) columns.push("featured_article_published_at");
    if (timelineAvailable) columns.push("timeline");
    columns.push("updated_at");
    return client
      .from("live_update")
      .select(columns.join(", "))
      .eq("id", 1)
      .eq("is_published", true)
      .maybeSingle();
  };
  let { data, error } = await readLiveUpdate();

  if (error?.message?.includes("cover_image_url") || error?.message?.includes("cover_image_caption")) {
    coverImageAvailable = false;
    ({ data, error } = await readLiveUpdate());
  }

  if (error?.message?.includes("featured_article_published_at")) {
    featuredArticlePublishedAtAvailable = false;
    ({ data, error } = await readLiveUpdate());
  }

  if (error?.message?.includes("timeline")) {
    timelineAvailable = false;
    ({ data, error } = await readLiveUpdate());
    if (!error && data) {
      data = { ...data, timeline: [], timeline_available: false };
    }
  }

  if (error) throw new Error(`Impossible de charger l’information « En direct » : ${error.message}`);
  if (data) {
    data = {
      ...data,
      cover_image_url: data.cover_image_url ?? null,
      cover_image_caption: data.cover_image_caption ?? null,
      cover_image_available: coverImageAvailable,
      featured_article_published_at: data.featured_article_published_at ?? null,
      featured_article_published_at_available: featuredArticlePublishedAtAvailable,
      timeline: Array.isArray(data.timeline)
        ? data.timeline.filter((entry) => (
            entry
            && typeof entry === "object"
            && (entry.status === undefined || entry.status === null || entry.status === "published")
          ))
        : [],
    };
  }
  return data;
}

export async function getPublishedLiveQuestions() {
  const client = getPublicClient();
  if (!client) return [];

  const { data, error } = await client
    .from("live_questions")
    .select("id, question, answer, created_at, answered_at")
    .eq("status", "answered")
    .order("answered_at", { ascending: false });

  if (error?.code === "42P01" || error?.code === "PGRST205") {
    return [];
  }
  if (error) throw new Error(`Impossible de charger les questions à la rédaction : ${error.message}`);
  return data ?? [];
}

export async function getPublishedAboutUs() {
  const client = getPublicClient();
  if (!client) return null;

  const { data, error } = await client
    .from("about_us")
    .select("title, first_name_1, photo_1_url, photo_1_alt, text_1, first_name_2, photo_2_url, photo_2_alt, text_2, first_name_3, photo_3_url, photo_3_alt, text_3, first_name_4, photo_4_url, photo_4_alt, text_4")
    .eq("id", 1)
    .eq("is_published", true)
    .maybeSingle();

  if (error) throw new Error(`Impossible de charger la section « Qui sommes-nous ? » : ${error.message}`);
  return data;
}

export async function getPublishedArticle(slug) {
  const client = getPublicClient();
  if (!client) return null;

  const { data, error } = await client
    .from("articles")
    .select("id, title, slug, excerpt, content, callout, video_url_1, video_url_2, video_caption_1, video_caption_2, category, location, author_name, cover_image_url, cover_image_caption, published_at")
    .eq("status", "published")
    .eq("slug", slug)
    .maybeSingle();

  if (error) throw new Error(`Impossible de charger l’article : ${error.message}`);
  return data;
}

export async function getPublishedReportages({ homeOnly = false } = {}) {
  const client = getPublicClient();
  if (!client) return null;

  let query = client
    .from("reportages")
    .select("id, title, slug, category, author_name, image_url, image_description, content, position, show_on_home, published_at")
    .eq("status", "published")
    .order("position", { ascending: true })
    .order("published_at", { ascending: false });
  if (homeOnly) query = query.eq("show_on_home", true);
  return readRows(query, "les reportages");
}
