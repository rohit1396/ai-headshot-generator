
import {
  useState,
  useReducer,
  useEffect,
  useRef,
  useCallback,
} from "react";

import env from "../config/env";

import {
  uploadImage,
} from "../services/imageUploadService";

import {
  getApiErrorMessage,
  isRequestCancelled,
} from "../utils/apiError";

const allowedTypes = [
  "image/jpeg",
  "image/png",
  "image/webp",
];

const initialUploadState = {
  status: "idle",
  progress: 0,
  cloudImage: null,
  uploadError: null,
};

function uploadReducer(state, action) {
  switch (action.type) {
    case "READY":
      return {
        ...initialUploadState,
        status: "ready",
      };

    case "START":
      return {
        ...initialUploadState,
        status: "uploading",
      };

    case "PROGRESS":
      return {
        ...state,
        progress: action.payload,
        status:
          action.payload === 100
            ? "processing"
            : "uploading",
      };

    case "SUCCESS":
      return {
        ...state,
        status: "success",
        progress: 100,
        cloudImage: action.payload,
        uploadError: null,
      };

    case "ERROR":
      return {
        ...state,
        status: "failed",
        uploadError: action.payload,
      };

    case "CANCEL":
      return {
        ...state,
        status: "cancelled",
        uploadError: null,
      };

    case "RESET":
      return initialUploadState;

    default:
      return state;
  }
}

export default function useImageUpload() {
  const [file, setFile] = useState(null);

  const [previewUrl, setPreviewUrl] =
    useState(null);

  const [error, setError] = useState(null);

  const [uploadState, dispatch] = useReducer(
    uploadReducer,
    initialUploadState
  );

  const controllerRef = useRef(null);
  const selectedFileRef = useRef(null);
  const uploadedAssetRef = useRef(null);

    // Clean up the previous preview URL when
    // the image changes or the hook unmounts.
    useEffect(() => {
      return () => {
        if (previewUrl) {
          URL.revokeObjectURL(previewUrl);
        }
      };
    }, [previewUrl]);

  // Abort pending requests when the hook unmounts.
  useEffect(() => {
    return () => {
      const controller = controllerRef.current;

      controllerRef.current = null;

      controller?.abort();
    };
  }, []);

  // Cancel and invalidate an active request.
  const abortActiveUpload = useCallback(() => {
    const controller = controllerRef.current;

    controllerRef.current = null;

    controller?.abort();
  }, []);

  // Select and validate a local image.
  
  const selectImage = useCallback(
    (selectedFile) => {
      if (!selectedFile) {
        setError("Please select an image.");
        return false;
      }

      if (!allowedTypes.includes(selectedFile.type)) {
        setError(
          "Only JPG, PNG and WebP images are allowed."
        );
        return false;
      }

      if (!selectedFile.size) {
        setError("The selected image is empty.");
        return false;
      }

      if (selectedFile.size > env.maxFileSize) {
        setError(
          "Image size must not exceed 10 MB."
        );
        return false;
      }

      // Create the local preview URL.
      const objectUrl = URL.createObjectURL(selectedFile);

      // Cancel any existing upload.
      abortActiveUpload();

      selectedFileRef.current = selectedFile;
      uploadedAssetRef.current = null;

      // React batches these state updates.
      setFile(selectedFile);
      setPreviewUrl(objectUrl);
      setError(null);

      dispatch({ type: "READY" });

      return true;
    },
    [abortActiveUpload]
  );


  // Remove the current image.
  const removeImage = useCallback(() => {
    abortActiveUpload();

    selectedFileRef.current = null;
    uploadedAssetRef.current = null;

    setFile(null);
    setPreviewUrl(null);
    setError(null);

    dispatch({ type: "RESET" });
  }, [abortActiveUpload]);

  // Upload the selected image to Express.
  const startUpload = useCallback(async () => {
    const selectedFile = selectedFileRef.current;

    if (!selectedFile) {
      setError("Please select an image first.");
      return null;
    }

    // Reuse the existing cloud asset.
    if (uploadedAssetRef.current) {
      return uploadedAssetRef.current;
    }

    // Prevent duplicate concurrent uploads.
    if (controllerRef.current) {
      return null;
    }

    const controller = new AbortController();

    controllerRef.current = controller;

    setError(null);

    dispatch({ type: "START" });

    try {
      const result = await uploadImage(
        selectedFile,
        {
          signal: controller.signal,

          onProgress: (progress) => {
            if (
              controllerRef.current !== controller
            ) {
              return;
            }

            dispatch({
              type: "PROGRESS",
              payload: progress,
            });
          },
        }
      );

      // Ignore stale responses.
      if (
        controllerRef.current !== controller ||
        selectedFileRef.current !== selectedFile
      ) {
        return null;
      }

      uploadedAssetRef.current = result;

      dispatch({
        type: "SUCCESS",
        payload: result,
      });

      return result;

    } catch (uploadError) {
      if (
        controllerRef.current !== controller
      ) {
        return null;
      }

      if (isRequestCancelled(uploadError)) {
        dispatch({ type: "CANCEL" });
      } else {
        dispatch({
          type: "ERROR",
          payload:
            getApiErrorMessage(uploadError),
        });
      }

      return null;

    } finally {
      if (
        controllerRef.current === controller
      ) {
        controllerRef.current = null;
      }
    }
  }, []);

  // Cancel the current request.
  const cancelUpload = useCallback(() => {
    if (!controllerRef.current) {
      return;
    }

    abortActiveUpload();

    dispatch({ type: "CANCEL" });
  }, [abortActiveUpload]);

  // Retry using the existing selected file.
  const retryUpload = useCallback(() => {
    return startUpload();
  }, [startUpload]);

  const isUploading =
    uploadState.status === "uploading" ||
    uploadState.status === "processing";

  const isUploaded =
    uploadState.status === "success" &&
    Boolean(uploadState.cloudImage);

  return {
    file,
    previewUrl,
    error,
    setError,
    selectImage,
    removeImage,

    ...uploadState,

    isUploading,
    isUploaded,

    startUpload,
    cancelUpload,
    retryUpload,
  };
}
