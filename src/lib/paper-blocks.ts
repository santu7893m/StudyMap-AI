export type Block = {
  kind: "heading" | "paragraph" | "list" | "display" | "inline";
  text: string;
};
export function clean(text: string) {
  return text
    .replace(/!?\[([^\]]*)\]\([^)]+\)/g, "$1")
    .replace(/\*\*|__|`/g, "")
    .replace(/\*([^*\n]+)\*/g, "$1")
    .replace(/^[#\s]+|#+$/g, "")
    .trim();
}
export function blocks(raw: string): Block[] {
  const out: Block[] = [];
  const text = raw
    .replace(/\r/g, "")
    .replace(/\\\[([\s\S]+?)\\\]/g, (_, m) => "$$" + m + "$$")
    .replace(/\\\((.+?)\\\)/g, (_, m) => "$" + m + "$")
    .replace(
      /^\s*```(?:latex|math|tex)\s*\n([\s\S]*?)```/gim,
      (_, m) => "$$" + m + "$$",
    );
  for (const part of text.split(/(\$\$[\s\S]+?\$\$)/)) {
    if (part.startsWith("$$")) {
      out.push({ kind: "display", text: part.slice(2, -2).trim() });
      continue;
    }
    for (const line of part.split("\n")) {
      const s = line.trim();
      if (!s || /^([-_*])\1{2,}$|^```/.test(s)) continue;
      if (/^#{1,6}\s|^\*\*[^*]+\*\*:?$/.test(s)) {
        out.push({ kind: "heading", text: clean(s) });
        continue;
      }
      const list = /^([-+*]|\d+[.)])\s/.test(s);
      const tokens = s.replace(/^[-+*]\s/, "- ").split(/(\$[^$\n]+\$)/);
      for (const t of tokens) {
        if (t.startsWith("$") && t.endsWith("$") && t.length > 2)
          out.push({ kind: "inline", text: t.slice(1, -1) });
        else if (clean(t))
          out.push({ kind: list ? "list" : "paragraph", text: clean(t) });
      }
      out.push({ kind: "paragraph", text: "" });
    }
  }
  return out;
}
