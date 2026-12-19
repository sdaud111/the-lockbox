import { and, eq, gt, isNull, or } from "drizzle-orm";
import { db } from "../db/index.js";
import { fileShares, files } from "../db/schema.js";
import { isValidUuid } from "../middleware/validateParams.js";

// Looks up a file and evaluates the caller's access level ('owner' | 'download' | 'view' | null).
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

  const now = new Date();
  const [share] = await db
    .select({ permission: fileShares.permission })
    .from(fileShares)
    .where(
      and(
        eq(fileShares.fileId, fileId),
        eq(fileShares.sharedWithUserId, userId),
        isNull(fileShares.revokedAt),
        or(isNull(fileShares.expiresAt), gt(fileShares.expiresAt, now)),
      ),
    )
    .limit(1);

  if (share) {
    return { file, permission: share.permission, exists: true };
  }

  return { file: null, permission: null, exists: true };
}

// Returns the caller's permission level for a file ('owner' | 'download' | 'view' | null).
export async function getFileAccess(userId, fileId) {
  const { permission } = await getAuthorizedFile(userId, fileId);
  return permission;
}

export const accessService = {
  getAuthorizedFile,
  getFileAccess,
};
