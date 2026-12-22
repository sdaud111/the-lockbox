import { useEffect, useState } from "react";
import { authClient } from "../../lib/auth-client";
import AuditLog from "../components/AuditLog";
import Button from "../components/Button";
import Pagination from "../components/Pagination";
import QueryNotice from "../components/QueryNotice";
import { siteContent } from "../config/siteContent";
import { useInvalidateApiReads } from "../context/apiReads";
import { useAuth } from "../context/useAuth";
import { useSuccessNotice } from "../context/useNotice";
import { useApiAction, useApiError } from "../hooks/useApi";

const { admin: copy, auth, apiErrors } = siteContent;
const limit = 20;

// Manages users through Better Auth and displays the system audit log.
export default function Admin() {
  const { user } = useAuth();
  const [request, setRequest] = useState({
    page: 1,
    search: "",
    trigger: null,
  });
  const invalidate = useInvalidateApiReads();
  const [accounts, setAccounts] = useState(null);
  const showSuccess = useSuccessNotice();
  const { pending, busy, run } = useApiAction();
  const describeError = useApiError();
  const listLoading = accounts?.request !== request;
  const listPending = listLoading ? request.trigger : null;
  const pendingButton = pending ?? listPending;

  useEffect(() => {
    const controller = new AbortController();
    const { page, search } = request;
    const query = { limit, offset: (page - 1) * limit };
    if (search)
      Object.assign(query, {
        searchField: "email",
        searchOperator: "contains",
        searchValue: search,
      });
    authClient.admin
      .listUsers({ query, fetchOptions: { signal: controller.signal } })
      .then(({ data, error: failure }) => {
        if (failure) throw failure;
        if (!controller.signal.aborted) setAccounts({ request, data });
      })
      .catch((failure) => {
        if (!controller.signal.aborted)
          setAccounts({
            request,
            error: describeError(failure, apiErrors.load),
          });
      });
    return () => controller.abort();
  }, [request, describeError]);

  // Reloads the list and the audit log after an admin operation.
  function refreshAfterChange(trigger) {
    setRequest((previous) => ({ ...previous, trigger }));
    invalidate?.([siteContent.activity.apiPath, "/admin/audit-logs"]);
  }

  // Retries the current user query without changing its filters or page.
  function retry() {
    setRequest((previous) => ({ ...previous, trigger: "retry" }));
  }

  // Applies the email search from the first page.
  function searchUsers(event) {
    event.preventDefault();
    if (listLoading || busy) return;
    const email = event.currentTarget.elements.email.value.trim();
    if (email === request.search && request.page === 1) return;
    setRequest({ page: 1, search: email, trigger: "search" });
  }

  // Changes one role and refreshes the server's resulting account state.
  function saveRole(event, account) {
    event.preventDefault();
    if (listLoading || busy) return;
    const role = event.currentTarget.elements.role.value;
    const id = `role-${account.id}`;
    void run(
      async () => {
        const { error: failure } = await authClient.admin.setRole({
          userId: account.id,
          role,
        });
        if (failure) throw failure;
        showSuccess(copy.saved);
        refreshAfterChange(id);
      },
      { id },
    );
  }

  // Confirms a ban, then applies the selected account status.
  function toggleBan(account) {
    if (listLoading || busy) return;
    if (!account.banned && !window.confirm(copy.confirmBan)) return;
    const id = `ban-${account.id}`;
    void run(
      async () => {
        const payload = { userId: account.id };
        const { error: failure } = account.banned
          ? await authClient.admin.unbanUser(payload)
          : await authClient.admin.banUser(payload);
        if (failure) throw failure;
        showSuccess(copy.saved);
        refreshAfterChange(id);
      },
      { id },
    );
  }

  // Leaves the previous page visible while its navigation button loads.
  function changePage(page, trigger) {
    setRequest((previous) => ({ ...previous, page, trigger }));
  }

  return (
    <section
      className="relative mx-auto grid w-[90%] gap-6 py-8"
      aria-labelledby="admin-heading"
    >
      <header>
        <h1 id="admin-heading" className="type-route-title">
          {copy.heading}
        </h1>
        <p className="type-section-copy mt-2">{copy.description}</p>
      </header>
      <section
        className="workspace-panel grid gap-4"
        aria-labelledby="admin-users"
      >
        <h2 id="admin-users" className="type-card-title">
          {copy.users}
        </h2>
        <form onSubmit={searchUsers} className="flex flex-wrap items-end gap-3">
          <label className="grid gap-1.5 text-sm font-semibold">
            {copy.search}
            <input name="email" type="search" className="workspace-input" />
          </label>
          <Button
            compact
            type="submit"
            disabled={listLoading || busy}
            loading={listPending === "search"}
          >
            {copy.searchAction}
          </Button>
        </form>
        <QueryNotice
          query={{
            loading: listLoading,
            error: accounts?.error,
            retrying: listPending === "retry",
            refresh: retry,
          }}
          showLoading={!listPending}
        />
        {accounts?.data && (
          <>
            {accounts.data.users.length === 0 ? (
              <p className="text-muted">{copy.noUsers}</p>
            ) : (
              <div
                className="overflow-x-auto"
                aria-busy={listLoading || undefined}
              >
                <table className="w-full text-left text-sm">
                  <thead className="text-muted">
                    <tr>
                      <th scope="col" className="p-3">
                        {auth.fields.email}
                      </th>
                      <th scope="col" className="p-3">
                        {copy.role}
                      </th>
                      <th scope="col" className="p-3">
                        {siteContent.activity.result}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {accounts.data.users.map((account) => (
                      <tr
                        key={account.id}
                        className="border-t border-foreground/10"
                      >
                        <td className="p-3 wrap-anywhere">{account.email}</td>
                        <td className="p-3">
                          {user.id === account.id ? (
                            account.role
                          ) : (
                            <form
                              onSubmit={(event) => saveRole(event, account)}
                              className="flex flex-wrap items-center gap-2"
                            >
                              <select
                                key={account.role}
                                name="role"
                                aria-label={`${copy.role} · ${account.email}`}
                                defaultValue={account.role || "user"}
                                className="workspace-input max-w-28"
                                disabled={busy || listLoading}
                              >
                                <option value="user">User</option>
                                <option value="admin">Admin</option>
                              </select>
                              <Button
                                compact
                                variant="plain"
                                type="submit"
                                disabled={busy || listLoading}
                                loading={pendingButton === `role-${account.id}`}
                              >
                                {copy.saveRole}
                              </Button>
                            </form>
                          )}
                        </td>
                        <td className="p-3">
                          <div className="flex flex-wrap items-center gap-2">
                            <span>
                              {account.banned ? copy.banned : copy.active}
                            </span>
                            {user.id !== account.id && (
                              <Button
                                compact
                                variant="plain"
                                disabled={busy || listLoading}
                                loading={pendingButton === `ban-${account.id}`}
                                onClick={() => toggleBan(account)}
                              >
                                {account.banned ? copy.unban : copy.ban}
                              </Button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <Pagination
              page={accounts.request.page}
              totalPages={Math.ceil(accounts.data.total / limit)}
              onChange={changePage}
              pending={listPending}
              disabled={busy || listLoading}
            />
          </>
        )}
      </section>
      <AuditLog admin />
    </section>
  );
}
