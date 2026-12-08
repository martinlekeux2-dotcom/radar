import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { renderInlineMarkdown } from "../components/article-content";
import LiveQuestionForm from "../components/live-question-form";
import { getPublishedLiveQuestions, getPublishedLiveUpdate } from "../../src/lib/public-content";
import { getLiveTimeMinutes, normalizeLiveQuotes, normalizeLiveTitleColor } from "../../src/lib/live-config";

function formatLiveTime(value) {
  if (!value) return "";
  return new Intl.DateTimeFormat("fr-FR", {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone: "Europe/Paris",
  }).format(new Date(value));
}

function getLiveEventMinutes(event) {
  const time = event.type === "question" ? formatLiveTime(event.question.answered_at) : event.entry.time;
  return getLiveTimeMinutes(time);
}

function getLiveEvents(timeline, questions) {
  const updates = timeline.map((entry, index) => ({
    type: "update",
    entry,
    key: `update-${index}`,
    index,
    position: Number.isInteger(entry.position) ? entry.position : index,
  }));
  const hasSavedOrder = timeline.length > 0
    && timeline.every((entry) => Number.isInteger(entry.position) && entry.position >= 0)
    && new Set(timeline.map((entry) => entry.position)).size === timeline.length;

  if (hasSavedOrder) {
    updates.sort((a, b) => {
      const timeDifference = getLiveEventMinutes(b) - getLiveEventMinutes(a);
      return timeDifference || a.position - b.position;
    });
    const questionsByPosition = Array.from({ length: updates.length + 1 }, () => []);
    for (const question of questions) {
      const event = { type: "question", question, key: `question-${question.id}` };
      const questionMinutes = getLiveEventMinutes(event);
      const position = updates.reduce(
        (count, update) => count + (getLiveEventMinutes(update) >= questionMinutes ? 1 : 0),
        0,
      );
      questionsByPosition[position].push(event);
    }

    return questionsByPosition.flatMap((positionQuestions, index) => (
      index < updates.length ? [...positionQuestions, updates[index]] : positionQuestions
    ));
  }

  return [
    ...updates,
    ...questions.map((question) => ({ type: "question", question, key: `question-${question.id}` })),
  ].sort((a, b) => {
    const timeDifference = getLiveEventMinutes(b) - getLiveEventMinutes(a);
    if (timeDifference !== 0) return timeDifference;
    if (a.type === "update" && b.type === "update") return b.index - a.index;
    return 0;
  });
}

function LiveFeedEvents({ events }) {
  return (
    <div className="direct-feed">
      {events.map((event) => {
        if (event.type === "question") {
          const { question } = event;
          return (
            <article className="direct-event direct-question-event" key={event.key}>
              <div className="direct-event-meta">
                <time className="direct-event-time" dateTime={question.answered_at}>{formatLiveTime(question.answered_at)}</time>
              </div>
              <div className="direct-event-content">
                <h2>Vos interrogations</h2>
                <p>{question.question}</p>
                <p className="direct-question-answer-label">Réponse de la rédaction</p>
                <p>{renderInlineMarkdown(question.answer)}</p>
              </div>
            </article>
          );
        }

        const { entry } = event;
        return (
          <article className="direct-event" key={event.key}>
            <div className="direct-event-meta">
              <time className="direct-event-time" dateTime={entry.time}>{entry.time}</time>
            </div>
            <div className="direct-event-content">
              {entry.title && <h2 style={{ color: normalizeLiveTitleColor(entry.color) }}>{normalizeLiveQuotes(entry.title)}</h2>}
              {entry.image_url && (
                <figure className="direct-event-image">
                  <img
                    src={entry.image_url}
                    alt={normalizeLiveQuotes(entry.title) || "Photo de l’actualisation"}
                    loading="lazy"
                    decoding="async"
                  />
                </figure>
              )}
              {entry.copy && <p>{renderInlineMarkdown(normalizeLiveQuotes(entry.copy))}</p>}
              {entry.link_url && (
                <Link className="direct-event-article-link" href={entry.link_url}>
                  Lire l’article
                </Link>
              )}
            </div>
          </article>
        );
      })}
    </div>
  );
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
  const timeline = Array.isArray(liveUpdate?.timeline) ? liveUpdate.timeline : [];
  const liveQuestions = liveQuestionResult;
  const liveEvents = getLiveEvents(timeline, liveQuestions);

  if (!liveUpdate) {
    return (
      <main className="direct-page page-shell">
        <Link className="direct-back" href="/"><ArrowLeft size={16} /> Retour à l’accueil</Link>
        <h1>LIVE</h1>
        <p>Aucun live n’est actuellement publié.</p>
        <LiveQuestionForm />
        {liveEvents.length > 0 && (
          <section className="direct-timeline" aria-label="Questions répondues">
            <h2 className="direct-timeline-title">Le fil du LIVE</h2>
            <LiveFeedEvents events={liveEvents} />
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
          <h1>{normalizeLiveQuotes(liveUpdate.title)}</h1>
          {liveUpdate.copy && <p className="direct-intro">{normalizeLiveQuotes(liveUpdate.copy)}</p>}
          {liveUpdate.cover_image_url && (
            <figure className="direct-cover">
              <img
                src={liveUpdate.cover_image_url}
                alt={normalizeLiveQuotes(liveUpdate.cover_image_caption || liveUpdate.title)}
              />
              {liveUpdate.cover_image_caption && <figcaption>{normalizeLiveQuotes(liveUpdate.cover_image_caption)}</figcaption>}
            </figure>
          )}
        </div>
      </header>
      <LiveQuestionForm />
      <section className="direct-timeline" aria-label="Déroulé du direct">
        <h2 className="direct-timeline-title">Le fil du LIVE</h2>
        <LiveFeedEvents events={liveEvents} />
        {!liveEvents.length ? (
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
