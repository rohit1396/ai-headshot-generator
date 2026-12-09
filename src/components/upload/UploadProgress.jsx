
import {
    CloudUpload,
    LoaderCircle,
    X,
  } from "lucide-react";
  
  export default function UploadProgress({
    status,
    progress,
    onCancel,
  }) {
    const isProcessing =
      status === "processing";
  
    const isIndeterminate =
      progress === null;
  
    return (
      <div
        className="rounded-xl border border-blue-200
          bg-blue-50 p-4 space-y-4"
      >
        <div className="flex items-center gap-3">
          {isProcessing ? (
            <LoaderCircle
              size={24}
              aria-hidden="true"
              className="animate-spin
                motion-reduce:animate-none
                text-blue-600"
            />
          ) : (
            <CloudUpload
              size={24}
              aria-hidden="true"
              className="text-blue-600"
            />
          )}
  
          <div className="flex-1">
            <p
              role="status"
              className="font-semibold text-blue-900"
            >
              {isProcessing
                ? "Saving to cloud storage..."
                : "Uploading your image..."}
            </p>
  
            <p className="text-sm text-blue-700">
              {isProcessing
                ? "Waiting for Cloudinary confirmation."
                : "Transferring image to the server."}
            </p>
          </div>
  
          {!isIndeterminate && (
            <span
              className="text-sm font-semibold
                text-blue-700"
            >
              {progress}%
            </span>
          )}
        </div>
  
        <div
          role="progressbar"
          aria-label="Image transfer progress"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={
            isIndeterminate
              ? undefined
              : progress
          }
          className="h-2 overflow-hidden
            rounded-full bg-blue-100"
        >
          <div
            className={`h-full rounded-full
              bg-blue-600 transition-all
              motion-reduce:transition-none
              ${
                isIndeterminate
                  ? "w-1/3 animate-pulse motion-reduce:animate-none"
                  : ""
              }`}
            style={
              isIndeterminate
                ? undefined
                : { width: `${progress}%` }
            }
          />
        </div>
  
        <button
          type="button"
          onClick={onCancel}
          className="inline-flex items-center gap-2
            text-sm font-medium text-blue-800
            hover:text-blue-950"
        >
          <X size={16} aria-hidden="true" />
          Cancel upload
        </button>
      </div>
    );
  }
  