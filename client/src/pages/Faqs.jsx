import { siteContent } from "../config/siteContent";
import { useId, useState } from "react";
import {
  FiArrowRight,
  FiChevronDown,
  FiHelpCircle,
  FiSearch,
} from "react-icons/fi";
import BinaryBackground from "../components/BinaryBackground";

const panel = "rounded-2xl border border-foreground/10 bg-panel/55";
const focus =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent";

// Renders a question and its expandable answer.
function FaqItem({ faq, open, onToggle, Heading = "h2" }) {
  const id = useId();
  const questionId = `${id}-question`;
  const answerId = `${id}-answer`;

  return (
    <article className={panel}>
      <Heading>
        <button
          id={questionId}
          type="button"
          aria-expanded={open}
          aria-controls={answerId}
          onClick={onToggle}
          className={`flex w-full items-center gap-4 rounded-2xl px-5 py-5 text-left transition-colors hover:bg-foreground/5 sm:px-6 ${focus}`}
        >
          <span className="rounded-lg bg-accent/10 p-2.5 text-accent">
            <FiHelpCircle aria-hidden="true" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-xs font-medium text-accent">
              {faq.topic}
            </span>
            <span className="mt-1 block text-lg font-semibold text-foreground">
              {faq.question}
            </span>
          </span>
          <FiChevronDown
            aria-hidden="true"
            className={`shrink-0 text-lg text-accent transition-transform duration-300 motion-reduce:transition-none ${open ? "rotate-180" : ""}`}
          />
        </button>
      </Heading>
      <div
        id={answerId}
        aria-hidden={!open}
        className={`grid transition-[grid-template-rows,opacity] duration-300 ease-out motion-reduce:transition-none ${open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"}`}
      >
        <div className="min-h-0 overflow-hidden">
          <p className="type-card-copy mx-5 border-t border-foreground/10 py-5 sm:mx-6">
            {faq.answer}
          </p>
        </div>
      </div>
    </article>
  );
}

// Renders searchable FAQs and links to contact information in context.
export function FaqsContent({ embedded = false }) {
  const [search, setSearch] = useState("");
  const [openId, setOpenId] = useState(null);
  const PageHeading = embedded ? "h2" : "h1";
  const QuestionHeading = embedded ? "h3" : "h2";
  const CalloutHeading = embedded ? "h3" : "h2";
  const query = search.trim().toLowerCase();
  const visibleFaqs = siteContent.faqs.entries.filter(
    ({ question, answer, topic }) =>
      `${question} ${answer} ${topic}`.toLowerCase().includes(query),
  );

  return (
    <section
      id="faqs"
      aria-labelledby="faq-heading"
      className="public-section mx-auto max-w-4xl"
    >
      <header className="mb-8 text-center sm:mb-10">
        <PageHeading id="faq-heading" className="type-page-title">
          {siteContent.faqs.heading}
        </PageHeading>
        <p className="mx-auto mt-4 max-w-xl type-section-copy">
          {siteContent.faqs.description}
        </p>
      </header>

      <label
        className={`mb-7 flex items-center gap-3 px-5 focus-within:border-accent ${panel}`}
      >
        <FiSearch aria-hidden="true" className="shrink-0 text-accent" />
        <span className="sr-only">{siteContent.faqs.searchLabel}</span>
        <input
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder={siteContent.faqs.searchLabel}
          className="w-full bg-transparent py-4 text-base text-foreground outline-none placeholder:text-placeholder"
        />
      </label>

      <div className="space-y-4">
        {visibleFaqs.map((faq) => (
          <FaqItem
            key={faq.id}
            faq={faq}
            Heading={QuestionHeading}
            open={openId === faq.id}
            onToggle={() =>
              setOpenId((current) => (current === faq.id ? null : faq.id))
            }
          />
        ))}
        {visibleFaqs.length === 0 && (
          <p role="status" className="type-card-copy py-6 text-center">
            {siteContent.faqs.empty}
          </p>
        )}
      </div>

      <div
        className={`mt-12 flex flex-col gap-5 p-6 sm:flex-row sm:items-center sm:justify-between sm:p-8 ${panel}`}
      >
        <div>
          <CalloutHeading className="text-xl font-semibold">
            {siteContent.faqs.support.heading}
          </CalloutHeading>
          <p className="mt-2 type-card-copy">
            {siteContent.faqs.support.description}
          </p>
        </div>
        <a
          href={embedded ? "#contact" : "/contact"}
          className={`type-button inline-flex w-fit shrink-0 items-center gap-2 rounded-lg bg-accent px-5 py-3 text-on-accent transition-colors hover:bg-accent-hover ${focus}`}
        >
          {siteContent.faqs.support.label}
          <FiArrowRight aria-hidden="true" />
        </a>
      </div>
    </section>
  );
}

// Displays the FAQ section on its standalone route.
export default function Faqs() {
  return (
    <div className="relative isolate flex-1 text-foreground">
      <BinaryBackground spacing={20} radius={200} />
      <div className="relative z-10">
        <FaqsContent />
      </div>
    </div>
  );
}
