// Meanings of terms, read from the tables in docs/help.md so there's only one place to edit them.

export interface Meaning { term: string; text: string }

const plain = (md: string) => md.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[*`]/g, '').trim();

/** Every term in the "Acronyms and terms" section, by its name in lowercase. */
export function readGlossary(help: string): Map<string, Meaning> {
  const section = help.split(/^## /m).find((s) => s.startsWith('Acronyms and terms')) ?? '';
  const found = new Map<string, Meaning>();
  for (const [, name, text] of section.matchAll(/^\| \*\*(.+?)\*\* \| (.+?) \|\s*$/gm)) {
    const meaning = { term: plain(name), text: plain(text) };
    for (const key of [meaning.term, ...meaning.term.split(' / ')]) if (!found.has(key.toLowerCase())) found.set(key.toLowerCase(), meaning);
  }
  return found;
}

/** Jargon worth linking wherever it turns up in Claude's messages, and the glossary entry for each. */
const JARGON: [RegExp, string][] = [
  [/\bRPE\b/, 'rpe'], [/\bRIR\b/, 'rir'], [/\bHRV\b/, 'hrv'], [/\bVO2 max\b/i, 'vo2 max'], [/\bBody Battery\b/i, 'body battery'], [/\b1RM\b/, '1rm'],
  [/\bdeload(?:s|ing)?\b/i, 'deload'], [/\bhypertrophy\b/i, 'hypertrophy'], [/\bdouble progression\b/i, 'double progression'], [/\bhard sets?\b/i, 'hard set'],
  [/\bmacros\b/i, 'macros'], [/\bkcal\b/, 'kcal'], [/\bcompound lifts?\b/i, 'compound lift'], [/\bisolation lifts?\b/i, 'isolation lift'],
  [/\bsleep score\b/i, 'sleep score'], [/\bintensity minutes\b/i, 'intensity minutes'], [/\btempo runs?\b/i, 'tempo run'],
];
export const jargonTerms = JARGON.map(([, key]) => key);

/** Splits text around the jargon in it. Only the first use of each term is linked. */
export function splitJargon(text: string): { text: string; term?: string }[] {
  const hits = JARGON.flatMap(([re, term]) => {
    const m = re.exec(text);
    return m ? [{ at: m.index, end: m.index + m[0].length, term }] : [];
  }).sort((a, b) => a.at - b.at);
  const out: { text: string; term?: string }[] = [];
  let at = 0;
  for (const h of hits) {
    if (h.at < at) continue; // inside another term
    if (h.at > at) out.push({ text: text.slice(at, h.at) });
    out.push({ text: text.slice(h.at, h.end), term: h.term });
    at = h.end;
  }
  if (at < text.length) out.push({ text: text.slice(at) });
  return out;
}
