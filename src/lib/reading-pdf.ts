import { jsPDF } from "jspdf";
import type { Reading } from "./readings";

function plainText(value: unknown): string {
  return typeof value === "string"
    ? value
        .replace(/```[\w-]*\n?/g, "")
        .replace(/`([^`]+)`/g, "$1")
        .replace(/[*_>#]/g, "")
        .replace(/\r/g, "")
        .trim()
    : "";
}

export function makePdf(name: string, items: Reading[]) {
  const doc = new jsPDF({ unit: "pt", format: "a4", compress: true });
  const pageWidth = 595.28;
  const pageHeight = 841.89;
  const left = 72;
  const right = 72;
  const usableWidth = pageWidth - left - right;
  let y = 72;
  let page = 1;

  function footer() {
    doc.setFont("times", "normal");
    doc.setFontSize(9);
    doc.setTextColor(0, 0, 0);
    doc.text(String(page), pageWidth - right, pageHeight - 36, { align: "right" });
  }

  function ensureSpace(lines: number, fontSize: number) {
    const required = lines * fontSize * 1.25;
    if (y + required > pageHeight - 54) {
      footer();
      doc.addPage();
      page++;
      y = 72;
    }
  }

  function line(text: string, size = 12, bold = false, after = 8) {
    const clean = plainText(text);
    if (!clean) return;
    doc.setFont("times", bold ? "bold" : "normal");
    doc.setFontSize(size);
    doc.setTextColor(0, 0, 0);
    const rows = doc.splitTextToSize(clean, usableWidth) as string[];
    ensureSpace(rows.length, size);
    doc.text(rows, left, y);
    y += rows.length * size * 1.35 + after;
  }

  function heading(text: string, level = 1) {
    line(text, level === 1 ? 16 : 13, true, level === 1 ? 12 : 7);
  }

  doc.setProperties({
    title: name,
    subject: "AI-generated study guide",
    author: "StudyMap AI",
  });
  heading(name, 1);
  line("AI-generated academic study guide", 10, false, 18);
  heading("Abstract", 1);
  line(
    `This guide presents a structured introduction to ${plainText(name)}, with learning objectives, worked study material, practice activities, and review prompts. It is an AI-generated learning aid and is not a published textbook or peer-reviewed publication.`,
    12,
  );

  heading("Learning objectives", 1);
  items.slice(0, 20).forEach((item, index) => {
    line(`${index + 1}. Explain and apply ${plainText(item.title)}.`, 12);
  });

  items.forEach((item, index) => {
    heading(`${index + 1}. ${plainText(item.title)}`, 1);
    line("Definitions and theory", 13, true);
    line(item.body);
    line("Practical application", 13, true);
    line(item.exercise);
    if (item.site) {
      line("Verified further reading", 13, true);
      try {
        const url = new URL(item.site);
        line(`${plainText(url.hostname)} — ${plainText(item.site)}`, 10);
      } catch {
        line("Further reading unavailable.", 10);
      }
    }
  });

  heading("Summary", 1);
  line(
    "Review the definitions, complete the exercises from memory, and return to weak topics after a short interval. Use the linked sources to verify details and expand on areas that require deeper study.",
    12,
  );
  footer();
  return doc;
}
