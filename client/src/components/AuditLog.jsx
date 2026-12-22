import { useId, useMemo, useState } from "react";
import { FiCheck, FiClock, FiMinus, FiRefreshCw } from "react-icons/fi";
import { siteContent } from "../config/siteContent";
import { useApiQuery } from "../hooks/useApi";
import Button from "./Button";
import IconAction from "./IconAction";
import Pagination from "./Pagination";
import QueryNotice from "./QueryNotice";

const { activity: copy } = siteContent;
const activityDate = new Intl.DateTimeFormat(undefined, {
  weekday: "long",
  year: "numeric",
  month: "short",
  day: "numeric",
});
const activityTime = new Intl.DateTimeFormat(undefined, {
  hour: "numeric",
  minute: "2-digit",
});
const tableCell = "px-4 py-3.5 align-middle sm:px-5";

// Labels share events from the account owner's or recipient's perspective.
function activityLabel(log) {
  if (log.action === "LINK_EXPIRED") return copy.linkExpired;
  if (log.direction === "received" && copy.recipientActions[log.action])
    return copy.recipientActions[log.action];
  return copy.actionLabels[log.action] ?? copy.unknownAction;
}

// Shows the local weekday, date, and time together.
function ActivityTime({ value }) {
  const date = new Date(value);
  return (
    <time dateTime={value} className="grid gap-0.5 whitespace-nowrap">
      <span className="font-medium text-muted">
        {activityDate.format(date)}
      </span>
      <span className="text-xs text-subtle tabular-nums">
        {activityTime.format(date)}
      </span>
    </time>
  );
}

// Loads personal activity or an administrator's filtered audit log.
export default function AuditLog({ admin = false }) {
  const heading = useId();
  const [request, setRequest] = useState({
    page: 1,
    filters: null,
    trigger: null,
    previousData: null,
  });
  const { page, filters } = request;
  const limit = admin ? 20 : 10;
  const params = useMemo(
    () => ({ page, limit, ...filters }),
    [page, limit, filters],
  );
  const query = useApiQuery(admin ? "/admin/audit-logs" : copy.apiPath, {
    params,
  });
  const pending = query.loading && !query.retrying ? request.trigger : null;
  const displayed = query.data ?? (pending ? request.previousData : undefined);

  // Restarts pagination when the administrator applies new filters.
  function applyFilters(event) {
    event.preventDefault();
    if (query.loading) return;
    const form = new FormData(event.currentTarget);
    const values = Object.fromEntries(
      [...form].map(([name, value]) => [name, value.trim()]),
    );
    if (page === 1 && JSON.stringify(filters) === JSON.stringify(values))
      return;
    setRequest({
      page: 1,
      filters: values,
      trigger: "filter",
      previousData: displayed,
    });
  }

  // Keeps the old page visible while the selected navigation button loads.
  function changePage(next, direction) {
    setRequest({
      page: next,
      filters,
      trigger: direction,
      previousData: displayed,
    });
  }

  return (
    <section
      className="workspace-panel grid min-w-0 gap-5"
      aria-labelledby={heading}
    >
      {admin && (
        <h2 id={heading} className="type-card-title">
          {copy.system}
        </h2>
      )}
      {!admin && (
        <div className="flex justify-end">
          <h2 id={heading} className="sr-only">
            {copy.heading}
          </h2>
          <IconAction
            label={copy.refresh}
            icon={FiRefreshCw}
            loading={query.refreshing}
            disabled={query.loading}
            onClick={query.refresh}
          />
        </div>
      )}
      {admin && (
        <form
          className="grid items-end gap-3 sm:grid-cols-2 xl:grid-cols-5"
          onSubmit={applyFilters}
        >
          <label className="grid gap-1.5 text-sm font-semibold">
            {copy.userId}
            <input name="userId" className="workspace-input" maxLength={128} />
          </label>
          <label className="grid gap-1.5 text-sm font-semibold">
            {copy.action}
            <select name="action" className="workspace-input">
              <option value="">{copy.allActions}</option>
              {Object.entries(copy.actionLabels).map(([action, label]) => (
                <option key={action} value={action}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label className="grid gap-1.5 text-sm font-semibold">
            {copy.from}
            <input type="date" name="from" className="workspace-input" />
          </label>
          <label className="grid gap-1.5 text-sm font-semibold">
            {copy.to}
            <input type="date" name="to" className="workspace-input" />
          </label>
          <div>
            <Button
              compact
              type="submit"
              disabled={query.loading}
              loading={pending === "filter"}
            >
              {copy.filter}
            </Button>
          </div>
        </form>
      )}
      <QueryNotice query={query} centered showLoading={!pending} />
      {displayed && (
        <>
          {displayed.logs.length === 0 ? (
            <p className="text-muted">{copy.empty}</p>
          ) : (
            <div
              className="overflow-x-auto rounded-xl border border-foreground/10"
              aria-busy={query.loading || undefined}
            >
              <table className="w-full min-w-96 text-left text-sm">
                <thead className="border-b border-foreground/10 bg-accent/8 text-xs tracking-wide text-accent">
                  <tr>
                    <th scope="col" className={tableCell}>
                      {copy.action}
                    </th>
                    {admin && (
                      <th scope="col" className={tableCell}>
                        {copy.actor}
                      </th>
                    )}
                    <th scope="col" className={tableCell}>
                      {copy.resource}
                    </th>
                    <th scope="col" className={tableCell}>
                      {copy.time}
                    </th>
                    <th scope="col" className={tableCell}>
                      {copy.result}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-foreground/10 text-muted">
                  {displayed.logs.map((log) => {
                    const expired =
                      log.action === "LINK_EXPIRED" ||
                      log.action === "SHARE_EXPIRED";
                    return (
                      <tr
                        key={log.id}
                        className="even:bg-field/45 hover:bg-accent/5"
                      >
                        <td
                          className={`${tableCell} font-semibold text-accent`}
                        >
                          {activityLabel(log)}
                          {log.fileName && (
                            <p className="mt-1 font-medium text-muted wrap-anywhere">
                              {log.fileName}
                            </p>
                          )}
                          {log.personName && (
                            <p className="mt-1 text-xs font-medium text-muted wrap-anywhere">
                              {log.direction === "received"
                                ? copy.accessFrom
                                : copy.accessTo}{" "}
                              {log.personName}
                            </p>
                          )}
                        </td>
                        {admin && (
                          <td className={`${tableCell} wrap-anywhere`}>
                            {log.actor?.email ??
                              log.actorUserId ??
                              copy.unknownActor}
                          </td>
                        )}
                        <td className={tableCell}>
                          <span className="inline-flex whitespace-nowrap rounded-full bg-field px-2.5 py-1 text-xs font-medium text-muted">
                            {copy.resourceLabels[log.resourceType] ?? "—"}
                          </span>
                          {admin && log.resourceId && (
                            <span className="block font-mono text-xs text-muted">
                              {log.resourceId}
                            </span>
                          )}
                        </td>
                        <td className={tableCell}>
                          <ActivityTime value={log.createdAt} />
                        </td>
                        <td className={tableCell}>
                          <span
                            className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${log.success && !expired ? "bg-accent/10 text-accent" : "bg-foreground/8 text-muted"}`}
                          >
                            {expired ? (
                              <FiClock aria-hidden="true" />
                            ) : log.success ? (
                              <FiCheck aria-hidden="true" />
                            ) : (
                              <FiMinus aria-hidden="true" />
                            )}
                            {expired
                              ? copy.expired
                              : log.success
                                ? copy.success
                                : copy.failure}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          <Pagination
            page={displayed.pagination.page ?? page}
            totalPages={displayed.pagination.totalPages}
            onChange={changePage}
            pending={pending}
            disabled={query.loading}
          />
        </>
      )}
    </section>
  );
}
