import { revalidatePath } from "next/cache";
import { readJson, withAdmin } from "../../../../src/lib/admin-api";
import { isHttpUrl, mainMenuSections } from "../../../../src/lib/content-config";

const articleStatuses = ["draft", "published", "archived"];

function validateArticle(body) {
  const title = typeof body.title === "string" ? body.title.trim() : "";
  const slug = typeof body.slug === "string" ? body.slug.trim() : "";
  const location = typeof body.location === "string" ? body.location.trim() : "";
  const content = typeof body.content === "string" ? body.content : "";
  const callout = typeof body.callout === "string" ? body.callout.trim() : "";
  const videoUrl1 = typeof body.video_url_1 === "string" ? body.video_url_1.trim() : "";
  const videoUrl2 = typeof body.video_url_2 === "string" ? body.video_url_2.trim() : "";
  const videoCaption1 = typeof body.video_caption_1 === "string" ? body.video_caption_1.trim() : "";
  const videoCaption2 = typeof body.video_caption_2 === "string" ? body.video_caption_2.trim() : "";
  const excerpt = typeof body.excerpt === "string" ? body.excerpt.trim() : "";
  const status = body.status;
  const menuSection = typeof body.menu_section === "string" ? body.menu_section.trim() : "";
  const showOnHome = body.show_on_home === undefined ? false : body.show_on_home;
  const pinnedInLatest = body.pinned_in_latest === undefined ? false : body.pinned_in_latest;
  const featuredOnHome = body.featured_on_home === undefined ? false : body.featured_on_home;
  const showAsReportage = body.show_as_reportage === undefined ? false : body.show_as_reportage;
  const syncLiveUpdate = body.sync_live_update === undefined ? false : body.sync_live_update;
  const coverImageUrl = typeof body.cover_image_url === "string" ? body.cover_image_url.trim() : "";
  const menuSectionLabel = mainMenuSections.find((section) => section.slug === menuSection)?.label;
  const category = menuSectionLabel || (typeof body.category === "string" ? body.category.trim() : "") || "Actualité";

  if (!title || !category || !slug) {
    return { error: "Le titre et le slug de l’article sont obligatoires." };
  }
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
    return { error: "Le slug doit contenir uniquement des lettres minuscules, chiffres et tirets." };
  }
  if (!articleStatuses.includes(status)) {
    return { error: "Le statut de l’article n’est pas valide." };
  }
  if (typeof showOnHome !== "boolean") {
    return { error: "Le choix d’affichage sur l’accueil n’est pas valide." };
  }
  if (typeof pinnedInLatest !== "boolean") {
    return { error: "Le choix d’épinglage dans les dernières actualités n’est pas valide." };
  }
  if (typeof featuredOnHome !== "boolean") {
    return { error: "Le choix de l’article à la une n’est pas valide." };
  }
  if (typeof showAsReportage !== "boolean") {
    return { error: "Le choix d’affichage dans les bulles Reportages n’est pas valide." };
  }
  if (typeof syncLiveUpdate !== "boolean") {
    return { error: "Le choix de synchronisation du LIVE n’est pas valide." };
  }
  if (syncLiveUpdate && status === "published" && !excerpt) {
    return { error: "Un chapeau est nécessaire pour mettre cet article à la une du LIVE." };
  }
  if (syncLiveUpdate && status === "published" && !coverImageUrl) {
    return { error: "Une photo de couverture est nécessaire pour mettre cet article à la une du LIVE." };
  }
  if (menuSection && !mainMenuSections.some((section) => section.slug === menuSection)) {
    return { error: "La rubrique choisie dans le menu principal n’est pas valide." };
  }
  if (coverImageUrl && !isHttpUrl(coverImageUrl)) {
    return { error: "L’image de couverture doit utiliser une URL HTTP ou HTTPS valide." };
  }
  if (videoUrl1 && !isHttpUrl(videoUrl1)) {
    return { error: "La première vidéo doit utiliser une URL HTTP ou HTTPS valide." };
  }
  if (videoUrl2 && !isHttpUrl(videoUrl2)) {
    return { error: "La deuxième vidéo doit utiliser une URL HTTP ou HTTPS valide." };
  }

  return {
    article: {
      title,
      slug,
      category,
      content,
      callout: callout || null,
      video_url_1: videoUrl1 || null,
      video_url_2: videoUrl2 || null,
      video_caption_1: videoCaption1 || null,
      video_caption_2: videoCaption2 || null,
      excerpt: excerpt || null,
      location: location || null,
      show_on_home: showOnHome,
      pinned_in_latest: pinnedInLatest,
      featured_on_home: featuredOnHome,
      show_as_reportage: showAsReportage,
      menu_section: menuSection || null,
      status,
      author_name: typeof body.author_name === "string" ? body.author_name.trim() || null : null,
      cover_image_url: coverImageUrl || null,
      cover_image_caption: typeof body.cover_image_caption === "string" ? body.cover_image_caption.trim() || null : null,
      tags: Array.isArray(body.tags)
        ? body.tags.filter((tag) => typeof tag === "string").map((tag) => tag.trim()).filter(Boolean)
        : [],
      published_at: status === "published"
        ? (typeof body.published_at === "string" && body.published_at
          ? body.published_at
          : new Date().toISOString())
        : null,
      updated_at: new Date().toISOString(),
    },
    syncLiveUpdate,
  };
}

async function syncLiveUpdateFromArticle(db, article) {
  const { data, error } = await db
    .from("live_update")
    .update({
      title: article.title,
      copy: article.excerpt || "",
      cover_image_url: article.cover_image_url,
      cover_image_caption: article.cover_image_caption,
      featured_article_published_at: article.published_at,
      is_published: true,
      updated_at: new Date().toISOString(),
    })
    .eq("id", 1)
    .select("id")
    .maybeSingle();

  if (error?.message?.includes("cover_image_url") || error?.message?.includes("cover_image_caption")) {
    return "appliquez la migration supabase/migrations/20261208_live_update_cover_image.sql pour activer la photo du LIVE.";
  }
  if (error?.message?.includes("featured_article_published_at")) {
    return "appliquez la migration supabase/migrations/20261208_live_update_featured_article_published_at.sql pour enregistrer l’heure de publication de la une du LIVE.";
  }
  if (error) return error.message;
  if (!data) return "aucun contenu LIVE n’existe encore.";
  return null;
}

function revalidateArticlePages(slug) {
  revalidatePath("/", "page");
  revalidatePath("/direct", "page");
  revalidatePath(`/articles/${slug}`);
}

export async function GET(request) {
  return withAdmin(request, async ({ db }) => {
    const { data, error } = await db
      .from("articles")
      .select("id, title, slug, excerpt, content, callout, video_url_1, video_url_2, video_caption_1, video_caption_2, category, location, author_name, cover_image_url, cover_image_caption, tags, status, published_at, created_at, updated_at, show_on_home, pinned_in_latest, featured_on_home, show_as_reportage, menu_section")
      .order("updated_at", { ascending: false });

    if (error) {
      return Response.json({ error: `Impossible de charger les articles : ${error.message}` }, { status: 500 });
    }
    return Response.json({ articles: data });
  });
}

export async function POST(request) {
  return withAdmin(request, async ({ db, user }) => {
    const body = await readJson(request);
    if (body.error) return body.error;
    const validated = validateArticle(body.data);
    if (validated.error) return Response.json({ error: validated.error }, { status: 400 });

    const article = {
      ...validated.article,
      featured_on_home: validated.article.status === "published" ? false : validated.article.featured_on_home,
    };
    const { data, error } = await db
      .from("articles")
      .insert({ ...article, author_name: article.author_name ?? (user.user_metadata?.full_name || user.email) })
      .select("id, title")
      .single();
    if (error) {
      return Response.json({ error: `Impossible de créer l’article : ${error.message}` }, { status: 400 });
    }
    if (validated.article.featured_on_home && validated.article.status === "published") {
      const { error: featuredError } = await db.rpc("set_home_featured_article", { target_article_id: data.id });
      if (featuredError) {
        return Response.json({ error: `L’article a été créé, mais sa mise à la une a échoué : ${featuredError.message}` }, { status: 500 });
      }
    }
    const syncWarning = validated.syncLiveUpdate && article.status === "published"
      ? await syncLiveUpdateFromArticle(db, article)
      : null;
    revalidateArticlePages(article.slug);
    return Response.json({
      article: data,
      ...(syncWarning ? { warning: `L’article est publié, mais la synchronisation du LIVE a échoué : ${syncWarning}` } : {}),
    }, { status: 201 });
  });
}

export async function PATCH(request) {
  return withAdmin(request, async ({ db }) => {
    const body = await readJson(request);
    if (body.error) return body.error;
    if (typeof body.data.id !== "string") {
      return Response.json({ error: "L’identifiant de l’article est obligatoire." }, { status: 400 });
    }

    const validated = validateArticle(body.data);
    if (validated.error) return Response.json({ error: validated.error }, { status: 400 });

    const article = {
      ...validated.article,
      featured_on_home: validated.article.status === "published" ? false : validated.article.featured_on_home,
    };
    const { data: existing, error: existingError } = await db
      .from("articles")
      .select("id, featured_on_home")
      .eq("id", body.data.id)
      .maybeSingle();
    if (existingError) {
      return Response.json({ error: `Impossible de vérifier l’article : ${existingError.message}` }, { status: 500 });
    }
    if (!existing) return Response.json({ error: "Cet article n’existe plus." }, { status: 404 });

    const { data, error } = await db
      .from("articles")
      .update(article)
      .eq("id", body.data.id)
      .select("id, title")
      .maybeSingle();
    if (error) {
      return Response.json({ error: `Impossible de modifier l’article : ${error.message}` }, { status: 400 });
    }
    if (!data) return Response.json({ error: "Cet article n’existe plus." }, { status: 404 });
    if (existing.featured_on_home || (validated.article.featured_on_home && validated.article.status === "published")) {
      const { error: featuredError } = await db.rpc("set_home_featured_article", {
        target_article_id: validated.article.featured_on_home && validated.article.status === "published" ? data.id : null,
      });
      if (featuredError) {
        return Response.json({ error: `L’article a été modifié, mais sa mise à la une a échoué : ${featuredError.message}` }, { status: 500 });
      }
    }
    const syncWarning = validated.syncLiveUpdate && article.status === "published"
      ? await syncLiveUpdateFromArticle(db, article)
      : null;
    revalidateArticlePages(article.slug);
    return Response.json({
      article: data,
      ...(syncWarning ? { warning: `L’article est modifié, mais la synchronisation du LIVE a échoué : ${syncWarning}` } : {}),
    });
  });
}

export async function DELETE(request) {
  return withAdmin(request, async ({ db }) => {
    const body = await readJson(request);
    if (body.error) return body.error;
    if (typeof body.data.id !== "string") {
      return Response.json({ error: "L’identifiant de l’article est obligatoire." }, { status: 400 });
    }

    const { data, error } = await db
      .from("articles")
      .delete()
      .eq("id", body.data.id)
      .select("id")
      .maybeSingle();
    if (error) {
      return Response.json({ error: `Impossible de supprimer l’article : ${error.message}` }, { status: 400 });
    }
    if (!data) return Response.json({ error: "Cet article n’existe plus." }, { status: 404 });
    return Response.json({ success: true });
  });
}
