import { useEffect, useState } from "react";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import { navigationItems } from "../config/siteContent";

const homeSection = navigationItems[0];

const additionalSections = navigationItems.filter(
  (item) => item.id !== homeSection.id
);

export default function LandingPage() {
  const [activeSection, setActiveSection] = useState(homeSection.id);

  useEffect(() => {
    function updateActiveSection() {
      const navbarOffset = 98;
      let currentSection = homeSection.id;

      for (const { id } of navigationItems) {
        const section = document.getElementById(id);

        if (
          section &&
          section.getBoundingClientRect().top <= navbarOffset
        ) {
          currentSection = id;
        }
      }

      setActiveSection(currentSection);
    }

    updateActiveSection();

    window.addEventListener("scroll", updateActiveSection, {
      passive: true,
    });
    window.addEventListener("resize", updateActiveSection);

    return () => {
      window.removeEventListener("scroll", updateActiveSection);
      window.removeEventListener("resize", updateActiveSection);
    };
  }, []);

  return (
    <div className="text-lg text-white">
      <Navbar activeSection={activeSection} />

      <main>
        <section
          id={homeSection.id}
          aria-label={homeSection.label}
          className="
            min-h-[125vh] scroll-mt-24 px-8 pb-8 pt-32
            bg-[radial-gradient(ellipse_at_0%_110%,rgba(13,93,86,0.9)_0%,transparent_45%),radial-gradient(ellipse_at_100%_110%,rgba(13,93,86,0.9)_0%,transparent_45%),linear-gradient(to_bottom,#020314_0%,#050511_75%,#07332f_95%,#0d5d56_110%)]
          "
        >
          {/* Add your home content here. */}
        </section>

        {additionalSections.map(({ id, label }) => (
          <section
            key={id}
            id={id}
            aria-labelledby={`${id}-heading`}
            className="min-h-[125vh] scroll-mt-24 bg-black px-8 py-32"
          >
            <h2
              id={`${id}-heading`}
              className="text-center text-4xl font-bold"
            >
              {label}
            </h2>
          </section>
        ))}
      </main>

      <Footer />
    </div>
  );
}