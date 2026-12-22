
import {
  Navigate,
  useNavigate,
} from "react-router-dom";

import ProgressStepper from "../components/layout/ProgressStepper";

import HeadshotResult from "../components/results/HeadshotResult";

export default function ResultsPage({
  generator,
  onStartOver,
}) {
  const navigate = useNavigate();

  const {
    status,
    result,
    isGenerating,
    retryGeneration,
  } = generator;

  // Redirect to the progress or error screen.
  if (
    status === "processing" ||
    status === "failed" ||
    status === "cancelled"
  ) {
    return (
      <Navigate to="/generation" replace />
    );
  }

  // Prevent direct access without a valid result.
  if (
    status !== "success" ||
    !result?.original?.imageUrl ||
    !result?.generated?.imageUrl
  ) {
    return <Navigate to="/upload" replace />;
  }

  function handleRegenerate() {
    if (isGenerating) {
      return;
    }

    const confirmed =
      result.isMock ||
      window.confirm(
        "Generate another headshot using the same " +
        "image and preferences? This may consume AI credits."
      );

    if (!confirmed) {
      return;
    }

    void retryGeneration();

    navigate("/generation", {
      replace: true,
    });
  }

  function handleEditPreferences() {
    navigate("/customize");
  }

  function handleStartOver() {
    onStartOver();

    navigate("/upload", {
      replace: true,
    });
  }

  return (
    <>
      <ProgressStepper currentStep="results" />

      <HeadshotResult
        result={result}
        isGenerating={isGenerating}
        onRegenerate={handleRegenerate}
        onEditPreferences={handleEditPreferences}
        onStartOver={handleStartOver}
      />
    </>
  );
}
