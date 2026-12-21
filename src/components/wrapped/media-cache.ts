const VIDEO_EXT_RE = /\.(mp4|webm|mov|m4v|ogg)(\?.*)?$/i;
const MEDIA_EXT_RE = /\.(avif|webp|png|jpe?g|gif|mp4|webm|mov|m4v|ogg)(\?.*)?$/i;

// Module-level registries survive React StrictMode double-effects and slide remounts.
const inflightPromises = new Map<string, Promise<void>>();
const completedUrls = new Set<string>();
const retainedImages = new Map<string, HTMLImageElement>();
const retainedVideos = new Map<string, HTMLVideoElement>();

export function isMediaUrl(value: string): boolean {
  if (!value) return false;
  if (value.startsWith("data:image/") || value.startsWith("data:video/")) return true;
  return MEDIA_EXT_RE.test(value);
}

export function isVideoUrl(url: string): boolean {
  return VIDEO_EXT_RE.test(url) || url.startsWith("data:video/");
}

export function isMediaCached(url: string): boolean {
  return completedUrls.has(url);
}

/**
 * Starts loading a media URL asynchronously at most once per session.
 * Safe to call from effects, hover handlers, or slide mounts.
 */
export type MediaFetchPriority = "high" | "low";

export function preloadMediaOnce(
  url: string,
  options: { priority?: MediaFetchPriority; videoPreload?: "auto" | "metadata" } = {},
): Promise<void> {
  if (typeof window === "undefined" || !isMediaUrl(url)) {
    return Promise.resolve();
  }

  if (completedUrls.has(url)) {
    return Promise.resolve();
  }

  const existing = inflightPromises.get(url);
  if (existing) {
    return existing;
  }

  const promise = new Promise<void>((resolve) => {
    const finish = () => {
      completedUrls.add(url);
      inflightPromises.delete(url);
      resolve();
    };

    if (isVideoUrl(url)) {
      const video = document.createElement("video");
      video.preload = options.videoPreload ?? "auto";
      video.muted = true;
      video.playsInline = true;
      // Avoid CORS failures on opaque CDNs unless your server sends ACAO headers.
      video.crossOrigin = null;

      const onReady = () => {
        cleanup();
        finish();
      };
      const onError = () => {
        cleanup();
        inflightPromises.delete(url);
        resolve();
      };
      const cleanup = () => {
        video.removeEventListener("canplaythrough", onReady);
        video.removeEventListener("loadeddata", onReady);
        video.removeEventListener("error", onError);
      };

      video.addEventListener("canplaythrough", onReady, { once: true });
      video.addEventListener("loadeddata", onReady, { once: true });
      video.addEventListener("error", onError, { once: true });

      retainedVideos.set(url, video);
      video.src = url;
      video.load();
      return;
    }

const img = new Image();
    img.decoding = "async";
    img.loading = "eager";
    if (options.priority) {
      img.fetchPriority = options.priority;
    }

    img.onload = () => {
      // Decode off-screen so switching photos doesn't stall the main thread.
      const decodePromise =
        typeof img.decode === "function" ? img.decode().catch(() => undefined) : Promise.resolve();
      void decodePromise.finally(finish);
    };
    img.onerror = () => {
      inflightPromises.delete(url);
      resolve();
    };

    retainedImages.set(url, img);
    img.src = url;
  });

  inflightPromises.set(url, promise);
  return promise;
}

export async function preloadMediaBatchAsync(
  urls: readonly string[],
  options: {
    priority?: MediaFetchPriority;
    videoPreload?: "auto" | "metadata";
    concurrency?: number;
  } = {},
): Promise<void> {
  const unique = Array.from(new Set(urls.filter(isMediaUrl)));
  const concurrency = Math.max(1, options.concurrency ?? 4);
  let cursor = 0;

  const workers = Array.from({ length: Math.min(concurrency, unique.length) }, async () => {
    while (cursor < unique.length) {
      const nextUrl = unique[cursor++];
      if (!nextUrl) continue;
      await preloadMediaOnce(nextUrl, {
        ...(options.priority ? { priority: options.priority } : {}),
        videoPreload: options.videoPreload ?? "auto",
      });
    }
  });

  await Promise.all(workers);
}