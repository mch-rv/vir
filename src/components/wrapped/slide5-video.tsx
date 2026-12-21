import { useEffect, useState } from "react";
import { isMediaCached, preloadMediaOnce } from "./media-cache"

export type Slide5VideoProps = {
  src: string;
  poster?: string;
  className?: string;
  active?: boolean;
};

export function Slide5Video({
  src,
  poster,
  className = "",
  active = true,
}: Slide5VideoProps) {
  const [videoReady, setVideoReady] = useState(() => isMediaCached(src));

  useEffect(() => {
    setVideoReady(isMediaCached(src));
    void preloadMediaOnce(src, { priority: "high", videoPreload: "auto" });
    if (poster) {
      void preloadMediaOnce(poster, { priority: "high" });
    }
  }, [src, poster]);

  useEffect(() => {
    if (!active) {
      setVideoReady(false);
    }
  }, [active]);

  return (
    <div className={`relative overflow-hidden ${className}`}>
      <video
        src={src}
        poster={poster}
        muted
        playsInline
        autoPlay={active}
        loop
        preload="auto"
        onLoadedData={(e) => {
          if (e.currentTarget.readyState >= 3) setVideoReady(true);
        }}
        onCanPlay={() => setVideoReady(true)}
        onPlaying={() => setVideoReady(true)}
        onWaiting={() => setVideoReady(false)}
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
            videoReady ? "opacity-0" : "opacity-100"
          }`}
        />
      )}
    </div>
  );
}