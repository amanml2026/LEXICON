import {
  DictionaryEntry,
  ExampleSentence,
  SentenceContext,
  VocabularyDefinition,
  VocabularyWord,
} from "@/types";
import { generateId } from "@/lib/utils";

export type PriorityContextCategory =
  | "everyday"
  | "professional"
  | "academic"
  | "research"
  | "technical";

export const CONTEXT_CATEGORY_LABELS: Record<
  PriorityContextCategory,
  { title: string; description: string }
> = {
  everyday: {
    title: "Everyday conversations",
    description: "Natural phrasing in daily speech and casual interactions.",
  },
  professional: {
    title: "Professional communication",
    description: "Workplace emails, meetings, reports, and presentations.",
  },
  academic: {
    title: "Academic writing",
    description: "Essays, coursework, lectures, and formal argumentation.",
  },
  research: {
    title: "Research papers",
    description: "Empirical studies, hypotheses, findings, and scholarly analysis.",
  },
  technical: {
    title: "Technical blogs",
    description: "Engineering explanations, architecture notes, and documentation.",
  },
};

export function classifySentenceContext(sentence: string): SentenceContext {
  const lower = sentence.toLowerCase();

  if (
    /\b(study|hypothesis|methodology|empirical|participants|findings|data|journal|experiment|statistically|correlation|cohort)\b/.test(
      lower
    )
  ) {
    return { type: "research", confidence: 0.78 };
  }
  if (
    /\b(api|algorithm|server|latency|database|deploy|code|software|system|architecture|framework|bug|compiler|interface|module)\b/.test(
      lower
    )
  ) {
    return { type: "technical", confidence: 0.78 };
  }
  if (
    /\b(thesis|argument|literature|theoretical|discourse|critique|scholarly|essay|discipline|perspective|phenomenon)\b/.test(
      lower
    )
  ) {
    return { type: "academic", confidence: 0.75 };
  }
  if (
    /\b(client|meeting|deadline|project|team|stakeholder|strategy|quarter|proposal|colleague|manager|budget|report)\b/.test(
      lower
    )
  ) {
    return { type: "professional", confidence: 0.75 };
  }
  return { type: "everyday", confidence: 0.65 };
}

export function getDefinitionExamples(def: { example?: string; examples?: string[] }): string[] {
  const seen = new Set<string>();
  if (def.example) seen.add(def.example);
  if (Array.isArray(def.examples)) {
    for (const ex of def.examples) {
      if (ex) seen.add(ex);
    }
  }
  return Array.from(seen);
}

export function buildIllustrativePatterns(
  word: string,
  partOfSpeech: string
): Array<{ context: PriorityContextCategory; sentence: string }> {
  const pos = partOfSpeech.toLowerCase();
  if (pos === "adjective") {
    return [
      { context: "everyday", sentence: `That explanation was surprisingly ${word}.` },
      { context: "academic", sentence: `The authors adopt a ${word} approach in their analysis.` },
    ];
  }
  if (pos === "verb") {
    return [
      { context: "everyday", sentence: `We should ${word} before making a final decision.` },
      { context: "professional", sentence: `The team agreed to ${word} on the project deliverables.` },
    ];
  }
  if (pos === "adverb") {
    return [
      { context: "everyday", sentence: `She spoke ${word} during the discussion.` },
      { context: "professional", sentence: `The report addressed the issue ${word}.` },
    ];
  }
  return [
    { context: "everyday", sentence: `The concept of ${word} came up in our conversation.` },
    { context: "professional", sentence: `Clear ${word} is essential in workplace communication.` },
  ];
}

export function extractCollocationsFromEntry(entry: DictionaryEntry): string[] {
  const word = entry.word.toLowerCase();
  const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const collocations = new Set<string>();

  const prevWordRegex = new RegExp(`\\b([a-z]{3,})\\s+${escaped}\\b`, "gi");
  const nextWordRegex = new RegExp(`\\b${escaped}\\s+([a-z]{2,})\\b`, "gi");
  const stopWords = new Set(["the", "and", "that", "this", "with", "from", "for", "was", "are", "were", "have", "has", "had", "very", "but", "not"]);

  for (const meaning of entry.meanings) {
    for (const def of meaning.definitions) {
      for (const ex of getDefinitionExamples(def)) {
        let match: RegExpExecArray | null;
        while ((match = prevWordRegex.exec(ex)) !== null) {
          const prefix = match[1].toLowerCase();
          if (!stopWords.has(prefix)) {
            collocations.add(`${prefix} ${word}`);
          }
        }
        while ((match = nextWordRegex.exec(ex)) !== null) {
          const suffix = match[1].toLowerCase();
          if (!stopWords.has(suffix)) {
            collocations.add(`${word} ${suffix}`);
          }
        }
      }
    }
  }

  return Array.from(collocations).slice(0, 8);
}

export function buildSimpleExplanation(entry: DictionaryEntry): string {
  const firstMeaning = entry.meanings[0];
  const firstDef = firstMeaning?.definitions[0]?.definition;
  if (!firstDef) {
    return `"${entry.word}" is an English word; review its definitions and examples below to see how it is used.`;
  }

  const pos = firstMeaning.partOfSpeech;
  const cleaned = firstDef.replace(/\.$/, "");
  const lowerFirst = cleaned.charAt(0).toLowerCase() + cleaned.slice(1);
  return `Used as a ${pos}, "${entry.word}" essentially means ${lowerFirst}.`;
}

export function dictionaryEntryToVocabularyDraft(
  entry: DictionaryEntry,
  category?: string
): Omit<VocabularyWord, "id" | "dateAdded" | "lastReviewed" | "reviewHistory"> {
  const definitions: VocabularyDefinition[] = [];
  const synonymsSet = new Set<string>();
  const antonymsSet = new Set<string>();
  const exampleSentences: ExampleSentence[] = [];
  const seenExamples = new Set<string>();

  for (const meaning of entry.meanings) {
    for (const syn of meaning.synonyms) synonymsSet.add(syn);
    for (const ant of meaning.antonyms) antonymsSet.add(ant);

    for (const def of meaning.definitions) {
      definitions.push({
        partOfSpeech: meaning.partOfSpeech,
        definition: def.definition,
        example: def.example,
      });

      for (const syn of def.synonyms) synonymsSet.add(syn);
      for (const ant of def.antonyms) antonymsSet.add(ant);

      for (const ex of getDefinitionExamples(def)) {
        if (!seenExamples.has(ex)) {
          seenExamples.add(ex);
          exampleSentences.push({
            id: generateId(),
            sentence: ex,
            source: entry.license?.name || "Dictionary",
            context: classifySentenceContext(ex),
            highlightedWord: entry.word,
          });
        }
      }
    }
  }

  return {
    word: entry.word.toLowerCase().trim(),
    definitions: definitions.slice(0, 12),
    phonetics: entry.phonetics,
    synonyms: Array.from(synonymsSet).slice(0, 15),
    antonyms: Array.from(antonymsSet).slice(0, 15),
    collocations: extractCollocationsFromEntry(entry),
    exampleSentences: exampleSentences.slice(0, 10),
    personalSentences: [],
    masteryStatus: "discovered",
    category,
    isFavorite: false,
  };
}
