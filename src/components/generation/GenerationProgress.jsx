
import {
  LoaderCircle,
  Sparkles,
  Clock,
} from "lucide-react";

export default function GenerationProgress({
  progress = 0,
  message,
  elapsedSeconds = 0,
  onCancel,
}) {
  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-8 text-center shadow-sm sm:p-10">
      <div className="relative mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-violet-50">
        <LoaderCircle
          size={72}
          aria-hidden="true"
          className="absolute animate-spin text-violet-200 motion-reduce:animate-none"
        />

        <Sparkles
          size={30}
          aria-hidden="true"
          className="text-violet-600"
        />
      </div>

      <h2 className="mt-6 text-2xl font-bold text-gray-900">
        Creating your headshot
      </h2>

      <p
        role="status"
        className="mt-3 text-sm text-gray-500"
      >
        {message}
      </p>

      <div className="mt-8">
        <div className="mb-2 flex justify-between text-sm">
          <span className="text-gray-500">
            Estimated progress
          </span>

          <span className="font-semibold text-violet-600">
            {progress}%
          </span>
        </div>

        <div
          role="progressbar"
          aria-label="Estimated generation progress"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={progress}
          className="h-2.5 overflow-hidden rounded-full bg-gray-100"
        >
          <div
            className="h-full rounded-full bg-violet-600 transition-all duration-500 motion-reduce:transition-none"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>

      <div className="mt-5 flex items-center justify-center gap-2 text-sm text-gray-500">
        <Clock size={16} aria-hidden="true" />

        <span>
          Elapsed time: {elapsedSeconds}s
        </span>
      </div>

      <p className="mt-4 text-xs leading-relaxed text-gray-400">
        Progress is estimated. Actual generation time
        depends on the AI provider and network conditions.
      </p>

      <button
        type="button"
        onClick={onCancel}
        className="mt-8 rounded-lg border border-gray-200 px-6 py-2.5 text-sm font-medium text-gray-600 transition hover:bg-gray-50 focus-visible:outline-2 focus-visible:outline-violet-600"
      >
        Stop waiting
      </button>

      <p className="mt-3 text-xs text-gray-500">
        Stopping may not cancel the AI generation
        or prevent charges.
      </p>
    </div>
  );
}
