import { jsPDF } from "jspdf";
import type { Reading } from "./readings";
export function makePdf(name: string, items: Reading[]) {
  const doc = new jsPDF({ unit: "pt", format: "a4", compress: true });
  let y = 0,
    page = 0;
  function next() {
    if (page) doc.addPage();
    page++;
    doc.setFillColor(12, 30, 49).rect(0, 0, 596, 60, "F");
    doc
      .setTextColor(95, 235, 210)
      .setFont("helvetica", "bold")
      .setFontSize(13)
      .text("StudyMap AI   /   STUDY GUIDE", 44, 36);
    doc
      .setTextColor(80, 100, 115)
      .setFontSize(10)
      .text("StudyMap AI     /     " + page, 44, 810);
    y = 96;
  }
  function line(text: string, size = 12, bold = false) {
    doc
      .setFont("helvetica", bold ? "bold" : "normal")
      .setFontSize(size)
      .setTextColor(23, 46, 64);
    for (const row of doc.splitTextToSize(text, 498) as string[]) {
      if (y > 766) next();
      doc
        .setFont("helvetica", bold ? "bold" : "normal")
        .setFontSize(size)
        .setTextColor(23, 46, 64);
      if (
        /[^\u0000-\u00ff\u2010-\u2022]/.test(row) &&
        typeof document !== "undefined"
      ) {
        const canvas = document.createElement("canvas");
        canvas.width = 1500;
        canvas.height = size * 5;
        const ctx = canvas.getContext("2d")!;
        ctx.font = size * 3 + "px sans-serif";
        ctx.fillStyle = "#172e40";
        ctx.fillText(row, 0, size * 3, 1490);
        doc.addImage(
          canvas.toDataURL(),
          "PNG",
          44,
          y - size,
          500,
          (size * 5) / 3,
        );
      } else doc.text(row, 44, y);
      y += size * 1.5;
    }
    y += 8;
  }
  next();
  line(name, 20, true);
  items.forEach((item, i) => {
    if (y > 610) next();
    line(i + 1 + ". " + item.title, 15, true);
    if (item.body) line(item.body);
    line("Practice", 12, true);
    line(item.exercise);
    if (item.site) {
      if (y > 756) next();
      doc
        .setTextColor(0, 106, 103)
        .setFontSize(11)
        .textWithLink(
          item.site.includes("wikipedia.org")
            ? "Wikipedia contributors · CC BY-SA · Read source"
            : "Read online · " + new URL(item.site).hostname,
          44,
          y,
          { url: item.site },
        );
      y += 32;
    }
  });
  return doc;
}
