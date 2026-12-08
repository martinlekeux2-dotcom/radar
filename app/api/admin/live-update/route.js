import { revalidatePath } from "next/cache";
import { readJson, withAdmin } from "../../../../src/lib/admin-api";
import { isHttpUrl } from "../../../../src/lib/content-config";
import { isLiveTitleColor, normalizeLiveQuotes, normalizeLiveTitleColor } from "../../../../src/lib/live-config";

const emptyLiveUpdate = {
  title: "",
  copy: "",
  updated_at: null,
  cover_image_url: null,
  cover_image_caption: null,
  featured_article_published_at: null,
  timeline: [],
};

function validateLiveUpdate(body) {
  const title = typeof body.title === "string" ? normalizeLiveQuotes(body.title.trim()) : "";
  const copy = typeof body.copy === "string" ? normalizeLiveQuotes(body.copy.trim()) : "";
  const coverImageUrl = typeof body.cover_image_url === "string" ? body.cover_image_url.trim() : "";
  const coverImageCaption = typeof body.cover_image_caption === "string"
    ? normalizeLiveQuotes(body.cover_image_caption.trim())
    : "";
  const expectedUpdatedAt = typeof body.updated_at === "string" && body.updated_at ? body.updated_at : null;
  const timelineEntries = Array.isArray(body.timeline) ? body.timeline : [];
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
  const invalidImageIndex = timelineEntries.findIndex((entry) => {
    if (entry.image_url === undefined || entry.image_url === null || entry.image_url === "") return false;
    const imageUrl = typeof entry.image_url === "string" ? entry.image_url.trim() : "";
    return !imageUrl || imageUrl.length > 2048 || !isHttpUrl(imageUrl);
  });
  if (invalidImageIndex !== -1) {
    return { error: `La photo de l’actualisation ${invalidImageIndex + 1} doit être une URL HTTP ou HTTPS valide de 2 048 caractères maximum.` };
  }
  const invalidLinkIndex = timelineEntries.findIndex((entry) => {
    if (entry.link_url === undefined || entry.link_url === null || entry.link_url === "") return false;
    const linkUrl = typeof entry.link_url === "string" ? entry.link_url.trim() : "";
    return !linkUrl || linkUrl.length > 2048 || !isHttpUrl(linkUrl);
  });
  if (invalidLinkIndex !== -1) {
    return { error: `Le lien de l’actualisation ${invalidLinkIndex + 1} doit être une URL HTTP ou HTTPS valide de 2 048 caractères maximum.` };
  }
  const timeline = timelineEntries.map((entry, position) => ({
    time: typeof entry.time === "string" ? entry.time.trim().slice(0, 5) : "",
    title: typeof entry.title === "string" ? normalizeLiveQuotes(entry.title.trim()).slice(0, 120) : "",
    copy: typeof entry.copy === "string" ? normalizeLiveQuotes(entry.copy.trim()) : "",
    image_url: typeof entry.image_url === "string" ? entry.image_url.trim() || null : null,
    link_url: typeof entry.link_url === "string" ? entry.link_url.trim() || null : null,
    position,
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
    expectedUpdatedAt,
    liveUpdate: {
      id: 1,
      title,
      copy,
      cover_image_url: coverImageUrl || null,
      cover_image_caption: coverImageCaption || null,
      timeline,
      is_published: true,
      updated_at: new Date(
        Math.max(Date.now(), (Date.parse(expectedUpdatedAt) || 0) + 1),
      ).toISOString(),
    },
  };
}

function staleLiveUpdateResponse() {
  return Response.json({
    error: "Le LIVE a été modifié depuis son chargement, probablement dans un autre onglet ou compte. Vos changements ne sont pas enregistrés : rechargez l’admin avant de réessayer.",
  }, { status: 409 });
}

export async function GET(request) {
  return withAdmin(request, async ({ db }) => {
    let timelineAvailable = true;
    let coverImageAvailable = true;
    let featuredArticlePublishedAtAvailable = true;
    let columns = ["title", "copy", "updated_at", "cover_image_url", "cover_image_caption", "featured_article_published_at", "timeline"];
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
        updated_at: data?.updated_at ?? null,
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

    let { data: currentLiveUpdate, error: currentLiveUpdateError } = await db
      .from("live_update")
      .select("featured_article_published_at, updated_at")
      .eq("id", 1)
      .maybeSingle();
    let featuredArticlePublishedAtAvailable = true;
    if (currentLiveUpdateError?.message?.includes("featured_article_published_at")) {
      featuredArticlePublishedAtAvailable = false;
      ({ data: currentLiveUpdate, error: currentLiveUpdateError } = await db
        .from("live_update")
        .select("updated_at")
        .eq("id", 1)
        .maybeSingle());
    }
    if (currentLiveUpdateError) {
      return Response.json({ error: `Impossible de préserver la date de publication du LIVE : ${currentLiveUpdateError.message}` }, { status: 500 });
    }
    if ((currentLiveUpdate?.updated_at ?? null) !== validated.expectedUpdatedAt) {
      return staleLiveUpdateResponse();
    }
    if (featuredArticlePublishedAtAvailable) {
      validated.liveUpdate.featured_article_published_at = currentLiveUpdate?.featured_article_published_at ?? null;
    }
    const outputColumns = ["title", "copy", "updated_at", "cover_image_url", "cover_image_caption", "timeline"];
    if (featuredArticlePublishedAtAvailable) outputColumns.push("featured_article_published_at");

    let writeQuery = db.from("live_update");
    if (currentLiveUpdate) {
      writeQuery = writeQuery
        .update(validated.liveUpdate)
        .eq("id", 1)
        .eq("updated_at", validated.expectedUpdatedAt);
    } else {
      writeQuery = writeQuery.upsert(validated.liveUpdate);
    }
    const { data, error } = await writeQuery
      .select(outputColumns.join(", "))
      .maybeSingle();

    if (error?.code === "23505") return staleLiveUpdateResponse();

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
    if (!data) return staleLiveUpdateResponse();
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
