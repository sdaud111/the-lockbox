import { siteContent } from "../config/siteContent";

const { auth } = siteContent;

// Uses known response codes to offer a safe next step for a failed auth request.
export function authFailureMessage(error, action) {
  const { code, status } = error ?? {};
  if (status === 429) return auth.tooManyAttempts;
  if (code === "INVALID_EMAIL") return auth.invalidEmail;
  if (code === "BANNED_USER") return auth.restricted;
  if (
    action === "login" &&
    (code === "INVALID_EMAIL_OR_PASSWORD" || status === 401)
  ) {
    return auth.login.credentials;
  }
  if (action === "signup") {
    if (code === "PASSWORD_TOO_SHORT" || code === "PASSWORD_TOO_LONG")
      return auth.passwordLength;
    if (
      code === "USER_ALREADY_EXISTS" ||
      code === "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL"
    )
      return auth.existingAccount;
  }
  if (!status && !code) return auth.connectionError;
  return auth[action].error;
}
