// Question upload parser (same format as the Zenith mock manager)
export const NAMES = { "ENGLISH LANGUAGE": "English Language", ENGLISH: "English Language", MATHEMATICS: "Mathematics",
  "CHRISTIAN RELIGIOUS STUDIES (CRS)": "CRS", "CHRISTIAN RELIGIOUS STUDIES": "CRS" };
const titleCase = (s) => s.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());

export function parseText(raw) {
  const text = raw.trim();
  if (text.startsWith("[")) {
    return JSON.parse(text).map((q) => ({
      subject: q.subject, question: q.question, a: q.a ?? q.options?.A, b: q.b ?? q.options?.B,
      c: q.c ?? q.options?.C, d: q.d ?? q.options?.D, correct: q.correct ?? q.answer, explanation: q.explanation || "",
    }));
  }
  const out = []; let subject = null; let cur = null;
  const flush = () => { if (cur) out.push(cur); cur = null; };
  const splitOpts = (line) => {
    const idx = ["A", "B", "C", "D"].map((k, i) => (i === 0 ? 0 : line.indexOf(` ${k}. `)));
    if (idx.some((x, i) => x < 0 || (i && x <= idx[i - 1]))) return null;
    return idx.map((s, i) => line.slice(s, i < 3 ? idx[i + 1] : undefined).trim().replace(/^[A-D]\.\s*/, ""));
  };
  for (let line of text.split(/\r?\n/)) {
    line = line.replace(/\\([_'.#\-])/g, "$1").trim();
    if (!line) continue;
    const head = line.replace(/^#+\s*/, "").replace(/^\d+\.\s*/, "").trim();
    if (/^#+\s/.test(line) || (/^[A-Z][A-Z ()&]+$/.test(line) && !cur?.d)) {
      flush(); subject = NAMES[head.toUpperCase()] || titleCase(head); continue;
    }
    let m;
    if ((m = line.match(/^(\d+)[.)]\s+(.*)$/)) && subject && (!cur || cur.d)) {
      flush(); cur = { subject, question: m[2], a: "", b: "", c: "", d: "", correct: "", explanation: "" }; continue;
    }
    if (!cur) continue;
    if (/^A[.)]\s/.test(line) && !cur.a) {
      const o = splitOpts(line);
      if (o) [cur.a, cur.b, cur.c, cur.d] = o; else cur.a = line.replace(/^A[.)]\s*/, "");
      continue;
    }
    if ((m = line.match(/^([B-D])[.)]\s+(.*)$/)) && cur.a && !cur[m[1].toLowerCase()]) { cur[m[1].toLowerCase()] = m[2]; continue; }
    if ((m = line.match(/^Answer:\s*([A-D])/i))) { cur.correct = m[1].toUpperCase(); continue; }
    if ((m = line.match(/^Explanation:\s*(.*)$/i))) { cur.explanation = m[1]; continue; }
    if (cur.explanation) cur.explanation += " " + line;
    else if (!cur.a) cur.question += "\n" + line;
  }
  flush();
  return out;
}


export const normSubject = (s) => NAMES[s.trim().toUpperCase()] || s.trim();
