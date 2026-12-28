import { createFileRoute } from "@tanstack/react-router";
import { Logo } from "@/components/app/Logo";
import { ShieldCheck } from "lucide-react";

export const Route = createFileRoute("/privacy")({
  head: () => ({
    meta: [
      { title: "Privacy Policy — StudyMap AI" },
      {
        name: "description",
        content:
          "How StudyMap AI collects, uses, and protects your data. Read our privacy commitments for accounts, roadmaps and Atlas chats.",
      },
      { property: "og:title", content: "Privacy Policy — StudyMap AI" },
      {
        property: "og:description",
        content: "How StudyMap AI collects, uses, and protects your data.",
      },
      { property: "og:url", content: (import.meta.env.VITE_SITE_URL || "http://localhost:5173") + "/privacy" },
    ],
    links: [{ rel: "canonical", href: (import.meta.env.VITE_SITE_URL || "http://localhost:5173") + "/privacy" }],
  }),
  component: PrivacyPolicy,
});

function PrivacyPolicy() {
  return (
    <div className="min-h-screen bg-[#080B12] text-muted-foreground">
      <header className="sticky top-0 z-30 backdrop-blur-md border-b border-[#1E2D45]" style={{ background: "rgba(8,11,18,0.7)" }}>
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
          <Logo />
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-6 py-16">
        <div className="flex items-center gap-3 mb-8">
          <ShieldCheck className="h-8 w-8 text-[#00C9A7]" />
          <h1 className="text-3xl font-bold text-foreground">Privacy Policy</h1>
        </div>
        
        <div className="space-y-8 text-sm leading-relaxed">
          <p>
            Last Updated: July 12, 2026
          </p>
          
          <p>
            At StudyMap AI ("we", "us", or "our"), we are committed to protecting your privacy. We built StudyMap AI to help students achieve their academic goals without compromising their personal data. This Privacy Policy explains how we collect, use, disclose, and safeguard your information when you use our website and services.
          </p>

          <section>
            <h2 className="text-xl font-semibold text-foreground mb-3">1. Information We Collect</h2>
            <p className="mb-3">
              We collect information you provide directly to us when you use our services:
            </p>
            <ul className="list-disc pl-5 space-y-2">
              <li><strong>Account Information:</strong> When you sign up or sign in using Google OAuth or email, we collect your email address and a hashed version of your password.</li>
              <li><strong>User-Generated Content:</strong> We store the study roadmaps you generate, the syllabus or skills you upload, your progress tracking data, and the chat history with our AI tutor, Atlas.</li>
              <li><strong>Automatically Collected Data:</strong> We may collect standard log information (such as IP address, browser type, and access times) to ensure the security and stability of our platform.</li>
            </ul>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-foreground mb-3">2. How We Use Your Information</h2>
            <p className="mb-3">
              We use the information we collect for the following purposes:
            </p>
            <ul className="list-disc pl-5 space-y-2">
              <li>To provide, maintain, and improve our services (e.g., generating personalized study plans).</li>
              <li>To communicate with you, including sending password reset emails and responding to your inquiries.</li>
              <li>To build study reports from your logged sessions and quiz reviews.</li>
              <li>To detect, prevent, and address technical issues or fraudulent activity.</li>
            </ul>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-foreground mb-3">3. Data Security and Storage</h2>
            <p className="mb-3">This browser stores reminder settings, resource ratings and replacements. Saved provider keys are encrypted for your account. Use Disconnect or Remove in the connection settings to clear them. Signing out keeps saved settings on this device.</p>
            <p className="mb-3">When you connect a provider, relevant study content and credentials pass through our server to that provider. Resource lookups may share course and topic names with search providers or Wikipedia. Calendar files are imported separately and can be removed in your calendar.</p>
            <p>
              We utilize industry-standard security measures to protect your data. Your account information and generated roadmaps are stored in our secure database using Supabase, which enforces Row-Level Security (RLS) to ensure that you are the only person who can access your private data. We never share your roadmaps, chats, or progress with third parties for marketing purposes. You retain full ownership of the content you generate on StudyMap AI.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-foreground mb-3">4. Resource Fetching and External Links</h2>
            <p>
              StudyMap looks up educational videos and articles and caches selected public resources. Availability and pricing can change. External websites apply their own privacy practices.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-foreground mb-3">5. Your Rights and Choices</h2>
            <ul className="list-disc pl-5 space-y-2">
              <li><strong>Access and Update:</strong> You can view and update your account information at any time through your profile settings.</li>
              <li><strong>Delete Data:</strong> You can delete your generated roadmaps directly from your dashboard. If you wish to permanently delete your account and all associated data, please contact us.</li>
            </ul>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-foreground mb-3">6. Children's Privacy</h2>
            <p>
              StudyMap AI is designed for students of all ages, including minors preparing for competitive exams. We do not knowingly collect personal information from children under the age of 13 without parental consent. If you believe we have collected such information, please contact us immediately so we can remove it.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-foreground mb-3">7. Changes to This Policy</h2>
            <p>
              We may update this Privacy Policy from time to time. We will notify you of any changes by posting the new Privacy Policy on this page and updating the "Last Updated" date.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-foreground mb-3">8. Contact Us</h2>
            <p>
              If you have any questions or concerns about this Privacy Policy, please contact us at:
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
