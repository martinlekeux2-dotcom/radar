import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { renderInlineMarkdown } from "../components/article-content";
import LiveQuestionForm from "../components/live-question-form";
import { getPublishedLiveQuestions, getPublishedLiveUpdate } from "../../src/lib/public-content";
import { normalizeLiveTitleColor } from "../../src/lib/live-config";

function formatLiveTime(value) {
  if (!value) return "";
  return new Intl.DateTimeFormat("fr-FR", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Paris",
  }).format(new Date(value));
}

function LiveQuestionEvents({ questions }) {
  return questions.map((question) => (
    <article className="direct-event direct-question-event" key={question.id}>
      <div className="direct-event-meta">
        <time className="direct-event-time" dateTime={question.answered_at}>{formatLiveTime(question.answered_at)}</time>
      </div>
      <div className="direct-event-content">
        <h2>Question d’un lecteur</h2>
        <p>{question.question}</p>
        <p className="direct-question-answer-label">Réponse de la rédaction</p>
        <p>{renderInlineMarkdown(question.answer)}</p>
      </div>
    </article>
  ));
}

export const metadata = {
  title: "LIVE",
};

export default async function DirectPage() {
  const [liveUpdate, liveQuestionResult] = await Promise.all([
    getPublishedLiveUpdate(),
    getPublishedLiveQuestions(),
  ]);
  const liveUpdateTimestamp = liveUpdate?.featured_article_published_at || liveUpdate?.updated_at;
  const timeline = Array.isArray(liveUpdate?.timeline) ? [...liveUpdate.timeline].reverse() : [];
  const liveQuestions = liveQuestionResult;

  if (!liveUpdate) {
    return (
      <main className="direct-page page-shell">
        <Link className="direct-back" href="/"><ArrowLeft size={16} /> Retour à l’accueil</Link>
        <h1>LIVE</h1>
        <p>Aucun live n’est actuellement publié.</p>
        <LiveQuestionForm />
        {liveQuestions.length > 0 && (
          <section className="direct-timeline" aria-label="Questions répondues">
            <h2 className="direct-timeline-title">Le fil du LIVE</h2>
            <LiveQuestionEvents questions={liveQuestions} />
          </section>
        )}
      </main>
    );
  }

  return (
    <main className="direct-page page-shell">
      <Link className="direct-back" href="/"><ArrowLeft size={16} /> Retour à l’accueil</Link>
      <header className="direct-header">
        <div className="direct-header-copy">
          <div className="direct-status">
            <span className="live-radar-icon" aria-hidden="true"><span /></span>
            <span>LIVE EN COURS</span>
          </div>
          <time className="direct-time" dateTime={liveUpdateTimestamp}>
            Dernière mise à jour : {formatLiveTime(liveUpdateTimestamp)}
          </time>
          <h1>{liveUpdate.title}</h1>
          {liveUpdate.copy && <p className="direct-intro">{liveUpdate.copy}</p>}
          {liveUpdate.cover_image_url && (
            <figure className="direct-cover">
              <img
                src={liveUpdate.cover_image_url}
                alt={liveUpdate.cover_image_caption || liveUpdate.title}
              />
              {liveUpdate.cover_image_caption && <figcaption>{liveUpdate.cover_image_caption}</figcaption>}
            </figure>
          )}
        </div>
      </header>
      <LiveQuestionForm />
      <section className="direct-timeline" aria-label="Déroulé du direct">
        <h2 className="direct-timeline-title">Le fil du LIVE</h2>
        <LiveQuestionEvents questions={liveQuestions} />
        {timeline.length ? timeline.map((entry, index) => (
          <article className="direct-event" key={`${entry.time}-${index}`}>
            <div className="direct-event-meta">
              <time className="direct-event-time" dateTime={entry.time}>{entry.time}</time>
            </div>
            <div className="direct-event-content">
              {entry.title && <h2 style={{ color: normalizeLiveTitleColor(entry.color) }}>{entry.title}</h2>}
              {entry.copy && <p>{renderInlineMarkdown(entry.copy)}</p>}
            </div>
          </article>
        )) : !liveQuestions.length ? (
          <p className="direct-empty">
            {liveUpdate.timeline_available === false
              ? "Le déroulé des actualisations n’est pas encore disponible."
              : "Les premières actualisations seront publiées ici."}
          </p>
        ) : null}
      </section>
    </main>
  );
}
