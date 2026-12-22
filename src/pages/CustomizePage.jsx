
import { useNavigate } from "react-router-dom";

import CustomizeSection from "../components/customize/CustomizeSection";
import ProgressStepper from "../components/layout/ProgressStepper";

export default function CustomizePage({
  upload,
  generator,
  customization,
}) {
  const navigate = useNavigate();

  const handleGenerate = (preferences) => {
    if (generator.isGenerating) {
      return;
    }

    if (
      !upload.file ||
      !upload.isUploaded ||
      !upload.cloudImage?.publicId
    ) {
      return;
    }

    if (!preferences?.profession) {
      return;
    }

    const generationRequest = {
      publicId: upload.cloudImage.publicId,

      preferences: {
        ...preferences,
      },
    };

    void generator.startGeneration(generationRequest);

    navigate("/generation");
  };

  return (
    <>
      <ProgressStepper currentStep="customize" />

      <CustomizeSection
        customization={customization}
        isGenerating={generator.isGenerating}
        canGenerate={
          Boolean(
            upload.file &&
            upload.isUploaded &&
            upload.cloudImage?.publicId
          )
        }
        onBack={() => navigate("/upload")}
        onGenerate={handleGenerate}
      />
    </>
  );
}
