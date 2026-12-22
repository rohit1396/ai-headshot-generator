
import {
  AlertCircle,
  ArrowLeft,
  RefreshCw,
} from "lucide-react";

export default function GenerationError({
  status,
  error,
  onRetry,
  onBack,
}) {
  const isCancelled = status === "cancelled";

  const canRetry = error?.canRetry !== false;

  const outcomeUnknown =
    error?.outcomeUnknown === true;

  function handleRetry() {
    if (outcomeUnknown) {
      const confirmed = window.confirm(
        "The previous request may still be processing. " +
          "Retrying could create another paid generation. " +
          "Have you checked the previous request and " +
          "do you want to continue?"
      );

      if (!confirmed) {
        return;
      }
    }

    onRetry();
  }

  return (
    <div
      role="alert"
      className="rounded-2xl border border-gray-200 bg-white p-8 text-center shadow-sm sm:p-10"
    >
      <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-amber-50">
        <AlertCircle
          size={32}
          className="text-amber-600"
          aria-hidden="true"
        />
      </div>

      <h2 className="mt-5 text-2xl font-bold text-gray-900">
        {isCancelled
          ? "Generation interrupted"
          : "Generation unsuccessful"}
      </h2>

      <p className="mt-3 text-sm leading-relaxed text-gray-500">
        {error?.message ||
          "Something went wrong. Please try again."}
      </p>

      {error?.code && (
        <p className="mt-3 text-xs text-gray-400">
          Error code: {error.code}
        </p>
      )}

      {outcomeUnknown && (
        <div className="mt-5 rounded-lg border border-amber-200 bg-amber-50 p-4 text-left text-sm text-amber-800">
          The previous generation may still be running.
          Check its status before starting another
          request to avoid unnecessary charges.
        </div>
      )}

      <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center justify-center gap-2 rounded-lg border border-gray-200 px-5 py-3 text-sm font-medium hover:bg-gray-50"
        >
          <ArrowLeft size={16} />
          Back to customization
        </button>

        {canRetry && (
          <button
            type="button"
            onClick={handleRetry}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-violet-600 px-5 py-3 text-sm font-medium text-white hover:bg-violet-700"
          >
            <RefreshCw size={16} />
            Try again
          </button>
        )}
      </div>
    </div>
  );
}
