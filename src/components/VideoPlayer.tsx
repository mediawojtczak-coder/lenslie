"use client";
import { useState } from "react";

// Lekki odtwarzacz: najpierw sama miniaturka, YouTube ładuje się dopiero po kliknięciu (szybsza strona, bez ciasteczek przed kliknięciem)
export default function VideoPlayer({ id, title, playLabel }: { id: string; title: string; playLabel: string }) {
  const [on, setOn] = useState(false);
  return (
    <div className="tut-frame">
      {on ? (
        <iframe
          src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0&modestbranding=1`}
          title={title}
          allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
          allowFullScreen
        />
      ) : (
        <button type="button" onClick={() => setOn(true)} aria-label={`${playLabel}: ${title}`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`https://i.ytimg.com/vi/${id}/hqdefault.jpg`} alt="" loading="lazy" />
          <span className="tut-play" aria-hidden />
        </button>
      )}
    </div>
  );
}
