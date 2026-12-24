import { jsPDF } from "jspdf";
import type { Reading } from "./readings";

function plainText(value: unknown): string {
  return typeof value === "string"
    ? value
        .replace(/```[\w-]*\n?/g, "")
        .replace(/`([^`]+)`/g, "$1")
        .replace(/\*\*|__|^#+\s+/gm, "")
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
    doc.text(String(page), pageWidth - right, pageHeight - 36, {
      align: "right",
    });
  }

  function ensureSpace(lines: number, fontSize: number) {
    const required = lines * fontSize * 1.65;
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
    for (const row of rows) {
      ensureSpace(1, size);
      doc.setFont("times", bold ? "bold" : "normal").setFontSize(size);
      if (typeof document !== "undefined" && /[^\x20-\x7e]/.test(row)) {
        const canvas = document.createElement("canvas");
        const ctx = canvas.getContext("2d")!;
        const font =
          (bold ? "bold " : "") + size * 4 + "px Times New Roman,serif";
        ctx.font = font;
        canvas.width = Math.ceil(ctx.measureText(row).width) + 16;
        canvas.height = size * 8;
        ctx.font = font;
        ctx.fillText(row, 8, size * 5);
        doc.addImage(
          canvas,
          "PNG",
          left - 2,
          y - size * 1.25,
          Math.min(canvas.width / 4, usableWidth),
          size * 2,
        );
      } else doc.text(row, left, y);
      y += size * 1.65;
    }
    y += after;
  }

  function heading(text: string, level = 1) {
    ensureSpace(3, 14);
    line(text, level === 1 ? 16 : 13, true, level === 1 ? 12 : 7);
  }

  doc.setProperties({
    title: name,
    subject: "Study guide",
    author: "StudyMap AI",
  });
  heading(name, 1);
  line("Academic study guide", 10, false, 18);
  heading("Abstract", 1);
  line(
    `This study guide covers ${plainText(name)}. Use the objectives to plan your study and the exercises to test your understanding.`,
    12,
  );

  heading("Learning objectives", 1);
  items.slice(0, 20).forEach((item, index) => {
    line(`${index + 1}. Explain and apply ${plainText(item.title)}.`, 12);
  });

  items.forEach((item, index) => {
    heading(`${index + 1}. ${plainText(item.title)}`, 1);
    if (item.body) line("Definitions and theory", 13, true);
    line(item.body);
    line("Practical application", 13, true);
    line(item.exercise);
    if (item.site) {
      line("Further reading", 13, true);
      try {
        const url = new URL(item.site);
        if (url.protocol === "https:") {
          ensureSpace(1, 11);
          doc
            .setFont("times", "italic")
            .setFontSize(11)
            .textWithLink("Read online at " + url.hostname, left, y, {
              url: url.href,
            });
          y += 24;
        }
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
