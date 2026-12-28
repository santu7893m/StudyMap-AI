import { jsPDF } from "jspdf";
import { blocks, clean } from "./paper-blocks";
type Paper = {
  title: string;
  course: string;
  body: string;
  ai: boolean;
  reference?: { url: string; title: string };
};
type Formula = {
  image: HTMLCanvasElement;
  width: number;
  height: number;
  baseline: number;
};

async function typeset(tex: string, displayMode: boolean): Promise<Formula> {
  const [{ default: katex }, { default: css }] = await Promise.all([
    import("katex"),
    import("katex/dist/katex.min.css?inline"),
  ]);
  const frame = document.createElement("iframe");
  frame.style.cssText =
    "position:fixed;top:0;left:-12000px;width:3200px;height:1000px;border:0";
  frame.setAttribute("aria-hidden", "true");
  document.body.append(frame);
  try {
    const doc = frame.contentDocument!;
    const style = doc.createElement("style");
    style.textContent =
      css +
      " body{margin:0;background:white} .katex-display{margin:0} .katex,.katex *{color:black!important;background-color:transparent!important;border-color:black!important} .katex{font-size:1em}";
    doc.head.append(style);
    const box = doc.createElement("div");
    box.style.cssText =
      "display:inline-block;padding:6px;font-size:28px;white-space:nowrap;background:white;color:black";
    doc.body.append(box);
    if (
      /\\(?:color|textcolor|colorbox|fcolorbox|html\w+|href|includegraphics|rule)\b/.test(
        tex,
      )
    )
      throw Error("Unsupported equation");
    katex.render(tex, box, {
      displayMode,
      output: "html",
      trust: false,
      throwOnError: true,
      maxExpand: 300,
      maxSize: 10,
    });
    const marker = doc.createElement("span");
    marker.style.cssText =
      "display:inline-block;width:0;height:0;vertical-align:baseline";
    if (!displayMode) box.append(marker);
    box.getBoundingClientRect();
    await doc.fonts.ready;
    const bounds = box.getBoundingClientRect();
    const factor = Math.min(
      (displayMode ? 14 : 12) / 28,
      443 / bounds.width,
      460 / bounds.height,
    );

    // Let the browser lay out the original KaTeX glyphs and rules together.
    const width = Math.ceil(bounds.width),
      height = Math.ceil(bounds.height);
    if (width > 5000 || height > 1200) throw Error("Oversized formula");
    const clone = box.cloneNode(true) as HTMLElement;
    const sheet = doc.createElement("style");
    sheet.textContent = await embeddedStyle(style.textContent!);
    clone.prepend(sheet);
    const svg =
      '<svg xmlns="http://www.w3.org/2000/svg" width="' +
      width * 3 +
      '" height="' +
      height * 3 +
      '" viewBox="0 0 ' +
      width +
      " " +
      height +
      '"><foreignObject width="100%" height="100%">' +
      new XMLSerializer().serializeToString(clone) +
      "</foreignObject></svg>";
    const source = new Image();
    source.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
    await source.decode();
    const image = document.createElement("canvas");
    image.width = width * 3;
    image.height = height * 3;
    const context = image.getContext("2d")!;
    context.fillStyle = "#fff";
    context.fillRect(0, 0, image.width, image.height);
    context.drawImage(source, 0, 0);
    return {
      image,
      width: bounds.width * factor,
      height: bounds.height * factor,
      baseline: (marker.getBoundingClientRect().top - bounds.top) * factor,
    };
  } finally {
    frame.remove();
  }
}

export async function topicPaper(p: Paper) {
  const doc = new jsPDF({ unit: "pt", format: "a4", compress: true });
  const left = 76,
    width = 443,
    bottom = 766;
  const title = clean(p.title);
  doc.setProperties({ title, subject: p.course, author: "StudyMap AI" });
  let y = 0;
  function page() {
    if (y) doc.addPage();
    doc
      .setTextColor(0)
      .setDrawColor(0)
      .setLineWidth(0.45)
      .setFont("times", "normal")
      .setFontSize(9);
    doc.text("STUDYMAP     /     STUDY NOTES", left, 45);
    doc.text(p.ai ? "AI-generated document" : "Study guide", 519, 45, {
      align: "right",
    });
    doc.line(left, 53, 519, 53).line(left, 788, 519, 788);
    doc.text("Page " + doc.getNumberOfPages(), 519, 805, { align: "right" });
    doc.text(
      p.ai
        ? "Check key claims against your course materials."
        : "AI unavailable. Based on existing study materials.",
      left,
      805,
    );
    y = 78;
  }
  function room(h: number) {
    if (y + h > bottom) page();
  }

  // Core PDF fonts cannot shape complex scripts. Measure and draw those lines
  // with the same browser font stack so combining marks stay on their base.
  const ctx = document.createElement("canvas").getContext("2d")!;
  const scale = 4;
  const unicode = (text: string) => /[^\x20-\x7e]/.test(text);
  const font = (size: number, style: string) =>
    style + " " + size * scale + 'px "Times New Roman",serif';
  function measure(text: string, size = 12, style = "normal") {
    if (!unicode(text))
      return doc.setFont("times", style).setFontSize(size).getTextWidth(text);
    ctx.font = font(size, style);
    return ctx.measureText(text).width / scale;
  }
  function draw(
    text: string,
    x: number,
    baseline: number,
    size = 12,
    style = "normal",
  ) {
    if (!unicode(text)) {
      doc.setFont("times", style).setFontSize(size).text(text, x, baseline);
      return;
    }
    const canvas = document.createElement("canvas");
    canvas.width = Math.ceil((measure(text, size, style) + 6) * scale);
    canvas.height = Math.ceil(size * 2 * scale);
    const brush = canvas.getContext("2d")!;
    brush.font = font(size, style);
    brush.fillStyle = "#000";
    brush.fillText(text, 3 * scale, 1.35 * size * scale);
    doc.addImage(
      canvas,
      "PNG",
      x - 3,
      baseline - 1.35 * size,
      canvas.width / scale,
      canvas.height / scale,
    );
  }
  function words(text: string, size = 12, style = "normal") {
    const parts: string[] = [];
    for (const word of text.normalize("NFC").trim().split(/\s+/)) {
      if (measure(word, size, style) <= width - 4) {
        parts.push(word);
        continue;
      }
      let part = "";
      const segments =
        typeof Intl.Segmenter === "function"
          ? new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(
              word,
            )
          : Array.from(word, (segment) => ({ segment }));
      for (const { segment } of segments) {
        if (part && measure(part + segment, size, style) > width - 4) {
          parts.push(part);
          part = "";
        }
        part += segment;
      }
      if (part) parts.push(part);
    }
    return parts;
  }
  function label(text: string, size: number, style: string, center = false) {
    let row = "";
    function write() {
      if (!row) return;
      const height = size * 1.65;
      room(height);
      draw(
        row,
        center ? 297.5 - measure(row, size, style) / 2 : left,
        y + size * 1.18,
        size,
        style,
      );
      y += height;
      row = "";
    }
    for (const word of words(text, size, style)) {
      if (row && measure(row + " " + word, size, style) > width) write();
      row = row ? row + " " + word : word;
    }
    write();
  }
  page();
  label(title, 22, "bold", true);
  y += 5;
  label(clean(p.course), 12, "italic", true);
  y += 16;
  type Run = { value: string | Formula; x: number };
  let runs: Run[] = [],
    x = 0,
    above = 15,
    below = 7;
  function flush() {
    if (!runs.length) return;
    room(above + below);
    for (const run of runs) {
      const value = run.value;
      if (typeof value === "string") draw(value, left + run.x, y + above);
      else
        doc.addImage(
          value.image,
          "PNG",
          left + run.x,
          y + above - value.baseline,
          value.width,
          value.height,
        );
    }
    y += above + below;
    runs = [];
    x = 0;
    above = 15;
    below = 7;
  }
  function push(value: string | Formula) {
    const prev = runs.at(-1);
    if (typeof value === "string" && prev && typeof prev.value === "string") {
      const line = prev.value + " " + value;
      const end = prev.x + measure(line);
      if (end <= width) {
        prev.value = line;
        x = end;
        return;
      }
      flush();
    }
    const size = typeof value === "string" ? measure(value) : value.width;
    const gap = typeof value === "string" && /^[.,;:!?)]/.test(value) ? 0 : 3;
    if (x + gap + size > width) flush();
    if (x) x += gap;
    if (typeof value !== "string") {
      above = Math.max(above, value.baseline + 2);
      below = Math.max(below, value.height - value.baseline + 4);
    }
    runs.push({ value, x });
    x += size;
  }
  const equations = new Map<string,Formula>();
  for (const block of blocks(p.body)) {
    if (block.kind === "heading") {
      flush();
      if (block.text.toLowerCase() === title.toLowerCase()) continue;
      y += 6;
      room(67);
      label(block.text, 14, "bold");
      y += 6;
    } else if (block.kind === "inline" || block.kind === "display") {

      const display = block.kind === "display";
      const key=block.kind+":"+block.text;
      let eq=equations.get(key);
      if(!eq){
        try{
          eq=await typeset(block.text,display)
          if(equations.size<48)equations.set(key,eq)
        }catch{
          // Keep the rest of the lesson readable if one expression is unsupported.
          for(const word of words(block.text))push(word)
          continue
        }
      }
      if (display) {
        flush();
        room(eq.height + 15);
        doc.addImage(
          eq.image,
          "PNG",
          297.5 - eq.width / 2,
          y + 3,
          eq.width,
          eq.height,
        );
        y += eq.height + 13;
      } else push(eq);
    } else if (!block.text) {
      flush();
      y += 7;
    } else {
      doc.setFont("times", "normal").setFontSize(12);
      for (const word of words(block.text)) push(word);
    }
  }
  flush();
  if (p.reference && /^https:\/\//.test(p.reference.url)) {
    room(75);
    y += 10;
    label("Further reading", 13, "bold");
    const start = y;
    label(
      clean(p.reference.title) + " (" + new URL(p.reference.url).hostname + ")",
      11,
      "italic",
    );
    doc.link(left, start, width, y - start, { url: p.reference.url });
  }
  return doc.output("blob");
}

let embedded: Promise<string> | undefined;
function embeddedStyle(css: string) {
  return (embedded ??= inlineFonts(css).catch((e) => {
    embedded = undefined;
    throw e;
  }));
}
async function inlineFonts(css: string) {
  const faces = css.match(/@font-face\s*\{[^}]+\}/g) ?? [];
  const fonts = await Promise.all(
    faces.map(async (face) => {
      const path = face.match(/url\(\s*["']?([^"')]+)["']?\s*\)/)?.[1];
      if (!path || path.startsWith("data:")) return face;
      const res = await fetch(path);
      if (!res.ok) throw Error("Math font unavailable");
      const blob = await res.blob();
      const url = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = reject;
        reader.readAsDataURL(blob);
      });
      return face.replace(path, url);
    }),
  );
  return fonts.join("") + css.replace(/@font-face\s*\{[^}]+\}/g, "");
}
