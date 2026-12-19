import { FiArrowRight } from "react-icons/fi";
import BinaryBackground from "../components/BinaryBackground";
import { siteContent } from "../config/siteContent";

const { contact } = siteContent;
const contactEmail =
  import.meta.env.VITE_CONTACT_EMAIL?.trim() || contact.email;

const field =
  "w-full rounded-lg border border-foreground/15 bg-field/60 px-4 py-3 text-base text-foreground placeholder:text-placeholder focus:border-accent focus:outline-none";

// Renders the email draft form on the landing page or the contact route.
export function ContactContent({ embedded = false }) {
  const Heading = embedded ? "h2" : "h1";

  // Opens a mail draft with the visitor's message and reply address.
  function openEmailDraft(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const replyTo = String(form.get("email")).trim();
    const message = String(form.get("message")).trim();
    const subject = encodeURIComponent(contact.form.subject);
    const body = encodeURIComponent(
      `${message}\r\n\r\n${contact.form.replyLabel}: ${replyTo}`,
    );

    window.location.href = `mailto:${contactEmail}?subject=${subject}&body=${body}`;
  }

  return (
    <section
      id="contact"
      aria-labelledby="contact-heading"
      className="public-section mx-auto max-w-5xl"
    >
      <div className="w-full rounded-3xl border border-accent/20 bg-panel/65 px-6 py-10 shadow-lg shadow-accent/5 sm:px-12 sm:py-14">
        <header className="mx-auto mb-8 max-w-xl text-center">
          <Heading id="contact-heading" className="type-panel-title">
            {contact.pageHeading}
          </Heading>
          <p className="mt-4 type-section-copy">{contact.description}</p>
        </header>

        <form
          onSubmit={openEmailDraft}
          aria-describedby="contact-delivery-note"
          className="mx-auto max-w-xl space-y-5"
        >
          <label className="block">
            <span className="mb-2 block font-medium">
              {contact.form.emailLabel}
            </span>
            <input
              name="email"
              type="email"
              autoComplete="email"
              placeholder={contact.form.emailPlaceholder}
              required
              className={field}
            />
          </label>

          <label className="block">
            <span className="mb-2 block font-medium">
              {contact.form.messageLabel}
            </span>
            <textarea
              name="message"
              rows={4}
              placeholder={contact.form.messagePlaceholder}
              required
              maxLength={1500}
              className={`${field} resize-y`}
            />
          </label>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p id="contact-delivery-note" className="type-card-copy">
              {contact.form.deliveryNote}
            </p>
            <button
              type="submit"
              className="type-button inline-flex w-fit shrink-0 items-center gap-2 rounded-lg bg-accent px-5 py-3 text-on-accent transition-colors hover:bg-accent-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent"
            >
              {contact.form.submitLabel}
              <FiArrowRight aria-hidden="true" />
            </button>
          </div>
        </form>
      </div>
    </section>
  );
}

// Displays the contact form on its standalone route.
export default function Contact() {
  return (
    <div className="relative isolate flex-1 text-foreground">
      <BinaryBackground spacing={20} radius={200} />
      <div className="relative z-10">
        <ContactContent />
      </div>
    </div>
  );
}
