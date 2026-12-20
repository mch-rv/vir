/** Saves a file made in the browser. On phones it opens the share sheet ("Save Image"). */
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

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export async function deliverFile(blob: Blob, filename: string) {
  // 1. Start the local file download first
  downloadBlob(blob, filename);

  // 2. Give Chrome Android / mobile browsers a short window to register the download
  const file = new File([blob], filename, { type: blob.type });
  const touch = matchMedia("(pointer: coarse)").matches;
  if (!touch || !navigator.canShare?.({ files: [file] })) return;

  await wait(350);

  try {
    await navigator.share({ files: [file], title: filename });
  } catch (e) {
    if ((e as DOMException)?.name === "AbortError") return;
  }
}
