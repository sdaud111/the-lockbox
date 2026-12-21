import FileWorkspace from "../components/FileWorkspace";
import { siteContent } from "../config/siteContent";

// Brings the user's uploads and incoming shares together in the workspace.
export default function AllFiles() {
  const { files: copy } = siteContent;

  return (
    <section
      aria-labelledby="all-files-heading"
      className="relative mx-auto grid w-[90%] gap-6 py-8"
    >
      <header>
        <h1 id="all-files-heading" className="type-route-title">
          {copy.heading}
        </h1>
        <p className="type-section-copy mt-2">{copy.description}</p>
      </header>
      <FileWorkspace />
      <FileWorkspace received />
    </section>
  );
}
