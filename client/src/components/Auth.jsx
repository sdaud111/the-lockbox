import { useState } from "react";
import { FiLock } from "react-icons/fi";
import Button from "./Button";
import GoogleLoginButton from "./GoogleLoginButton";
import { siteContent } from "../config/siteContent";

const styles = {
  page: "relative isolate flex flex-1 items-center justify-center px-5 py-10 sm:px-8 sm:py-14",
  panel:
    "relative z-10 grid w-full gap-6 rounded-3xl border border-accent/20 bg-panel/65 p-6 text-foreground shadow-lg shadow-accent/5 backdrop-blur-sm sm:p-9",
  header: "grid justify-items-center gap-3 text-center",
  icon: "rounded-xl border border-accent/20 bg-accent/10 p-3 text-xl text-accent",
  title: "type-route-title",
  form: "grid gap-4",
  field: "grid gap-2",
  label: "text-base font-medium",
  input:
    "min-w-0 w-full rounded-lg border border-foreground/15 bg-field/60 px-4 py-3 text-base text-foreground focus:border-accent focus:outline-none",
  separator:
    "flex items-center gap-4 text-sm text-muted before:h-px before:flex-1 before:bg-foreground/10 after:h-px after:flex-1 after:bg-foreground/10",
};

// Renders a labeled account form field with consistent input styling.
export function AuthField({ id, label, hint, ...inputProps }) {
  return (
    <div className={styles.field}>
      <label htmlFor={id} className={styles.label}>
        {label}
      </label>
      <input
        id={id}
        name={id}
        className={styles.input}
        aria-describedby={hint ? `${id}-hint` : undefined}
        {...inputProps}
      />
      {hint && (
        <p id={`${id}-hint`} className="text-sm text-muted">
          {hint}
        </p>
      )}
    </div>
  );
}

// Shares the account panel, email form, and Google action across both routes.
export default function Auth({
  title,
  description,
  redirectTo,
  submitLabel = title,
  onSubmit,
  loading,
  children,
  wide = false,
}) {
  const [googleLoading, setGoogleLoading] = useState(false);

  // Keeps email and Google requests from running at the same time.
  function submit(event) {
    if (googleLoading || loading) {
      event.preventDefault();
      return;
    }
    void onSubmit(event);
  }

  return (
    <div className={styles.page}>
      <section
        aria-labelledby="auth-heading"
        className={`${styles.panel} ${wide ? "max-w-xl" : "max-w-lg"}`}
      >
        <header className={styles.header}>
          <span className={styles.icon}>
            <FiLock aria-hidden="true" />
          </span>
          <h1 id="auth-heading" className={styles.title}>
            {title}
          </h1>
          {description && <p className="text-sm text-muted">{description}</p>}
        </header>

        <form className={styles.form} onSubmit={submit} aria-busy={loading}>
          {children}

          <Button type="submit" pill loading={loading} disabled={googleLoading}>
            {submitLabel}
          </Button>
        </form>

        <div className={styles.separator}>{siteContent.auth.separator}</div>
        <GoogleLoginButton
          redirectTo={redirectTo}
          disabled={loading}
          onLoadingChange={setGoogleLoading}
        />
      </section>
    </div>
  );
}
