import { navigationItems } from "../config/siteContent";
import HeroHeading, { GreenText } from "../components/text/HeroHeading";
import Tagline from "../components/Tagline";
import NormalText from "../components/text/NormalText";
import VerificationBadge from "../components/VerificationBadge";
import Button from "../components/Button";
import BinaryBackground from "../components/BinaryBackground";

import { FiShield, FiBook } from "react-icons/fi";

const styles = {
  page: "relative isolate text-base text-white",
  content: "relative z-10",
  home:
    "flex flex-col items-center justify-start min-h-[125vh] scroll-mt-24 px-8 pb-8 pt-[18vh]",
  heroContainer:
    "flex flex-col gap-6 justify-center items-center h-fit w-full lg:w-[50%] text-center",
  description: "px-4",
  buttons: "flex flex-wrap justify-center gap-3 my-4",
  section: "min-h-[125vh] scroll-mt-24 px-8 py-32",
  heading: "text-center text-4xl font-bold",
};

const homeSection = navigationItems[0];

const additionalSections = navigationItems.filter(
  (item) => item.id !== homeSection.id
);

export default function Landing() {
  return (
    <div className={styles.page}>
      <BinaryBackground color="#43d9bd" spacing={20} radius={200} />

      <div className={styles.content}>
        <section
          id={homeSection.id}
          aria-label={homeSection.label}
          className={styles.home}
        >
          <div className={styles.heroContainer}>
            <Tagline>
              Zero-Knowledge Verification Architecture
            </Tagline>

            <HeroHeading>
              Built for Paranoia.
              <br />
              <GreenText>Engineered for Trust.</GreenText>
            </HeroHeading>

            <div className={styles.description}>
              <NormalText>
                Keep sensitive information protected, manage permissions
                with ease, and share with confidence with Lockbox.
              </NormalText>
            </div>

            <div className={styles.buttons}>
              <Button variant="plain" icon={<FiBook />}>
                Our Cryptography Thesis
              </Button>

              <Button variant="solid" icon={<FiShield />}>
                View Audit Reports 2026
              </Button>
            </div>

            <VerificationBadge value="0x4f8b2d...91e3_SHA3_512_SECURE_ENCLAVE" />
          </div>
        </section>

        {additionalSections.map(({ id, label }) => (
          <section
            key={id}
            id={id}
            aria-labelledby={`${id}-heading`}
            className={styles.section}
          >
            <h2 id={`${id}-heading`} className={styles.heading}>
              {label}
            </h2>
          </section>
        ))}
      </div>
    </div>
  );
}