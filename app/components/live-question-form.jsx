"use client";

import { useState } from "react";
import { Send } from "lucide-react";

export default function LiveQuestionForm() {
  const [question, setQuestion] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function submitQuestion(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");

    try {
      const response = await fetch("/api/live-questions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question }),
      });
      const result = await response.json();
      if (!response.ok) {
        throw new Error(typeof result.error === "string" ? result.error : "Impossible d’envoyer la question.");
      }

      setQuestion("");
      setNotice("Merci, votre question a été envoyée à la rédaction.");
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Impossible d’envoyer la question.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="direct-question-box" aria-labelledby="direct-question-title">
      <div>
        <p className="direct-question-eyebrow">Échangez avec la rédaction</p>
        <h2 id="direct-question-title">Votre question à la rédaction</h2>
        <p>Les questions sont examinées avant publication avec la réponse. N’incluez pas d’informations personnelles.</p>
      </div>
      <form className="direct-question-form" onSubmit={submitQuestion}>
        <label htmlFor="direct-question">Votre question</label>
        <textarea
          id="direct-question"
          maxLength={2000}
          onChange={(event) => setQuestion(event.target.value)}
          placeholder="Écrivez votre question ici…"
          required
          rows={4}
          value={question}
        />
        {error && <p className="direct-question-error" role="alert">{error}</p>}
        {notice && <p className="direct-question-notice" role="status">{notice}</p>}
        <button className="direct-question-submit" disabled={busy || !question.trim()} type="submit">
          <Send size={16} aria-hidden="true" />
          {busy ? "Envoi…" : "Envoyer la question"}
        </button>
      </form>
    </section>
  );
}
