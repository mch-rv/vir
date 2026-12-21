import { useEffect, useState } from "react";
import { isMediaCached, preloadMediaOnce } from "./media-cache";

export function CachedPhoto({
  src,
  alt,
  className = "",
  priority = "high",
}: {
  src: string;
  alt: string;
  className?: string;
  priority?: "high" | "low";
}) {
  const [loaded, setLoaded] = useState(() => isMediaCached(src));

  useEffect(() => {
    if (isMediaCached(src)) {
      setLoaded(true);
      return;
    }

    let active = true;
    void preloadMediaOnce(src, { priority }).then(() => {
      if (active) setLoaded(true);
    });

    return () => {
      active = false;
    };
  }, [src, priority]);

  return (
    <img
      src={src}
      alt={alt}
      loading="eager"
      decoding="sync"
      fetchPriority={priority}
      onLoad={() => setLoaded(true)}
      className={`${className} transition-opacity duration-200 ${
        loaded ? "opacity-100" : "opacity-0"
      }`}
    />
  );
}