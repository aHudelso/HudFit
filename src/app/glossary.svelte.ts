import helpText from '../../docs/help.md?raw';
import { readGlossary, type Meaning } from '../core/glossary.ts';

const meanings = readGlossary(helpText);
export const meaningOf = (term: string): Meaning | undefined => meanings.get(term.toLowerCase());

/** The term being explained right now, if any. */
export const glossary = $state<{ open: Meaning | null }>({ open: null });
