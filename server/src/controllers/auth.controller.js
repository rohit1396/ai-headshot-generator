import {
  registerUser,
  loginUser as loginUserService,
} from "../services/auth.service.js";

import {
  setRefreshTokenCookie,
} from "../utils/authCookies.js";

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
    req.releaseAuthSlot?.();
  }
}

export async function login(req, res, next) {
  try {
    const {
      user,
      accessToken,
      refreshToken,
      accessExpiresInSeconds,
      refreshExpiresAt,
    } = await loginUserService(
      req.validatedBody
    );

    setRefreshTokenCookie(
      res,
      refreshToken,
      refreshExpiresAt
    );

    return res.status(200).json({
      success: true,
      message: "Login successful",

      data: {
        user,
        accessToken,
        tokenType: "Bearer",
        expiresIn: accessExpiresInSeconds,
      },
    });
  } catch (error) {
    return next(error);
  } finally {
    req.releaseAuthSlot?.();
  }
}