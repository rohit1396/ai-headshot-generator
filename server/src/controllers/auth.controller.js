import {
  registerUser,
  loginUser as loginUserService,
} from "../services/auth.service.js";

import {
  setRefreshTokenCookie,
  clearRefreshTokenCookie,
} from "../utils/authCookies.js";

import {
  refreshSession,
} from "../services/refresh.service.js";

import {
  logoutSession,
  logoutAllSessions,
} from "../services/logout.service.js";

import jwtConfig from "../config/jwt.config.js";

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

export async function refresh(req, res, next) {
  try {
    const refreshToken =
      req.cookies?.[jwtConfig.refreshCookieName];

    const {
      user,
      accessToken,
      refreshToken: replacementToken,
      accessExpiresInSeconds,
      refreshExpiresAt,
    } = await refreshSession(refreshToken);

    setRefreshTokenCookie(
      res,
      replacementToken,
      refreshExpiresAt
    );

    return res.status(200).json({
      success: true,

      message: "Session refreshed successfully",

      data: {
        user,

        accessToken,

        tokenType: "Bearer",

        expiresIn: accessExpiresInSeconds,
      },
    });
  } catch (error) {
    if (error?.statusCode === 401) {
      clearRefreshTokenCookie(res);
    }

    return next(error);
  }
}

export async function logout(
  req,
  res,
  next
) {
  try {
    const refreshToken =
      req.cookies?.[
        jwtConfig.refreshCookieName
      ];

    await logoutSession(refreshToken);

    clearRefreshTokenCookie(res);

    return res.status(204).end();
  } catch (error) {
    return next(error);
  }
}

export async function logoutAll(
  req,
  res,
  next
) {
  try {
    const refreshToken =
      req.cookies?.[
        jwtConfig.refreshCookieName
      ];

    await logoutAllSessions(refreshToken);

    clearRefreshTokenCookie(res);

    return res.status(204).end();
  } catch (error) {
    if (error?.statusCode === 401) {
      clearRefreshTokenCookie(res);
    }

    return next(error);
  }
}