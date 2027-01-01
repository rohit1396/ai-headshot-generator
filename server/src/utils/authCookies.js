import jwtConfig from "../config/jwt.config.js";

export function setRefreshTokenCookie(
  res,
  refreshToken,
  expiresAt
) {
  res.cookie(
    jwtConfig.refreshCookieName,

    refreshToken,

    {
      httpOnly: true,

      secure: jwtConfig.cookieSecure,

      sameSite: jwtConfig.cookieSameSite,

      path: jwtConfig.cookiePath,

      expires: expiresAt,
    }
  );
}