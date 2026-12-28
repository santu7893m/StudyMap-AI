import { createFileRoute } from "@tanstack/react-router";
import { Logo } from "@/components/app/Logo";
import { BookOpen } from "lucide-react";

export const Route = createFileRoute("/terms")({
  head: () => ({
    meta: [
      { title: "Terms of Service — StudyMap AI" },
      {
        name: "description",
        content:
          "The terms that govern your use of StudyMap AI — accounts, acceptable use, content ownership and limitations of liability.",
      },
      { property: "og:title", content: "Terms of Service — StudyMap AI" },
      {
        property: "og:description",
        content: "Terms that govern your use of StudyMap AI.",
      },
      { property: "og:url", content: (import.meta.env.VITE_SITE_URL || "http://localhost:5173") + "/terms" },
    ],
    links: [{ rel: "canonical", href: (import.meta.env.VITE_SITE_URL || "http://localhost:5173") + "/terms" }],
  }),
  component: TermsOfService,
});

function TermsOfService() {
  return (
    <div className="min-h-screen bg-[#080B12] text-muted-foreground">
      <header className="sticky top-0 z-30 backdrop-blur-md border-b border-[#1E2D45]" style={{ background: "rgba(8,11,18,0.7)" }}>
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
          <Logo />
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-6 py-16">
        <div className="flex items-center gap-3 mb-8">
          <BookOpen className="h-8 w-8 text-[#00C9A7]" />
          <h1 className="text-3xl font-bold text-foreground">Terms of Service</h1>
        </div>
        
        <div className="space-y-8 text-sm leading-relaxed">
          <p>
            Last Updated: July 12, 2026
          </p>
          
          <p>
            Welcome to StudyMap AI. By accessing or using our website and services, you agree to be bound by these Terms of Service ("Terms"). If you do not agree to these Terms, you may not access or use our services.
          </p>

          <section>
            <h2 className="text-xl font-semibold text-foreground mb-3">1. Description of Service</h2>
            <p>
              StudyMap AI provides a platform for students to generate personalized study roadmaps, access an AI tutor named Atlas for doubt-solving, and track academic progress. Our platform is designed to assist students preparing for competitive exams (such as JEE, NEET, UPSC), college exams, and skill-based learning (such as programming and engineering).
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-foreground mb-3">2. User Accounts and Eligibility</h2>
            <p className="mb-3">
              To use certain features of StudyMap AI, you must create an account. You agree to provide accurate, current, and complete information during the registration process.
            </p>
            <p>
              You are responsible for safeguarding your password and for all activities that occur under your account. You must notify us immediately of any unauthorized use of your account or any other breach of security. StudyMap AI is intended for students of all ages; however, if you are under 13 years of age, you must obtain parental consent before using the service.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-foreground mb-3">3. Acceptable Use</h2>
            <p className="mb-3">
              You agree not to use StudyMap AI for any unlawful purpose or in any way that interferes with or disrupts the integrity and performance of the service. Specifically, you agree not to:
            </p>
            <ul className="list-disc pl-5 space-y-2">
              <li>Use automated systems (bots, scripts) to access the platform.</li>
              <li>Attempt to reverse-engineer, decompile, or extract the source code of our AI models or platform.</li>
              <li>Generate spam, malware, or content that promotes illegal activities.</li>
              <li>Attempt to access data belonging to other users.</li>
            </ul>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-foreground mb-3">4. User-Generated Content and Intellectual Property</h2>
            <p className="mb-3">
              You retain ownership of the study plans, notes, and content you generate using StudyMap AI. However, you grant StudyMap AI a non-exclusive, worldwide, royalty-free license to use, reproduce, and display this content solely for the purpose of providing and improving our services.
            </p>
            <p>
              The StudyMap AI platform, including its AI models, branding, and underlying technology, is the exclusive property of StudyMap AI and its licensors.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-foreground mb-3">5. AI-Generated Content Disclaimer</h2>
            <p>
              The study roadmaps, resource recommendations, and explanations provided by our AI tutor, Atlas, are generated by artificial intelligence. While we strive for accuracy and verify resource links, AI can sometimes generate incomplete or incorrect information. StudyMap AI is a supplementary study tool and should not replace official textbooks, classroom instruction, or professional academic advice. You should always verify critical information with your official course materials.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-foreground mb-3">6. Limitation of Liability</h2>
            <p>
              StudyMap AI is provided on an "as is" and "as available" basis, without any warranties of any kind, either express or implied. To the maximum extent permitted by law, StudyMap AI shall not be liable for any indirect, incidental, special, consequential, or punitive damages, including without limitation, loss of profits, data, use, goodwill, or other intangible losses, resulting from your access to or use of or inability to access or use the services.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-foreground mb-3">7. Modifications to Terms</h2>
            <p>
              We reserve the right to modify these Terms at any time. If we make material changes, we will provide notice on our website or through the service. Your continued use of StudyMap AI following the posting of revised Terms means that you accept and agree to the changes.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-foreground mb-3">8. Contact Information</h2>
            <p>
              If you have any questions regarding these Terms, please contact us at:
            </p>
            <p className="mt-2 text-[#00C9A7]">
              <a href="mailto:contact@studymapai.com">contact@studymapai.com</a>
            </p>
          </section>
        </div>
      </main>

      <footer className="border-t border-[#1E2D45] bg-[#080B12] py-8 mt-12">
        <div className="mx-auto max-w-7xl px-6 text-center text-xs text-muted-foreground">
          <p>&copy; {new Date().getFullYear()} StudyMap AI. All rights reserved. Made for Indian students.</p>
        </div>
      </footer>
    </div>
  );
}
