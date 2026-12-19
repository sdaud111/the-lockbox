import { eq } from "drizzle-orm";
import { db } from "../db/index.js";
import { files } from "../db/schema.js";
import { isValidUuid } from "../middleware/validateParams.js";

// Looks up a file and evaluates the caller's access level ('owner' or null).
export async function getAuthorizedFile(userId, fileId) {
  if (!userId || !isValidUuid(fileId)) {
    return { file: null, permission: null, exists: false };
  }

  const [file] = await db
    .select()
    .from(files)
    .where(eq(files.id, fileId))
    .limit(1);

  if (!file) {
    return { file: null, permission: null, exists: false };
  }

  if (file.ownerId === userId) {
    return { file, permission: "owner", exists: true };
  }

  // Phase 4 extends this check to honor active (non-revoked, non-expired) file_shares.
  return { file: null, permission: null, exists: true };
}

// Returns the caller's permission level for a file ('owner') or null.
export async function getFileAccess(userId, fileId) {
  const { permission } = await getAuthorizedFile(userId, fileId);
  return permission;
}

export const accessService = {
  getAuthorizedFile,
  getFileAccess,
};
