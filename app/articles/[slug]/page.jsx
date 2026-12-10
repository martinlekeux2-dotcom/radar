import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { notFound } from "next/navigation";
import ArticleContent, { renderInlineMarkdown } from "../../components/article-content";
import { getPublishedArticle } from "../../../src/lib/public-content";
import { formatArticleDate } from "../../../src/lib/date-format";
import { getYouTubeVideoId } from "../../../src/lib/content-config";

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const article = await getPublishedArticle(slug);
  if (!article) return {};
  return {
    title: article.title,
    description: article.excerpt ?? "",
  };
}

export default async function ArticlePage({ params }) {
  const { slug } = await params;
  const article = await getPublishedArticle(slug);
  if (!article) notFound();

  return (
    <main className="article-page page-shell">
      <Link className="inline-flex items-center gap-2 text-sm font-bold" href="/">
        <ArrowLeft size={16} aria-hidden="true" /> Retour à l’accueil
      </Link>
      <article>
        <p className="eyebrow mb-3 mt-10">{article.category}{article.location ? ` · ${article.location}` : ""}</p>
        <h1 className="headline">{article.title}</h1>
        {article.excerpt && <p className="article-excerpt">{renderInlineMarkdown(article.excerpt)}</p>}
        <p className="article-byline">
          {article.author_name ? `Par ${article.author_name} · ` : ""}
          {article.published_at && (
            <time dateTime={article.published_at}>{formatArticleDate(article.published_at)}</time>
          )}
        </p>
        {article.cover_image_url && (
          <figure className="article-cover-figure">
            <img className="article-cover" src={article.cover_image_url} alt={article.cover_image_caption || ""} />
            {article.cover_image_caption && <figcaption>{article.cover_image_caption}</figcaption>}
          </figure>
        )}
        <ArticleContent content={article.content} />
        {(article.video_url_1 || article.video_url_2) && (
          <div className="article-videos">
            {[article.video_url_1, article.video_url_2].filter(Boolean).map((videoUrl) => {
              const youtubeVideoId = getYouTubeVideoId(videoUrl);
              return (
                <figure className="article-video" key={videoUrl}>
                  {youtubeVideoId ? (
                    <iframe
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                      allowFullScreen
                      loading="lazy"
                      referrerPolicy="strict-origin-when-cross-origin"
                      src={`https://www.youtube-nocookie.com/embed/${youtubeVideoId}?playsinline=1`}
                      title={`Vidéo YouTube de l’article : ${article.title}`}
                    />
                  ) : (
                    <video controls playsInline preload="metadata" src={videoUrl}>Votre navigateur ne peut pas lire cette vidéo.</video>
                  )}
                </figure>
              );
            })}
          </div>
        )}
        {article.callout && (
          <aside className="article-callout">
            {article.callout.split(/\n{2,}/).filter((paragraph) => paragraph.trim()).map((paragraph, index) => (
              <p key={index}>{renderInlineMarkdown(paragraph.trim())}</p>
            ))}
          </aside>
        )}
      </article>
    </main>
  );
}
