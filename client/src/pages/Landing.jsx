import HeroHeading, { GreenText } from "../components/text/HeroHeading";
import Tagline from "../components/Tagline";
import TypewrittenText from "../components/text/TypewrittenText";
import Button from "../components/Button";
import BinaryBackground from "../components/BinaryBackground";
import VerificationBadge from "../components/VerificationBadge";
import { navigationItems, siteContent } from "../config/siteContent";
import { useAuth } from "../context/useAuth";
import { ServicesContent } from "./Services";
import { AboutContent } from "./About";
import { ContactContent } from "./Contact";
import { FaqsContent } from "./Faqs";

import { PiCompassDuotone, PiFolderLockDuotone } from "react-icons/pi";

const { hero } = siteContent;

const styles = {
  page: "relative isolate text-base text-foreground",
  content: "landing-sections relative z-10",
  home: "public-section mx-auto flex max-w-[50rem] flex-col items-center gap-5 text-center",
  heading: "grid w-full justify-items-center gap-2.5",
  description: "w-full",
  buttons: "mt-2 flex flex-wrap justify-center gap-3",
};

// Renders the landing hero and the sections linked from the main navigation.
export default function Landing() {
  const { user } = useAuth();

  return (
    <div className={styles.page}>
      <BinaryBackground spacing={20} radius={200} />

      <div className={styles.content}>
        <section
          id="home"
          aria-label={navigationItems[0].label}
          className={styles.home}
        >
          <header className={styles.heading}>
            <Tagline>{hero.tagline}</Tagline>

            <HeroHeading>
              {hero.headline}
              <br />
              <GreenText>{hero.highlightedHeadline}</GreenText>
            </HeroHeading>
          </header>

          <div className={styles.description}>
            <TypewrittenText key={hero.description} text={hero.description} />
          </div>

          <div className={styles.buttons}>
            <Button
              icon={<PiFolderLockDuotone />}
              to={user ? hero.workspace.href : hero.workspace.loginHref}
            >
              {hero.workspace.label}
            </Button>

            <Button
              variant="plain"
              icon={<PiCompassDuotone />}
              href={hero.features.href}
            >
              {hero.features.label}
            </Button>
          </div>

          <VerificationBadge {...hero.verification} />
        </section>

        <ServicesContent embedded />
        <AboutContent embedded />
        <ContactContent embedded />
        <FaqsContent embedded />
      </div>
    </div>
  );
}
