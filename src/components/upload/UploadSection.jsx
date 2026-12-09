import UploadProgress from "./UploadProgress";
import UploadError from "./UploadError";

import {
  CheckCircle2,
  ArrowRight,
  LoaderCircle,
} from "lucide-react";


import {
    AlertCircle,
    ShieldCheck,
  } from "lucide-react";
  
  import ImageUploader from "./ImageUploader";
  import ImagePreview from "./ImagePreview";
  
  const tips = [
    "Use a clear, front-facing photo.",
    "Ensure good lighting and a visible face.",
    "Avoid sunglasses and heavy filters.",
    "Use an individual photo, not a group photo.",
  ];
  
  const allowedTypes = [
    "image/jpeg",
    "image/png",
    "image/webp",
  ];
  
  export default function UploadSection({ upload, onContinue }) {
    const {
      file,
      previewUrl,
      error,
      setError,
      selectImage,
      removeImage,
    
      status,
      progress,
      uploadError,
      isUploading,
      isUploaded,
      cloudImage,
    
      startUpload,
      cancelUpload,
      retryUpload,
    } = upload;
  
    const handleSelect = (selectedFile) => {
      if (!allowedTypes.includes(selectedFile.type)) {
        setError("Only JPG, PNG and WEBP images are allowed.");
        return;
      }
  
      if (selectedFile.size > 10 * 1024 * 1024) {
        setError("Image size must be less than 10 MB.");
        return;
      }
  
      if (selectedFile.size === 0) {
        setError("The selected image is empty.");
        return;
      }
  
      selectImage(selectedFile);
    };
  
    return (
      <section className="mx-auto max-w-2xl py-12 sm:py-16">
        <div className="mb-8 text-center">
          <span className="text-sm font-semibold text-violet-600">
            STEP 1 OF 3
          </span>
  
          <h1 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">
            Upload your selfie
          </h1>
  
          <p className="mt-3 text-gray-500">
            Start with a clear photo of yourself.
            We'll take care of the rest.
          </p>
        </div>
  
        {file && previewUrl ? (
          <ImagePreview
          file={file}
          previewUrl={previewUrl}
          hasError={Boolean(error)}
          onRemove={removeImage}
            onReplace={handleSelect}
          />
        ) : (
          <ImageUploader
            onSelect={handleSelect}
            onError={setError}
            error={error}
          />
        )}

        
        {isUploading && (
          <UploadProgress
            status={status}
            progress={progress}
            onCancel={cancelUpload}
          />
        )}

        {(status === "failed" ||
          status === "cancelled") && (
          <UploadError
            status={status}
            error={uploadError}
            onRetry={retryUpload}
          />
        )}

        {isUploaded && (
          <div
            role="status"
            className="flex items-center gap-3
              rounded-xl border border-green-200
              bg-green-50 p-4"
          >
            <CheckCircle2
              size={24}
              aria-hidden="true"
              className="text-green-600"
            />

            <div>
              <p className="font-semibold text-green-800">
                Image uploaded successfully
              </p>

                {isUploaded && cloudImage && (
                  <div className="mt-4">
                    <p className="mb-2 text-sm font-medium">
                      Cloudinary preview
                    </p>

                    <img
                      src={
                        cloudImage.optimizedUrl ||
                        cloudImage.imageUrl
                      }
                      alt="Uploaded image from cloud storage"
                      width={160}
                      height={160}
                      className="h-40 w-40 rounded-xl object-cover"
                    />

                    <a
                      href={cloudImage.imageUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-2 inline-block text-sm
                        text-blue-600 hover:underline"
                    >
                      View original cloud image
                    </a>
                  </div>
                )}

              <p className="text-sm text-green-700">
                Your image is ready for customization.
              </p>
            </div>
          </div>
        )}

  
        {error && (
          <div
            id="upload-error"
            role="alert"
            className="mt-4 flex items-center gap-2
              rounded-xl border border-red-200
              bg-red-50 p-4 text-sm text-red-700"
          >
            <AlertCircle size={18} className="shrink-0" />
            {error}
          </div>
        )}
  
        <div className="mt-6 rounded-2xl bg-gray-100 p-5">
          <h3 className="font-semibold">
            Tips for the best results
          </h3>
  
          <ul className="mt-4 space-y-3">
            {tips.map((tip) => (
              <li
                key={tip}
                className="flex items-start gap-3 text-sm text-gray-600"
              >
                <CheckCircle2
                  size={17}
                  className="shrink-0 text-green-600"
                />
                {tip}
              </li>
            ))}
          </ul>
        </div>

        
        <div className="mt-6 space-y-3">
          {!isUploaded && (
            <button
              type="button"
              onClick={startUpload}
              disabled={
                !file ||
                !previewUrl ||
                isUploading
              }
              className="flex w-full items-center
                justify-center gap-2 rounded-xl
                bg-blue-600 px-6 py-3
                font-semibold text-white
                hover:bg-blue-700
                disabled:cursor-not-allowed
                disabled:opacity-50"
            >
              {isUploading ? (
                <>
                  <LoaderCircle
                    size={20}
                    aria-hidden="true"
                    className="animate-spin
                      motion-reduce:animate-none"
                  />

                  {status === "processing"
                    ? "Saving image..."
                    : "Uploading..."}
                </>
              ) : (
                "Upload image"
              )}
            </button>
          )}

          <button
            type="button"
            onClick={onContinue}
            disabled={!isUploaded}
            className="flex w-full items-center
              justify-center gap-2 rounded-xl
              bg-gray-900 px-6 py-3
              font-semibold text-white
              hover:bg-gray-800
              disabled:cursor-not-allowed
              disabled:opacity-50"
          >
            Continue to customization

            <ArrowRight
              size={20}
              aria-hidden="true"
            />
          </button>
        </div>


        <p className="text-sm text-gray-500">
        Your selected image stays on your device until
        you choose to upload it. Uploaded test images
        are stored in Cloudinary and may be accessible
        through public delivery URLs. Use non-sensitive
        sample images during development.
      </p>
      </section>
    );
  }
  
