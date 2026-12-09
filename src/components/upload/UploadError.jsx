
import {
    AlertCircle,
    RefreshCw,
  } from "lucide-react";
  
  export default function UploadError({
    status,
    error,
    onRetry,
  }) {
    const isCancelled =
      status === "cancelled";
  
    return (
      <div
        role="alert"
        className="rounded-xl border
          border-red-200 bg-red-50 p-4"
      >
        <div className="flex items-start gap-3">
          <AlertCircle
            size={22}
            aria-hidden="true"
            className="shrink-0 text-red-600"
          />
  
          <div className="flex-1">
            <h3 className="font-semibold text-red-900">
              {isCancelled
                ? "Upload cancelled"
                : "Upload failed"}
            </h3>
  
            <p className="mt-1 text-sm text-red-700">
              {isCancelled
                ? "Your selected image is still available."
                : error || "Please try again."}
            </p>
  
            <button
              type="button"
              onClick={onRetry}
              className="mt-4 inline-flex items-center
                gap-2 rounded-lg border border-red-300
                px-4 py-2 text-sm font-medium
                text-red-800 hover:bg-red-100"
            >
              <RefreshCw
                size={16}
                aria-hidden="true"
              />
              Retry upload
            </button>
          </div>
        </div>
      </div>
    );
  }
  