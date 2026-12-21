import { PiUserCircleDuotone } from "react-icons/pi";
import { siteContent } from "../config/siteContent";
import { useAuth } from "../context/useAuth";

// Displays the account details from the protected session.
export default function Profile() {
  const { user } = useAuth();
  const { profile, auth } = siteContent;

  return (
    <section
      aria-labelledby="profile-heading"
      className="public-section mx-auto w-full max-w-3xl"
    >
      <div className="workspace-panel">
        <PiUserCircleDuotone
          aria-hidden="true"
          className="mb-4 text-4xl text-accent"
        />
        <h1 id="profile-heading" className="type-panel-title">
          {profile.heading}
        </h1>
        <p className="type-card-copy mt-2">{profile.description}</p>

        <dl className="mt-7 grid gap-5 rounded-xl border border-foreground/10 bg-field/60 p-4 sm:grid-cols-2">
          <div className="min-w-0">
            <dt className="text-sm text-muted">{auth.fields.name}</dt>
            <dd className="mt-1 font-semibold wrap-anywhere">{user.name}</dd>
          </div>
          <div className="min-w-0">
            <dt className="text-sm text-muted">{auth.fields.email}</dt>
            <dd className="mt-1 font-semibold wrap-anywhere">{user.email}</dd>
          </div>
        </dl>
      </div>
    </section>
  );
}
