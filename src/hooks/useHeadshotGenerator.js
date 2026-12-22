
import {
  useState,
  useRef,
  useCallback,
  useEffect,
} from "react";

import {
  generateHeadshot,
  isGenerationCancelled,
} from "../services/generationService";

const initialState = {
  status: "idle",
  progress: 0,
  message: "",
  error: null,
  result: null,
  elapsedSeconds: 0,
};

function getGenerationMessage(seconds) {
  if (seconds < 3) {
    return "Preparing your generation request...";
  }

  if (seconds < 8) {
    return "Creating your professional headshot...";
  }

  if (seconds < 20) {
    return "Waiting for your AI-generated image...";
  }

  return "Still processing. This may take a little longer...";
}

function normalizeGenerationError(error) {
  const response = error?.response?.data;

  const status =
    error?.response?.status ??
    error?.statusCode ??
    error?.status;

  const code = response?.code ?? error?.code;

  if (
    code === "ECONNABORTED" ||
    code === "ETIMEDOUT" ||
    code === "OPERATION_TIMEOUT" ||
    status === 504
  ) {
    return {
      code: "GENERATION_TIMEOUT",
      message:
        "Generation timed out. The AI request may still be processing.",
      canRetry: true,
      outcomeUnknown: true,
    };
  }

  if (status === 429) {
    return {
      code: code || "GENERATION_BUSY",
      message:
        "Another generation is in progress. Please wait before trying again.",
      canRetry: true,
      outcomeUnknown: false,
    };
  }

  if (
    status === 400 ||
    status === 403 ||
    status === 404 ||
    status === 422
  ) {
    return {
      code: code || "INVALID_GENERATION_REQUEST",
      message:
        response?.message ||
        "Please check your image and customization preferences.",
      canRetry: false,
      outcomeUnknown: false,
    };
  }

  if (status === 503) {
    return {
      code: code || "GENERATION_UNAVAILABLE",
      message:
        response?.message ||
        "The generation service is temporarily unavailable.",
      canRetry: false,
      outcomeUnknown: true,
    };
  }

  if (code === "ERR_NETWORK") {
    return {
      code: "NETWORK_ERROR",
      message:
        "The server could not be reached. Your generation may still be processing.",
      canRetry: true,
      outcomeUnknown: true,
    };
  }

  return {
    code: code || "GENERATION_FAILED",
    message:
      response?.message ||
      "Unable to complete your headshot generation.",
    canRetry: true,
    outcomeUnknown: true,
  };
}

export default function useHeadshotGenerator() {
  const [state, setState] = useState(initialState);

  const activeRequestRef = useRef(null);
  const lastRequestRef = useRef(null);
  const timerRef = useRef(null);
  const mountedRef = useRef(false);

  const clearProgressTimer = useCallback(() => {
    if (timerRef.current !== null) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const startGeneration = useCallback(
    async (generationRequest) => {
      // Prevent multiple simultaneous requests.
      if (activeRequestRef.current) {
        return null;
      }

      if (
        !generationRequest?.publicId ||
        !generationRequest?.preferences?.profession
      ) {
        setState({
          ...initialState,
          status: "failed",
          error: {
            code: "INVALID_REQUEST",
            message:
              "An uploaded image and profession are required.",
            canRetry: false,
            outcomeUnknown: false,
          },
        });

        return null;
      }

      const controller = new AbortController();

      const request = {
        publicId: generationRequest.publicId,
        preferences: {
          ...generationRequest.preferences,
        },
      };

      const activeRequest = {
        controller,
        startedAt: Date.now(),
      };

      // Lock synchronously, before the first await.
      activeRequestRef.current = activeRequest;
      lastRequestRef.current = request;

      setState({
        ...initialState,
        status: "processing",
        progress: 5,
        message: "Preparing your generation request...",
      });

      timerRef.current = setInterval(() => {
        if (
          !mountedRef.current ||
          activeRequestRef.current !== activeRequest
        ) {
          return;
        }

        const seconds = Math.floor(
          (Date.now() - activeRequest.startedAt) / 1000
        );

        // Estimated progress, never actual AI progress.
        const estimatedProgress = Math.min(
          90,
          Math.round(
            5 + 85 * (1 - Math.exp(-seconds / 18))
          )
        );

        setState((previous) => ({
          ...previous,
          progress: estimatedProgress,
          elapsedSeconds: seconds,
          message: getGenerationMessage(seconds),
        }));
      }, 500);

      try {
        const result = await generateHeadshot(request, {
          signal: controller.signal,
        });

        if (
          !mountedRef.current ||
          activeRequestRef.current !== activeRequest ||
          controller.signal.aborted
        ) {
          return null;
        }

        setState({
          status: "success",
          progress: 100,
          message: "Generation complete!",
          error: null,
          result,
          elapsedSeconds: Math.floor(
            (Date.now() - activeRequest.startedAt) / 1000
          ),
        });

        return result;
      } catch (error) {
        if (
          !mountedRef.current ||
          activeRequestRef.current !== activeRequest
        ) {
          return null;
        }

        if (
          controller.signal.aborted ||
          isGenerationCancelled(error)
        ) {
          setState({
            ...initialState,
            status: "cancelled",
            error: {
              code: "GENERATION_CANCELLED",
              message:
                "You stopped waiting. The server may still finish the generation.",
              canRetry: true,
              outcomeUnknown: true,
            },
          });

          return null;
        }

        setState({
          ...initialState,
          status: "failed",
          error: normalizeGenerationError(error),
        });

        return null;
      } finally {
        // An old request must not clear a newer request.
        if (activeRequestRef.current === activeRequest) {
          clearProgressTimer();
          activeRequestRef.current = null;
        }
      }
    },
    [clearProgressTimer]
  );

  const cancelGeneration = useCallback(() => {
    const activeRequest = activeRequestRef.current;

    if (!activeRequest) {
      return;
    }

    activeRequest.controller.abort();
  }, []);

  const retryGeneration = useCallback(() => {
    if (
      activeRequestRef.current ||
      !lastRequestRef.current
    ) {
      return Promise.resolve(null);
    }

    return startGeneration(lastRequestRef.current);
  }, [startGeneration]);

  const resetGeneration = useCallback(() => {
    const activeRequest = activeRequestRef.current;

    // Invalidate the old request before aborting it.
    activeRequestRef.current = null;

    activeRequest?.controller.abort();

    clearProgressTimer();

    lastRequestRef.current = null;

    setState(initialState);
  }, [clearProgressTimer]);

  useEffect(() => {
    mountedRef.current = true;

    return () => {
      mountedRef.current = false;

      const activeRequest = activeRequestRef.current;

      activeRequestRef.current = null;

      activeRequest?.controller.abort();

      clearProgressTimer();
    };
  }, [clearProgressTimer]);

  return {
    ...state,
    isGenerating: state.status === "processing",
    startGeneration,
    cancelGeneration,
    retryGeneration,
    resetGeneration,
  };
}
