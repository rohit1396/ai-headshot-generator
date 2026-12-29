
import AppError from "../utils/AppError.js";

export function createRegistrationConcurrencyLimiter(
  maxConcurrent = 2
) {
  let activeRequests = 0;

  return (req, res, next) => {
    if (activeRequests >= maxConcurrent) {
      return next(
        new AppError(
          "Registration is temporarily busy. Please try again.",
          503
        )
      );
    }

    activeRequests += 1;

    let released = false;

    req.releaseRegistrationSlot = () => {
      if (released) {
        return;
      }

      released = true;
      activeRequests -= 1;
    };

    return next();
  };
}

export const registrationConcurrencyLimiter =
  createRegistrationConcurrencyLimiter();
