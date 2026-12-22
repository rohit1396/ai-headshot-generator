
import { useState, useRef } from "react";

import {
  Download,
  ExternalLink,
  Copy,
  Check,
  LoaderCircle,
} from "lucide-react";

import {
  downloadImage,
  openImageInNewTab,
  copyImageUrl,
} from "../../utils/imageExport";

export default function ExportActions({
  imageUrl,
  filename,
}) {
  const [downloading, setDownloading] =
    useState(false);

  const [copied, setCopied] = useState(false);

  const [error, setError] = useState("");

  const downloadLock = useRef(false);

  async function handleDownload() {
    if (downloadLock.current) {
      return;
    }

    downloadLock.current = true;

    setDownloading(true);
    setError("");

    try {
      await downloadImage(imageUrl, filename);
    } catch {
      setError(
        "Download failed. Try opening the image in a new tab."
      );
    } finally {
      downloadLock.current = false;
      setDownloading(false);
    }
  }

  async function handleCopy() {
    setError("");
    setCopied(false);

    try {
      await copyImageUrl(imageUrl);

      setCopied(true);
    } catch {
      setError(
        "Unable to copy the URL. Please copy it manually."
      );
    }
  }

  return (
    <div className="space-y-3">
      <button
        type="button"
        disabled={downloading}
        onClick={handleDownload}
        className="flex w-full items-center justify-center gap-2 rounded-xl bg-violet-600 px-5 py-3 font-medium text-white hover:bg-violet-700 disabled:opacity-50"
      >
        {downloading ? (
          <LoaderCircle
            size={18}
            className="animate-spin"
          />
        ) : (
          <Download size={18} />
        )}

        {downloading
          ? "Downloading..."
          : "Download headshot"}
      </button>

      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() =>
            openImageInNewTab(imageUrl)
          }
          className="flex items-center justify-center gap-2 rounded-lg border border-gray-200 px-3 py-3 text-sm font-medium hover:bg-gray-50"
        >
          <ExternalLink size={16} />
          Open image
        </button>

        <button
          type="button"
          onClick={handleCopy}
          className="flex items-center justify-center gap-2 rounded-lg border border-gray-200 px-3 py-3 text-sm font-medium hover:bg-gray-50"
        >
          {copied ? (
            <Check
              size={16}
              className="text-green-600"
            />
          ) : (
            <Copy size={16} />
          )}

          {copied ? "Copied!" : "Copy URL"}
        </button>
      </div>

      {copied && (
        <p
          role="status"
          className="text-center text-sm text-green-600"
        >
          Image URL copied to clipboard.
        </p>
      )}

      {error && (
        <div role="alert">
          <p className="text-sm text-red-600">
            {error}
          </p>

          <input
            aria-label="Generated image URL"
            readOnly
            value={imageUrl}
            onFocus={(event) =>
              event.target.select()
            }
            className="mt-2 w-full rounded-lg border border-gray-200 p-2 text-xs"
          />
        </div>
      )}
    </div>
  );
}
