"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";

export default function ReportageCarousel({ items }) {
  const viewportRef = useRef(null);
  const trackRef = useRef(null);
  const directionRef = useRef(1);
  const [copyCount, setCopyCount] = useState(2);

  useEffect(() => {
    const viewport = viewportRef.current;
    const track = trackRef.current;
    if (!viewport || !track || !items.length) return undefined;

    let frameId;
    let previousFrameTime = 0;
    let groupWidth = 0;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

    const measure = () => {
      const firstGroup = track.firstElementChild;
      if (!firstGroup) return;

      groupWidth = firstGroup.getBoundingClientRect().width;
      const neededCopies = Math.max(2, Math.ceil(viewport.clientWidth / groupWidth) + 2);
      setCopyCount((current) => current === neededCopies ? current : neededCopies);
    };

    const animate = (time) => {
      if (previousFrameTime && groupWidth) {
        const elapsed = Math.min(time - previousFrameTime, 40);
        const nextPosition = viewport.scrollLeft + directionRef.current * elapsed * 0.026;

        if (nextPosition >= groupWidth) {
          viewport.scrollLeft = nextPosition - groupWidth;
        } else if (nextPosition < 0) {
          viewport.scrollLeft = nextPosition + groupWidth;
        } else {
          viewport.scrollLeft = nextPosition;
        }
      }

      previousFrameTime = time;
      frameId = window.requestAnimationFrame(animate);
    };

    directionRef.current = reducedMotion.matches ? 0 : 1;
    measure();
    const resizeObserver = new ResizeObserver(measure);
    resizeObserver.observe(viewport);
    if (track.firstElementChild) resizeObserver.observe(track.firstElementChild);
    frameId = window.requestAnimationFrame(animate);

    return () => {
      window.cancelAnimationFrame(frameId);
      resizeObserver.disconnect();
    };
  }, [copyCount, items.length]);

  const handlePointerMove = (event) => {
    if (event.pointerType !== "mouse") return;
    const bounds = event.currentTarget.getBoundingClientRect();
    const position = (event.clientX - bounds.left) / bounds.width;
    directionRef.current = position < 0.42 ? 1 : position > 0.58 ? -1 : 0;
  };

  const restoreAutoDirection = () => {
    directionRef.current = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 1;
  };

  const handleBlur = (event) => {
    if (!event.currentTarget.contains(event.relatedTarget)) restoreAutoDirection();
  };

  if (!items.length) return null;

  return (
    <div
      className="marquee-viewport reportage-marquee-viewport"
      ref={viewportRef}
      role="region"
      aria-label="Reportages à découvrir. Défilement automatique, pointez à gauche ou à droite pour le contrôler."
      onPointerMove={handlePointerMove}
      onPointerLeave={restoreAutoDirection}
      onFocusCapture={() => { directionRef.current = 0; }}
      onBlurCapture={handleBlur}
    >
      <div className="marquee-track reportage-marquee" ref={trackRef}>
        {Array.from({ length: copyCount }, (_, copy) => (
          <div className="marquee-group" key={copy} aria-hidden={copy > 0}>
            {items.map((item) => (
              <Link
                className="reportage-card"
                href={item.href}
                key={item.key}
                tabIndex={copy > 0 ? -1 : undefined}
              >
                <span
                  className="reportage-bubble"
                  role="img"
                  aria-label={item.imageDescription}
                  style={{ backgroundImage: `url("${item.image}")` }}
                />
                <h3>{item.title}</h3>
                <p className="reportage-card-meta">{item.date}<br />Par {item.author}</p>
              </Link>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
