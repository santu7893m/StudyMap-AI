import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import {
  ArrowRight,
  Menu,
  X,
  CalendarDays,
  BookOpen,
  Brain,
} from "lucide-react";
import { Logo } from "@/components/app/Logo";
import { SamplePlan } from "@/components/landing/LandingSections";
import { supabase } from "@/integrations/supabase/client";
const HOME_URL = (import.meta.env.VITE_SITE_URL || "http://localhost:5173") + "/";
const HOME_TITLE = "StudyMap AI — Daily Study Plans for Exams and Skills";
const HOME_DESCRIPTION =
  "Build a daily study roadmap for any skill or exam. Schedule revision, practice weak topics, track progress and set study reminders.";
const HOME_OG_TITLE = "StudyMap AI — Personalized AI Study Plans";

const FAQS = [
  {
    q: "Can I try StudyMap AI for free?",
    a: "Yes. Try the sample above without an account. Preview a personalised schedule before signing up to generate your full plan.",
  },
  {
    q: "What can I study?",
    a: "Prepare for JEE, NEET or a college exam with your syllabus, or set a skill goal like learning Python.",
  },
  {
    q: "What if my exam is in a few days?",
    a: "Use Survival Mode to focus on key concepts, common mistakes and quick revision questions.",
  },
  {
    q: "How can Atlas help me?",
    a: "A personal AI key is required to generate a roadmap. Connect your provider for Atlas explanations and quizzes. Provider limits and charges may apply. Self-checks are available without a key.",
  },
];

const FAQ_JSONLD = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: FAQS.map((f) => ({
    "@type": "Question",
    name: f.q,
    acceptedAnswer: { "@type": "Answer", text: f.a },
  })),
};

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: HOME_TITLE },
      { name: "description", content: HOME_DESCRIPTION },
      { property: "og:title", content: HOME_OG_TITLE },
      { property: "og:description", content: HOME_DESCRIPTION },
      { property: "og:url", content: HOME_URL },
      { name: "twitter:title", content: HOME_OG_TITLE },
      { name: "twitter:description", content: HOME_DESCRIPTION },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: HOME_URL }],
    scripts: [
      {type:"application/ld+json",children:JSON.stringify({"@context":"https://schema.org","@type":"WebApplication",name:"StudyMap AI",url:HOME_URL,description:HOME_DESCRIPTION,applicationCategory:"EducationalApplication",operatingSystem:"Web"})},
      {
        type: "application/ld+json",
        children: JSON.stringify(FAQ_JSONLD),
      },
    ],
  }),
  component: Landing,
});

const CONTACT_EMAIL = "contact@studymapai.com";
const CONTACT_MAILTO = `mailto:${CONTACT_EMAIL}?subject=Inquiry%20%2F%20Feedback%20for%20StudyMap%20AI&body=Hi%2C%0A%0AI%20would%20like%20to%20share%20my%20feedback%20%2F%20report%20an%20issue%20%2F%20suggest%20a%20feature%20for%20StudyMap%20AI.%0A%0AMy%20message%3A%0A%0A`;

function Landing() {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      if (data.user) navigate({ to: "/dashboard", replace: true });
    });
  }, [navigate]);

  const links = [
    ["#sample", "Sample plan"],
    ["#how", "How it works"],
    ["#faq", "FAQ"],
    [CONTACT_MAILTO, "Contact"],
  ];
  const signup = (
    <Link
      to="/plan"
      className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-teal-300 px-5 font-semibold text-slate-950 hover:bg-teal-200"
    >
      Create my free plan <ArrowRight size={18} />
    </Link>
  );
  return (
    <div className="min-h-screen bg-[#080f1b] text-slate-50">
      <header className="sticky top-0 z-30 border-b border-slate-800 bg-[#080f1b]">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-4 py-3 sm:px-8">
          <Logo size="sm" />
          <nav className="hidden gap-7 text-sm text-slate-300 lg:flex">
            {links.map(([href, name]) => (
              <a key={name} href={href} className="hover:text-teal-300">
                {name}
              </a>
            ))}
          </nav>
          <div className="flex items-center gap-2 sm:gap-5">
            <a href="/demo.html" className="text-sm font-semibold text-teal-300">Try demo</a>
            <Link
              to="/auth"
              className="py-3 text-sm font-semibold hover:text-teal-300"
            >
              Sign in
            </Link>
            <Link
              to="/plan"
              className="hidden rounded-lg bg-teal-300 px-4 py-3 text-sm font-bold text-slate-950 sm:block"
            >
              Get started
            </Link>
            <button
              aria-label={open ? "Close menu" : "Open menu"}
              aria-controls="mobile"
              aria-expanded={open}
              className="grid size-11 place-items-center lg:hidden"
              onClick={() => setOpen(!open)}
            >
              {open ? <X /> : <Menu />}
            </button>
          </div>
        </div>
        <nav
          id="mobile"
          hidden={!open}
          className="absolute w-full border-b border-slate-700 bg-[#080f1b] px-5 pb-5 shadow-xl lg:hidden"
          onKeyDown={(e) => {
            if (e.key === "Escape") setOpen(false);
          }}
        >
          {links.map(([href, name]) => (
            <a
              className="block py-3"
              key={name}
              href={href}
              onClick={() => setOpen(false)}
            >
              {name}
            </a>
          ))}
          {signup}
        </nav>
      </header>
      <main className="mx-auto max-w-6xl px-4 sm:px-8">
        <div
          className="grid items-center gap-10 py-12 lg:grid-cols-[1.12fr_1fr] lg:gap-16 lg:py-20"
          style={{
            background:
              "radial-gradient(ellipse at 85% 50%, #0d343d 0%, transparent 57%)",
          }}
        >
          <div>
            <p className="mb-5 flex items-center gap-2 text-sm font-semibold text-teal-300">
              <CalendarDays size={18} /> Exam prep & skill building
            </p>
            <h1 className="font-display text-[clamp(2.4rem,5vw,4.3rem)] leading-[1.09] font-extrabold tracking-tight">
              Know what to study{" "}
              <span className="text-teal-300">every day.</span>
            </h1>
            <p className="mt-6 max-w-lg text-lg leading-relaxed text-slate-300">
              Turn your syllabus or learning goal into a daily plan. Study one
              topic at a time, revisit weak areas and get reminders that fit your schedule.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-4">
              {signup}
              <a
                href="#sample"
                className="inline-flex min-h-12 items-center rounded-xl border border-slate-600 px-5 font-semibold hover:border-teal-300"
                onClick={() =>
                  document
                    .querySelector<HTMLInputElement>("#sample input")
                    ?.focus({ preventScroll: true })
                }
              >
                Try a sample plan
              </a>
            </div>
            <p className="mt-4 text-sm text-slate-400">
              No account needed for the sample.
            </p>
          </div>
          <SamplePlan />
        </div>
        <section
          id="how"
          className="scroll-mt-20 border-y border-slate-800 py-14"
        >
          <h2 className="font-display text-3xl font-bold">How it works</h2>
          <div className="mt-8 grid gap-8 md:grid-cols-3">
            {[
              {
                Icon: CalendarDays,
                title: "1. Set your goal",
                body: "Upload your syllabus and choose an exam date, or pick a skill you want to learn.",
              },
              {
                Icon: BookOpen,
                title: "2. Follow your plan",
                body: "Open today’s topic and work through the suggested videos and reading.",
              },
              {
                Icon: Brain,
                title: "3. Review and adapt",
                body: "Carry missed lessons forward and use optional AI quizzes to focus your next review.",
              },
            ].map(({ Icon, title, body }) => (
              <div key={title}>
                <Icon className="mb-4 text-teal-300" />
                <h3 className="text-lg font-bold">{title}</h3>
                <p className="mt-2 leading-relaxed text-slate-300">{body}</p>
              </div>
            ))}
          </div>
        </section>
        <section id="faq" className="mx-auto max-w-3xl scroll-mt-20 py-16">
          <h2 className="mb-6 font-display text-3xl font-bold">
            Frequently asked questions
          </h2>
          {FAQS.map(({ q, a }) => (
            <details key={q} className="border-b border-slate-700">
              <summary className="cursor-pointer py-5 font-semibold marker:text-teal-300">
                {q}
              </summary>
              <p className="pb-5 leading-relaxed text-slate-300">{a}</p>
            </details>
          ))}
          <div className="mt-10 text-center">{signup}</div>
        </section>
      </main>
      <footer className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-5 border-t border-slate-800 px-5 py-8 text-sm text-slate-300">
        <Logo size="sm" />
        <div className="flex flex-wrap gap-6">
          <a href={CONTACT_MAILTO}>Contact</a>
          <Link to="/privacy">Privacy</Link>
          <Link to="/terms">Terms</Link>
        </div>
      </footer>
    </div>
  );
}
