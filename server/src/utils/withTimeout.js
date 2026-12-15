
export async function withTimeout(
    operation,
    timeoutMs,
    message = "Operation timed out."
  ) {
    let timeoutId;
  
    const timeoutPromise = new Promise((_, reject) => {
      timeoutId = setTimeout(() => {
        const error = new Error(message);
  
        error.statusCode = 504;
        error.code = "OPERATION_TIMEOUT";
  
        reject(error);
      }, timeoutMs);
    });
  
    try {
      return await Promise.race([
        Promise.resolve().then(operation),
        timeoutPromise,
      ]);
    } finally {
      clearTimeout(timeoutId);
    }
  }
  