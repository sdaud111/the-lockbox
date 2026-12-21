import AuditLog from "../components/AuditLog";
import { siteContent } from "../config/siteContent";

// Displays the signed-in user's paginated activity history.
export default function Activity() {
  const { activity: copy } = siteContent;
  return (
    <section
      className="relative mx-auto grid w-[90%] gap-6 py-8"
      aria-labelledby="activity-heading"
    >
      <header>
        <h1 id="activity-heading" className="type-route-title">
          {copy.heading}
        </h1>
        <p className="type-section-copy mt-2">{copy.description}</p>
      </header>
      <AuditLog />
    </section>
  );
}
