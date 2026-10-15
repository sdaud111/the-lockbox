import { auth } from "../auth.js";
import { fromNodeHeaders } from "better-auth/node";

export const authenticate = async (req, res, next) => {
  const session = await auth.api.getSession({
    headers: fromNodeHeaders(req.headers),
  });
  if (!session) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  req.user = session.user;
  req.session = session.session;

  next();
};

export const authenticateAdmin = async (req, res, next) => {
  const session = await auth.api.getSession({
    headers: fromNodeHeaders(req.headers),
  });
  if (!session) {
    return res.status(401).json({ error: "Unauthorized" });
  }
  if (session.user.role !== "admin") {
    return res.status(403).json({ error: "You are not an admin" });
  }

  req.user = session.user;
  req.session = session.session;

  next();
};
