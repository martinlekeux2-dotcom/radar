import { revalidatePath } from "next/cache";
import { readJson, withAdmin } from "../../../../src/lib/admin-api";
import { isHttpUrl } from "../../../../src/lib/content-config";
import { isLiveTitleColor, normalizeLiveTitleColor } from "../../../../src/lib/live-config";

const emptyLiveUpdate = {
  title: "",
  copy: "",
  cover_image_url: null,
  cover_image_caption: null,
  featured_article_published_at: null,
  timeline: [],
};

function validateLiveUpdate(body) {
  const title = typeof body.title === "string" ? body.title.trim() : "";
  const copy = typeof body.copy === "string" ? body.copy.trim() : "";
  const coverImageUrl = typeof body.cover_image_url === "string" ? body.cover_image_url.trim() : "";
  const coverImageCaption = typeof body.cover_image_caption === "string" ? body.cover_image_caption.trim() : "";
  const timelineEntries = Array.isArray(body.timeline) ? body.timeline.slice(0, 30) : [];
  if (timelineEntries.some((entry) => !entry || typeof entry !== "object")) {
    return { error: "Une actualisation du LIVE n’est pas valide." };
  }
  const invalidColorIndex = timelineEntries.findIndex((entry) =>
    entry.color !== undefined && !isLiveTitleColor(entry.color),
  );
  if (invalidColorIndex !== -1) {
    return { error: `La couleur du titre de l’actualisation ${invalidColorIndex + 1} n’est pas valide.` };
  }
  const invalidStatusIndex = timelineEntries.findIndex((entry) =>
    entry.status !== undefined && !["draft", "published"].includes(entry.status),
  );
  if (invalidStatusIndex !== -1) {
    return { error: `Le statut de l’actualisation ${invalidStatusIndex + 1} n’est pas valide.` };
  }
  const timeline = timelineEntries.map((entry) => ({
    time: typeof entry.time === "string" ? entry.time.trim().slice(0, 5) : "",
    title: typeof entry.title === "string" ? entry.title.trim().slice(0, 120) : "",
    copy: typeof entry.copy === "string" ? entry.copy.trim() : "",
    color: normalizeLiveTitleColor(entry.color),
    status: entry.status === "draft" ? "draft" : "published",
  }));
  const incompletePublishedIndex = timeline.findIndex((entry) =>
    entry.status === "published" && (!entry.time || (!entry.title && !entry.copy)),
  );
  if (incompletePublishedIndex !== -1) {
    return { error: `Ajoutez une heure et un titre ou un texte à l’actualisation ${incompletePublishedIndex + 1} avant de la publier.` };
  }

  if (!title || !copy) {
    return { error: "Un titre et un texte sont nécessaires pour publier l’information « En direct »." };
  }
  if (title.length > 120 || copy.length > 600 || coverImageUrl.length > 2048 || coverImageCaption.length > 300) {
    return { error: "L’information « En direct » dépasse la longueur autorisée." };
  }
  if (coverImageUrl && !isHttpUrl(coverImageUrl)) {
    return { error: "La photo du LIVE doit utiliser une URL HTTP ou HTTPS valide." };
  }

  return {
    liveUpdate: {
      id: 1,
      title,
      copy,
      cover_image_url: coverImageUrl || null,
      cover_image_caption: coverImageCaption || null,
      timeline,
      is_published: true,
      updated_at: new Date().toISOString(),
    },
  };
}

export async function GET(request) {
  return withAdmin(request, async ({ db }) => {
    let timelineAvailable = true;
    let coverImageAvailable = true;
    let featuredArticlePublishedAtAvailable = true;
    let columns = ["title", "copy", "cover_image_url", "cover_image_caption", "featured_article_published_at", "timeline"];
    let { data, error } = await db
      .from("live_update")
      .select(columns.join(", "))
      .eq("id", 1)
      .maybeSingle();

    if (error?.message?.includes("cover_image_url") || error?.message?.includes("cover_image_caption")) {
      coverImageAvailable = false;
      columns = columns.filter((column) => column !== "cover_image_url" && column !== "cover_image_caption");
      ({ data, error } = await db
        .from("live_update")
        .select(columns.join(", "))
        .eq("id", 1)
        .maybeSingle());
    }

    if (error?.message?.includes("featured_article_published_at")) {
      featuredArticlePublishedAtAvailable = false;
      columns = columns.filter((column) => column !== "featured_article_published_at");
      ({ data, error } = await db
        .from("live_update")
        .select(columns.join(", "))
        .eq("id", 1)
        .maybeSingle());
    }

    if (error?.message?.includes("timeline")) {
      timelineAvailable = false;
      columns = columns.filter((column) => column !== "timeline");
      ({ data, error } = await db
        .from("live_update")
        .select(columns.join(", "))
        .eq("id", 1)
        .maybeSingle());
    }

    if (error) {
      return Response.json({ error: `Impossible de charger l’information « En direct » : ${error.message}` }, { status: 500 });
    }
    return Response.json({
      liveUpdate: {
        ...(data ?? emptyLiveUpdate),
        cover_image_url: data?.cover_image_url ?? null,
        cover_image_caption: data?.cover_image_caption ?? null,
        featured_article_published_at: data?.featured_article_published_at ?? null,
        timeline: data?.timeline ?? [],
        cover_image_available: coverImageAvailable,
        featured_article_published_at_available: featuredArticlePublishedAtAvailable,
        timeline_available: timelineAvailable,
      },
    });
  });
}

export async function PUT(request) {
  return withAdmin(request, async ({ db }) => {
    const body = await readJson(request);
    if (body.error) return body.error;
    const validated = validateLiveUpdate(body.data);
    if (validated.error) return Response.json({ error: validated.error }, { status: 400 });

    const { data: currentLiveUpdate, error: currentLiveUpdateError } = await db
      .from("live_update")
      .select("featured_article_published_at")
      .eq("id", 1)
      .maybeSingle();
    const featuredArticlePublishedAtAvailable = !currentLiveUpdateError?.message?.includes("featured_article_published_at");
    if (currentLiveUpdateError && featuredArticlePublishedAtAvailable) {
      return Response.json({ error: `Impossible de préserver la date de publication du LIVE : ${currentLiveUpdateError.message}` }, { status: 500 });
    }
    if (featuredArticlePublishedAtAvailable) {
      validated.liveUpdate.featured_article_published_at = currentLiveUpdate?.featured_article_published_at ?? null;
    }
    const outputColumns = ["title", "copy", "cover_image_url", "cover_image_caption", "timeline"];
    if (featuredArticlePublishedAtAvailable) outputColumns.push("featured_article_published_at");

    const { data, error } = await db
      .from("live_update")
      .upsert(validated.liveUpdate)
      .select(outputColumns.join(", "))
      .single();

    if (error?.message?.includes("cover_image_url") || error?.message?.includes("cover_image_caption")) {
      return Response.json({
        error: "La photo du LIVE n’est pas activée : appliquez la migration supabase/migrations/20261208_live_update_cover_image.sql dans Supabase, puis réessayez.",
      }, { status: 503 });
    }

    if (error?.message?.includes("timeline")) {
      return Response.json({
        error: "Les actualisations ne sont pas enregistrées : appliquez la migration supabase/migrations/20261208_live_update_timeline.sql dans Supabase, puis réessayez.",
      }, { status: 503 });
    }

    if (error?.message?.includes("featured_article_published_at")) {
      return Response.json({
        error: "La date de la dernière mise à la une n’est pas activée : appliquez la migration supabase/migrations/20261208_live_update_featured_article_published_at.sql dans Supabase, puis réessayez.",
      }, { status: 503 });
    }

    if (error) {
      return Response.json({ error: `Impossible d’enregistrer l’information « En direct » : ${error.message}` }, { status: 500 });
    }
    revalidatePath("/", "page");
    revalidatePath("/direct", "page");
    return Response.json({
      liveUpdate: {
        ...data,
        featured_article_published_at_available: featuredArticlePublishedAtAvailable,
      },
    });
  });
}
