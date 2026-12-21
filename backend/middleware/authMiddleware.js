import { auth } from "../auth.js";
import { fromNodeHeaders } from "better-auth/node";

// Returns true when the user has an active (permanent or unexpired) ban.
function isActivelyBanned(user) {
  if (!user?.banned) return false;
  if (!user.banExpires) return true;
  const expiresAt = new Date(user.banExpires).getTime();
  return Number.isNaN(expiresAt) || expiresAt > Date.now();
}

// Requires a valid, non-banned session and attaches req.user and req.session.
export const authenticate = async (req, res, next) => {
  const session = await auth.api.getSession({
    headers: fromNodeHeaders(req.headers),
  });
  if (!session) {
    return res.status(401).json({ error: "Unauthorized" });
  }
  if (isActivelyBanned(session.user)) {
    return res.status(403).json({ error: "Account is banned" });
  }

  req.user = session.user;
  req.session = session.session;

  next();
};

// Requires a valid, non-banned session with role === "admin".
export const authenticateAdmin = async (req, res, next) => {
  const session = await auth.api.getSession({
    headers: fromNodeHeaders(req.headers),
  });
  if (!session) {
    return res.status(401).json({ error: "Unauthorized" });
  }
  if (isActivelyBanned(session.user)) {
    return res.status(403).json({ error: "Account is banned" });
  }
  if (session.user.role !== "admin") {
    return res.status(403).json({ error: "You are not an admin" });
  }

  req.user = session.user;
  req.session = session.session;

  next();
};
