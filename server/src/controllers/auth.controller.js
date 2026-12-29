
import {
    registerUser,
  } from "../services/auth.service.js";
  
  export async function register(req, res, next) {
    try {
      const user = await registerUser(
        req.validatedBody
      );
  
      return res.status(201).json({
        success: true,
        message: "User registered successfully",
        data: {
          user,
        },
      });
    } catch (error) {
      return next(error);
    } finally {
      req.releaseRegistrationSlot?.();
    }
  }
  