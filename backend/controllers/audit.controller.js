import { and, count, desc, eq, gte, lte, sql } from "drizzle-orm";
import { db } from "../db/index.js";
import { AUDIT_ACTIONS, auditLogs, user } from "../db/schema.js";

export const DEFAULT_PAGE = 1;
export const DEFAULT_LIMIT = 20;
export const MAX_LIMIT = 100;

export const AUDIT_LOG_COLUMNS = Object.freeze({
  id: auditLogs.id,
  actorUserId: auditLogs.actorUserId,
  action: auditLogs.action,
  resourceType: auditLogs.resourceType,
  resourceId: auditLogs.resourceId,
  success: auditLogs.success,
  ipAddress: auditLogs.ipAddress,
  userAgent: auditLogs.userAgent,
  details: auditLogs.details,
  createdAt: auditLogs.createdAt,
});

const AUDIT_ACTION_SET = new Set(AUDIT_ACTIONS);
const POSITIVE_INT_RE = /^\d+$/;
const DATE_ONLY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const MAX_USER_ID_LENGTH = 128;

// Reads an optional single string query parameter, rejecting duplicate arrays.
function readOptionalStringParam(raw) {
  if (raw === undefined) {
    return { present: false, value: null };
  }
  if (typeof raw !== "string") {
    return { invalid: true };
  }
  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    return { present: false, value: null };
  }
  return { present: true, value: trimmed };
}

// Parses and validates page and limit query parameters with safe defaults.
function parsePagination(query) {
  const pageParam = readOptionalStringParam(query.page);
  if (pageParam.invalid) {
    return { error: "Invalid page parameter" };
  }
  let page = DEFAULT_PAGE;
  if (pageParam.present) {
    if (!POSITIVE_INT_RE.test(pageParam.value)) {
      return { error: "Invalid page parameter" };
    }
    const parsedPage = Number(pageParam.value);
    if (!Number.isSafeInteger(parsedPage) || parsedPage < 1) {
      return { error: "Invalid page parameter" };
    }
    page = parsedPage;
  }

  const limitParam = readOptionalStringParam(query.limit);
  if (limitParam.invalid) {
    return { error: "Invalid limit parameter" };
  }
  let limit = DEFAULT_LIMIT;
  if (limitParam.present) {
    if (!POSITIVE_INT_RE.test(limitParam.value)) {
      return { error: "Invalid limit parameter" };
    }
    const parsedLimit = Number(limitParam.value);
    if (
      !Number.isSafeInteger(parsedLimit) ||
      parsedLimit < 1 ||
      parsedLimit > MAX_LIMIT
    ) {
      return { error: "Invalid limit parameter" };
    }
    limit = parsedLimit;
  }

  return { page, limit };
}

// Parses an ISO timestamp or YYYY-MM-DD date-only string into a UTC Date boundary.
function parseDateParam(raw, boundary) {
  const param = readOptionalStringParam(raw);
  if (param.invalid) {
    return { invalid: true };
  }
  if (!param.present) {
    return { value: null };
  }

  const dateOnlyMatch = DATE_ONLY_RE.exec(param.value);
  if (dateOnlyMatch) {
    const year = Number(dateOnlyMatch[1]);
    const month = Number(dateOnlyMatch[2]);
    const day = Number(dateOnlyMatch[3]);
    const date =
      boundary === "end"
        ? new Date(Date.UTC(year, month - 1, day, 23, 59, 59, 999))
        : new Date(Date.UTC(year, month - 1, day, 0, 0, 0, 0));

    if (
      date.getUTCFullYear() !== year ||
      date.getUTCMonth() !== month - 1 ||
      date.getUTCDate() !== day
    ) {
      return { invalid: true };
    }
    return { value: date };
  }

  const date = new Date(param.value);
  if (Number.isNaN(date.getTime())) {
    return { invalid: true };
  }
  return { value: date };
}

// Parses and validates optional admin audit log filter query parameters.
function parseAdminFilters(query) {
  const userIdParam = readOptionalStringParam(query.userId);
  if (
    userIdParam.invalid ||
    (userIdParam.present && userIdParam.value.length > MAX_USER_ID_LENGTH)
  ) {
    return { error: "Invalid userId filter" };
  }

  const actionParam = readOptionalStringParam(query.action);
  if (
    actionParam.invalid ||
    (actionParam.present && !AUDIT_ACTION_SET.has(actionParam.value))
  ) {
    return { error: "Invalid action filter" };
  }

  const fromParam = parseDateParam(query.from, "start");
  if (fromParam.invalid) {
    return { error: "Invalid 'from' date" };
  }

  const toParam = parseDateParam(query.to, "end");
  if (toParam.invalid) {
    return { error: "Invalid 'to' date" };
  }

  if (
    fromParam.value &&
    toParam.value &&
    fromParam.value.getTime() > toParam.value.getTime()
  ) {
    return { error: "'from' date must be before or equal to 'to' date" };
  }

  return {
    userId: userIdParam.value,
    action: actionParam.value,
    from: fromParam.value,
    to: toParam.value,
  };
}

// Builds standardized pagination metadata from total row count.
function buildPaginationMeta(page, limit, total) {
  const safeTotal = Number(total ?? 0);
  return {
    page,
    limit,
    total: safeTotal,
    totalPages: safeTotal === 0 ? 0 : Math.ceil(safeTotal / limit),
  };
}

// Returns paginated audit log entries scoped strictly to the authenticated user.
export async function listOwnAuditLogs(req, res) {
  const query = req.query ?? {};
  const pagination = parsePagination(query);
  if (pagination.error) {
    return res.status(400).json({ error: pagination.error });
  }

  const { page, limit } = pagination;
  const whereClause = eq(auditLogs.actorUserId, req.user.id);
  const offset = (page - 1) * limit;

  const [countRows, logs] = await Promise.all([
    db.select({ total: count() }).from(auditLogs).where(whereClause),
    db
      .select(AUDIT_LOG_COLUMNS)
      .from(auditLogs)
      .where(whereClause)
      .orderBy(desc(auditLogs.createdAt), desc(auditLogs.id))
      .limit(limit)
      .offset(offset),
  ]);

  res.set("Cache-Control", "no-store");
  return res.status(200).json({
    logs,
    pagination: buildPaginationMeta(page, limit, countRows[0]?.total),
  });
}

// Lists account activity, recipient share events, and elapsed access expiries.
export async function listAccountActivity(req, res) {
  const pagination = parsePagination(req.query ?? {});
  if (pagination.error) {
    return res.status(400).json({ error: pagination.error });
  }

  const account = req.user.id;
  const { page, limit } = pagination;
  const rows = await db.execute(sql`
    with activity as (
      select
        audit.id::text as id,
        case when audit.actor_user_id = ${account} then audit.actor_user_id end as "actorUserId",
        audit.action::text as action,
        audit.resource_type as "resourceType",
        audit.resource_id as "resourceId",
        audit.success,
        case when audit.actor_user_id = ${account} then audit.ip_address end as "ipAddress",
        case when audit.actor_user_id = ${account} then audit.user_agent end as "userAgent",
        case when audit.actor_user_id = ${account} then audit.details end as details,
        audit.created_at as "createdAt",
        case when audit.actor_user_id = ${account} then 'own' else 'received' end as direction,
        coalesce(audit.details ->> 'fileName', file.original_name) as "fileName",
        nullif(trim(person.name), '') as "personName"
      from audit_logs audit
      left join files file on audit.success and file.id::text = case
        when audit.resource_type = 'file' then audit.resource_id
        when audit.resource_type in ('share', 'link') then audit.details ->> 'fileId'
      end
      left join "user" person on audit.success and audit.resource_type = 'share'
        and audit.action in ('SHARE_CREATE', 'SHARE_UPDATE', 'SHARE_REVOKE')
        and person.id = case
          when audit.actor_user_id = ${account} then audit.details ->> 'sharedWithUserId'
          else audit.actor_user_id
        end
      where audit.actor_user_id = ${account}
        or (
          audit.success and audit.resource_type = 'share'
          and audit.action in ('SHARE_CREATE', 'SHARE_UPDATE', 'SHARE_REVOKE')
          and (audit.details ->> 'sharedWithUserId') = ${account}
        )
      union all
      select
        'link-expired:' || link.id, null, 'LINK_EXPIRED', 'link', link.id::text,
        true, null, null, null, link.expires_at, 'own', file.original_name, null
      from share_links link
      join files file on file.id = link.file_id
      where file.owner_id = ${account} and link.created_by = ${account}
        and link.expires_at <= current_timestamp
        and (link.revoked_at is null or link.revoked_at > link.expires_at)
      union all
      select
        'share-expired:' || share.id, null, 'SHARE_EXPIRED', 'share', share.id::text,
        true, null, null, null, share.expires_at, 'received', file.original_name,
        nullif(trim(person.name), '')
      from file_shares share
      join files file on file.id = share.file_id
      left join "user" person on person.id = share.shared_by_user_id
      where share.shared_with_user_id = ${account}
        and share.expires_at <= current_timestamp
        and (share.revoked_at is null or share.revoked_at > share.expires_at)
    )
    select entry.*, totals.total
    from (select count(*) as total from activity) totals
    left join lateral (
      select * from activity
      order by "createdAt" desc, id desc
      limit ${limit} offset ${(page - 1) * limit}
    ) entry on true
    order by entry."createdAt" desc, entry.id desc
  `);
  const logs = rows.flatMap(({ total, createdAt, ...log }) =>
    log.id
      ? [
          {
            ...log,
            createdAt: auditLogs.createdAt.mapFromDriverValue(createdAt),
          },
        ]
      : [],
  );

  return res.status(200).json({
    logs,
    pagination: buildPaginationMeta(page, limit, rows[0]?.total),
  });
}

// Returns paginated, filterable system-wide audit logs with actor summaries for admins.
export async function listAdminAuditLogs(req, res) {
  const query = req.query ?? {};
  const pagination = parsePagination(query);
  if (pagination.error) {
    return res.status(400).json({ error: pagination.error });
  }

  const filters = parseAdminFilters(query);
  if (filters.error) {
    return res.status(400).json({ error: filters.error });
  }

  const { page, limit } = pagination;
  const { userId, action, from, to } = filters;

  const conditions = [];
  if (userId) conditions.push(eq(auditLogs.actorUserId, userId));
  if (action) conditions.push(eq(auditLogs.action, action));
  if (from) conditions.push(gte(auditLogs.createdAt, from));
  if (to) conditions.push(lte(auditLogs.createdAt, to));

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;
  const offset = (page - 1) * limit;

  const [countRows, rows] = await Promise.all([
    db.select({ total: count() }).from(auditLogs).where(whereClause),
    db
      .select({
        ...AUDIT_LOG_COLUMNS,
        actorId: user.id,
        actorName: user.name,
        actorEmail: user.email,
      })
      .from(auditLogs)
      .leftJoin(user, eq(auditLogs.actorUserId, user.id))
      .where(whereClause)
      .orderBy(desc(auditLogs.createdAt), desc(auditLogs.id))
      .limit(limit)
      .offset(offset),
  ]);

  const logs = rows.map((row) => ({
    id: row.id,
    actorUserId: row.actorUserId,
    action: row.action,
    resourceType: row.resourceType,
    resourceId: row.resourceId,
    success: row.success,
    ipAddress: row.ipAddress,
    userAgent: row.userAgent,
    details: row.details,
    createdAt: row.createdAt,
    actor: row.actorId
      ? { id: row.actorId, name: row.actorName, email: row.actorEmail }
      : null,
  }));

  res.set("Cache-Control", "no-store");
  return res.status(200).json({
    logs,
    pagination: buildPaginationMeta(page, limit, countRows[0]?.total),
  });
}
