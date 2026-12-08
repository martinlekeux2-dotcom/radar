import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { getPublishedLiveUpdate } from "../../src/lib/public-content";

function formatLiveTime(value) {
  if (!value) return "";
  return new Intl.DateTimeFormat("fr-FR", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Paris",
  }).format(new Date(value));
}

export const metadata = {
  title: "LIVE",
};

export default async function DirectPage() {
  const liveUpdate = await getPublishedLiveUpdate();
  const timeline = Array.isArray(liveUpdate?.timeline) ? [...liveUpdate.timeline].reverse() : [];

  if (!liveUpdate) {
    return (
      <main className="direct-page page-shell">
        <Link className="direct-back" href="/"><ArrowLeft size={16} /> Retour à l’accueil</Link>
        <h1>LIVE</h1>
        <p>Aucun live n’est actuellement publié.</p>
      </main>
    );
  }

  return (
    <main className="direct-page page-shell">
      <Link className="direct-back" href="/"><ArrowLeft size={16} /> Retour à l’accueil</Link>
      <header className="direct-header">
        <div className="direct-status">
          <span className="live-radar-icon" aria-hidden="true"><span /></span>
          <span>LIVE EN COURS</span>
        </div>
        <time className="direct-time" dateTime={liveUpdate.updated_at}>
          Mis à jour à {formatLiveTime(liveUpdate.updated_at)}
        </time>
        <h1>{liveUpdate.title}</h1>
        {liveUpdate.copy && <p className="direct-intro">{liveUpdate.copy}</p>}
      </header>
      <section className="direct-timeline" aria-label="Déroulé du direct">
        <h2 className="direct-timeline-title">Le fil du LIVE</h2>
        {timeline.length ? timeline.map((entry, index) => (
          <article className="direct-event" key={`${entry.time}-${index}`}>
            <div className="direct-event-meta">
              <time className="direct-event-time" dateTime={entry.time}>{entry.time}</time>
              {index === 0 && <span className="direct-event-latest">Dernière mise à jour</span>}
            </div>
            <div className="direct-event-content" style={{ color: entry.color || "#171717" }}>
              {entry.title && <h2>{entry.title}</h2>}
              {entry.copy && <p>{entry.copy}</p>}
            </div>
          </article>
        )) : (
          <p className="direct-empty">
            {liveUpdate.timeline_available === false
              ? "Le déroulé des actualisations n’est pas encore disponible."
              : "Les premières actualisations seront publiées ici."}
          </p>
        )}
      </section>
    </main>
  );
}
