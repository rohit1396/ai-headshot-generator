
export async function downloadImage(
  imageUrl,
  filename = "professional-headshot.jpg"
) {
  const response = await fetch(imageUrl);

  if (!response.ok) {
    throw new Error(
      "Unable to download the generated image."
    );
  }

  const blob = await response.blob();

  const objectUrl = URL.createObjectURL(blob);

  const anchor = document.createElement("a");

  anchor.href = objectUrl;
  anchor.download = filename;

  document.body.appendChild(anchor);

  anchor.click();

  anchor.remove();

  setTimeout(() => {
    URL.revokeObjectURL(objectUrl);
  }, 1000);
}

export function openImageInNewTab(imageUrl) {
  window.open(
    imageUrl,
    "_blank",
    "noopener,noreferrer"
  );
}

export async function copyImageUrl(imageUrl) {
  if (!navigator.clipboard) {
    throw new Error(
      "Clipboard access is unavailable."
    );
  }

  await navigator.clipboard.writeText(imageUrl);
}
