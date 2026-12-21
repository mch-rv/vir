import { useEffect, useRef, useState } from "react";
import { isMediaCached, preloadMediaOnce } from "./media-cache";

export type Slide5VideoProps = {
  src: string;
  poster?: string | undefined;
  className?: string | undefined;
  active?: boolean | undefined;
};

export function Slide5Video({
  src,
  poster,
  className = "",
  active = true,
}: Slide5VideoProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [videoReady, setVideoReady] = useState(() => isMediaCached(src));

  useEffect(() => {
    setVideoReady(isMediaCached(src));
    void preloadMediaOnce(src, { priority: "high", videoPreload: "auto" });
    if (poster) {
      void preloadMediaOnce(poster, { priority: "high" });
    }
  }, [src, poster]);

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;

    if (active) {
      if (el.readyState >= 2) {
        setVideoReady(true);
      }
      void el.play().catch(() => {
        // Autoplay can still be rejected by strict browser/power-save policies.
      });
    } else {
      el.pause();
    }
  }, [active, src]);

  const showPoster = Boolean(poster) && (!active || !videoReady);

  return (
    <div className={`relative overflow-hidden ${className}`}>
      <video
        ref={videoRef}
        src={src}
        poster={poster}
        muted
        playsInline
        loop
        preload="auto"
        onLoadedData={(e) => {
          if (e.currentTarget.readyState >= 2) setVideoReady(true);
        }}
        onCanPlay={() => setVideoReady(true)}
        onPlaying={() => setVideoReady(true)}
        onError={(e) => {
          console.warn("Slide5Video failed to load", src, e.currentTarget.error);
        }}
        className="h-full w-full object-cover"
      />

      {poster && (
        <img
          src={poster}
          alt=""
          aria-hidden="true"
          loading="eager"
          decoding="sync"
          className={`pointer-events-none absolute inset-0 h-full w-full object-cover transition-opacity duration-300 ${
            showPoster ? "opacity-100" : "opacity-0"
          }`}
        />
      )}
    </div>
  );
}