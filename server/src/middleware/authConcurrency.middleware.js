
import AppError from "../utils/AppError.js";

export function createAuthConcurrencyLimiter(
  maxConcurrent = 2
) {
  if (
    !Number.isInteger(maxConcurrent) ||
    maxConcurrent < 1
  ) {
    throw new Error(
      "Invalid authentication concurrency limit"
    );
  }

  let activeRequests = 0;

  return (req, res, next) => {
    if (activeRequests >= maxConcurrent) {
      return next(
        new AppError(
          "Authentication is temporarily busy. Please try again.",
          503
        )
      );
    }

    activeRequests += 1;

    let released = false;

    req.releaseAuthSlot = () => {
      if (released) {
        return;
      }

      released = true;
      activeRequests -= 1;
    };

    return next();
  };
}

export const authConcurrencyLimiter =
  createAuthConcurrencyLimiter(2);
