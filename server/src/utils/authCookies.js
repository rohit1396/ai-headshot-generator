import jwtConfig from "../config/jwt.config.js";

function refreshCookieOptions() {
  return {
    httpOnly: true,

    secure: jwtConfig.cookieSecure,

    sameSite: jwtConfig.cookieSameSite,

    path: jwtConfig.cookiePath,
  };
}

export function setRefreshTokenCookie(
  res,
  refreshToken,
  expiresAt
) {
  res.cookie(
    jwtConfig.refreshCookieName,

    refreshToken,

    {
      ...refreshCookieOptions(),

      expires: expiresAt,
    }
  );
}

export function clearRefreshTokenCookie(res) {
  res.clearCookie(
    jwtConfig.refreshCookieName,
    refreshCookieOptions()
  );
}