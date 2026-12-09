
import { useEffect } from "react";
import { useNavigate } from "react-router-dom";

import ProgressStepper from
  "../components/layout/ProgressStepper";

import UploadSection from
  "../components/upload/UploadSection";

export default function UploadPage({
  upload,
}) {
  const navigate = useNavigate();

  const { cancelUpload } = upload;

  // Cancel active browser uploads when
  // the user leaves this page.
  useEffect(() => {
    return () => {
      cancelUpload();
    };
  }, [cancelUpload]);

  const handleContinue = () => {
    if (
      !upload.file ||
      !upload.previewUrl ||
      !upload.isUploaded ||
      !upload.cloudImage
    ) {
      return;
    }

    navigate("/customize");
  };

  return (
    <>
      <ProgressStepper currentStep="upload" />

      <UploadSection
        upload={upload}
        onContinue={handleContinue}
      />
    </>
  );
}
