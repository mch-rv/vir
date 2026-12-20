export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

function isIOSBrowser(): boolean {
  const ua = navigator.userAgent;
  const iOSDevice = /iPad|iPhone|iPod/.test(ua);
  const iPadOSDesktopMode =
    navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1;
  return iOSDevice || iPadOSDesktopMode;
}

export async function canShareFile(blob: Blob, filename: string): Promise<boolean> {
  if (typeof navigator.share !== "function" || typeof navigator.canShare !== "function") {
    return false;
  }
  const file = new File([blob], filename, { type: blob.type || "image/png" });
  return navigator.canShare({ files: [file] });
}

export async function shareFile(blob: Blob, filename: string): Promise<boolean> {
  const file = new File([blob], filename, { type: blob.type || "image/png" });
  try {
    await navigator.share({ files: [file], title: filename });
    return true;
  } catch (e) {
    if ((e as DOMException)?.name === "AbortError") return true;
    return false;
  }
}

export async function deliverFile(blob: Blob, filename: string) {
  if (isIOSBrowser() && (await canShareFile(blob, filename))) {
    const shared = await shareFile(blob, filename);
    if (shared) return;
  }
  downloadBlob(blob, filename);
}
