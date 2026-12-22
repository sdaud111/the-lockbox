import { useEffect, useState } from "react";
import { FiSave } from "react-icons/fi";
import { authClient } from "../../lib/auth-client";
import Button from "../components/Button";
import ProfileOverview from "../components/ProfileOverview";
import QueryNotice from "../components/QueryNotice";
import { siteContent } from "../config/siteContent";
import { useAuth } from "../context/useAuth";
import { useSuccessNotice } from "../context/useNotice";
import { useApiAction, useApiError } from "../hooks/useApi";

// Updates the signed-in user's name and credential password through Better Auth.
export default function Profile() {
  const { user } = useAuth();
  const { profile, auth, apiErrors } = siteContent;
  const nameAction = useApiAction();
  const passwordAction = useApiAction();
  const showSuccess = useSuccessNotice();
  const [accounts, setAccounts] = useState(null);
  const [revision, setRevision] = useState(0);
  const describeError = useApiError();
  const accountsLoading = accounts?.revision !== revision;

  useEffect(() => {
    const controller = new AbortController();
    authClient
      .listAccounts({ fetchOptions: { signal: controller.signal } })
      .then(({ data, error }) => {
        if (error) throw error;
        if (!controller.signal.aborted)
          setAccounts({
            revision,
            credential: data.some(
              (account) => account.providerId === "credential",
            ),
          });
      })
      .catch((failure) => {
        if (!controller.signal.aborted)
          setAccounts({
            revision,
            error: describeError(failure, apiErrors.load),
          });
      });
    return () => controller.abort();
  }, [describeError, revision, apiErrors.load]);

  // Saves the display name using the session's user endpoint.
  function saveName(event) {
    event.preventDefault();
    const name = event.currentTarget.elements.displayName.value.trim();
    if (!name) return;
    void nameAction.run(async () => {
      const { error } = await authClient.updateUser({ name });
      if (error) throw error;
      showSuccess(profile.nameSaved);
    });
  }

  // Changes the password and revokes the account's other sessions.
  function changePassword(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const { currentPassword, newPassword } = form.elements;
    const payload = {
      currentPassword: currentPassword.value,
      newPassword: newPassword.value,
      revokeOtherSessions: true,
    };
    void passwordAction.run(async () => {
      const { error } = await authClient.changePassword(payload);
      if (error) throw error;
      form.reset();
      showSuccess(profile.passwordSaved);
    });
  }

  // Lists linked accounts again after a failed request.
  function refreshAccounts() {
    setRevision((previous) => previous + 1);
  }

  return (
    <section
      aria-labelledby="profile-heading"
      className="relative mx-auto grid w-[90%] gap-6 py-8"
    >
      <header>
        <h1 id="profile-heading" className="type-route-title">
          {profile.heading}
        </h1>
        <p className="type-section-copy mt-2">{profile.description}</p>
      </header>
      <ProfileOverview user={user} />
      <div className="grid auto-rows-fr gap-5 lg:grid-cols-2">
        <section
          className="workspace-panel flex min-h-80 flex-col gap-4"
          aria-labelledby="account-details-heading"
        >
          <h2
            id="account-details-heading"
            className="type-card-title text-accent"
          >
            {profile.accountDetails}
          </h2>
          <form className="flex flex-1 flex-col gap-3" onSubmit={saveName}>
            <label className="grid gap-1.5 text-sm font-semibold">
              {auth.fields.name}
              <input
                key={user.name}
                name="displayName"
                autoComplete="name"
                defaultValue={user.name}
                className="workspace-input"
                required
                disabled={nameAction.busy}
                pattern=".*\S.*"
              />
            </label>
            <div className="mt-auto">
              <Button
                compact
                type="submit"
                icon={<FiSave />}
                loading={nameAction.busy}
              >
                {profile.saveName}
              </Button>
            </div>
          </form>
        </section>
        <section
          className="workspace-panel flex min-h-80 flex-col gap-4"
          aria-labelledby="password-heading"
        >
          <h2 id="password-heading" className="type-card-title text-accent">
            {profile.passwordHeading}
          </h2>
          <QueryNotice
            query={{
              loading: accountsLoading,
              error: accounts?.error,
              retrying: accountsLoading && Boolean(accounts?.error),
              refresh: refreshAccounts,
            }}
          />
          {accounts?.credential === false && (
            <p className="text-sm text-muted">{profile.socialOnly}</p>
          )}
          {accounts?.credential && (
            <form className="flex flex-1 flex-col" onSubmit={changePassword}>
              <fieldset
                disabled={passwordAction.busy}
                className="flex flex-1 flex-col gap-3"
              >
                <label className="grid gap-1.5 text-sm font-semibold">
                  {profile.currentPassword}
                  <input
                    type="password"
                    name="currentPassword"
                    autoComplete="current-password"
                    className="workspace-input"
                    required
                  />
                </label>
                <label className="grid gap-1.5 text-sm font-semibold">
                  {profile.newPassword}
                  <input
                    type="password"
                    name="newPassword"
                    autoComplete="new-password"
                    minLength={8}
                    maxLength={128}
                    className="workspace-input"
                    required
                  />
                </label>
                <div className="mt-auto">
                  <Button compact type="submit" loading={passwordAction.busy}>
                    {profile.passwordHeading}
                  </Button>
                </div>
              </fieldset>
            </form>
          )}
        </section>
      </div>
    </section>
  );
}
