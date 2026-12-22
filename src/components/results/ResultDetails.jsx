
import { professions } from "../../data/professions";

import {
  backgrounds,
  outfits,
  lightingOptions,
  aspectRatios,
} from "../../data/customizationOptions";

function getLabel(options, id) {
  if (!id) {
    return "Not available";
  }

  return (
    options.find((option) => option.id === id)?.label ||
    id
  );
}

export default function ResultDetails({ result }) {
  const {
    preferences = {},
    generated = {},
    createdAt,
    isMock,
    totalDurationMs,
  } = result;

  const createdDate = createdAt
    ? new Date(createdAt)
    : null;

  const formattedDate =
    createdDate &&
    !Number.isNaN(createdDate.getTime())
      ? createdDate.toLocaleString()
      : "Not available";

  const details = [
    {
      label: "Profession",
      value: getLabel(
        professions,
        preferences.profession
      ),
    },
    {
      label: "Background",
      value: getLabel(
        backgrounds,
        preferences.background
      ),
    },
    {
      label: "Outfit",
      value: getLabel(
        outfits,
        preferences.outfit
      ),
    },
    {
      label: "Lighting",
      value: getLabel(
        lightingOptions,
        preferences.lighting
      ),
    },
    {
      label: "Selected aspect ratio",
      value: preferences.aspectRatio
        ? `${preferences.aspectRatio} — ${getLabel(
            aspectRatios,
            preferences.aspectRatio
          )}`
        : "Not available",
    },
    {
      label: "Resolution",
      value:
        generated.width && generated.height
          ? `${generated.width} × ${generated.height}`
          : "Not available",
    },
    {
      label: "Image format",
      value:
        generated.format?.toUpperCase() ||
        "Not available",
    },
    {
      label: "Generation time",
      value: Number.isFinite(totalDurationMs)
        ? `${(totalDurationMs / 1000).toFixed(1)}s`
        : "Not available",
    },
    {
      label: "Generation mode",
      value: isMock ? "Demo" : "AI-generated",
    },
    {
      label: "Created at",
      value: formattedDate,
    },
  ];

  return (
    <div>
      <h2 className="text-lg font-semibold">
        Headshot details
      </h2>

      <dl className="mt-5 space-y-4">
        {details.map((item) => (
          <div
            key={item.label}
            className="flex items-start justify-between
              gap-4 text-sm"
          >
            <dt className="text-gray-500">
              {item.label}
            </dt>

            <dd className="text-right font-medium
              text-gray-900">
              {item.value}
            </dd>
          </div>
        ))}
      </dl>

      <div className="mt-5 rounded-xl bg-gray-50
        p-3 text-xs leading-5 text-gray-600">
        Style preferences describe the requested
        appearance. Actual AI results may vary.
      </div>

      {isMock && (
        <div className="mt-3 rounded-xl bg-amber-50
          p-3 text-xs leading-5 text-amber-700">
          Demo result. No real AI generation
          was performed.
        </div>
      )}
    </div>
  );
}
