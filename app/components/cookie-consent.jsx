"use client";

import { useEffect, useState } from "react";

const CONSENT_STORAGE_KEY = "radar-cookie-consent";
const OPEN_CONSENT_EVENT = "radar:open-cookie-settings";

export default function CookieConsent() {
  const [isVisible, setIsVisible] = useState(false);
  const [showPreferences, setShowPreferences] = useState(false);
  const [analyticsEnabled, setAnalyticsEnabled] = useState(false);

  useEffect(() => {
    const storedConsent = window.localStorage.getItem(CONSENT_STORAGE_KEY);
    if (!storedConsent) setIsVisible(true);

    const openSettings = () => {
      try {
        const consent = JSON.parse(window.localStorage.getItem(CONSENT_STORAGE_KEY) || "{}");
        setAnalyticsEnabled(consent.analytics === true);
      } catch {
        setAnalyticsEnabled(false);
      }
      setShowPreferences(true);
      setIsVisible(true);
    };

    window.addEventListener(OPEN_CONSENT_EVENT, openSettings);
    return () => window.removeEventListener(OPEN_CONSENT_EVENT, openSettings);
  }, []);

  useEffect(() => {
    if (!isVisible) return undefined;

    const closeOnEscape = (event) => {
      if (event.key === "Escape") setIsVisible(false);
    };

    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [isVisible]);

  const saveConsent = (analytics) => {
    const consent = {
      essential: true,
      analytics,
      updatedAt: new Date().toISOString(),
    };

    window.localStorage.setItem(CONSENT_STORAGE_KEY, JSON.stringify(consent));
    setAnalyticsEnabled(analytics);
    setShowPreferences(false);
    setIsVisible(false);
  };

  if (!isVisible) return null;

  return (
    <aside className="cookie-consent" aria-label="Gestion du consentement aux cookies" role="dialog" aria-modal="false">
      <div className="cookie-consent-inner">
        {!showPreferences ? (
          <>
            <div className="cookie-consent-copy">
              <p className="cookie-consent-title">Votre vie privée compte</p>
              <p>
                Nous utilisons des cookies nécessaires au fonctionnement du site et, avec votre accord,
                des cookies de mesure d&apos;audience pour mieux comprendre son usage.
              </p>
            </div>
            <div className="cookie-consent-actions">
              <button className="cookie-consent-button cookie-consent-button-secondary" type="button" onClick={() => saveConsent(false)}>
                Refuser
              </button>
              <button className="cookie-consent-button cookie-consent-button-secondary" type="button" onClick={() => setShowPreferences(true)}>
                Personnaliser
              </button>
              <button className="cookie-consent-button cookie-consent-button-primary" type="button" onClick={() => saveConsent(true)}>
                Tout accepter
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="cookie-preferences-heading">
              <p className="cookie-consent-title">Préférences cookies</p>
              <button className="cookie-consent-close" type="button" aria-label="Fermer" onClick={() => setIsVisible(false)}>
                ×
              </button>
            </div>
            <div className="cookie-category">
              <div>
                <strong>Cookies indispensables</strong>
                <p>Nécessaires au fonctionnement du site. Ils ne peuvent pas être désactivés.</p>
              </div>
              <span className="cookie-category-status">Toujours actifs</span>
            </div>
            <label className="cookie-category">
              <div>
                <strong>Mesure d&apos;audience</strong>
                <p>Nous aide à analyser l&apos;usage du site afin d&apos;en améliorer les contenus.</p>
              </div>
              <input
                className="cookie-switch"
                type="checkbox"
                checked={analyticsEnabled}
                onChange={(event) => setAnalyticsEnabled(event.target.checked)}
              />
            </label>
            <div className="cookie-consent-actions cookie-preferences-actions">
              <button className="cookie-consent-button cookie-consent-button-secondary" type="button" onClick={() => setShowPreferences(false)}>
                Retour
              </button>
              <button className="cookie-consent-button cookie-consent-button-primary" type="button" onClick={() => saveConsent(analyticsEnabled)}>
                Confirmer mes choix
              </button>
            </div>
          </>
        )}
      </div>
    </aside>
  );
}
