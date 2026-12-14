import { DictionaryEntry, Phonetic, Meaning, License } from "@/types";

const FREE_DICTIONARY_API = "https://api.dictionaryapi.dev/api/v2/entries/en/";
const WIKTIONARY_API = "https://en.wiktionary.org/api/rest_v1/page/definition/";

interface DictionarySource {
  name: string;
  fetch: (word: string) => Promise<{ entry: DictionaryEntry | null; networkError: boolean }>;
}

function stripHtml(input?: string): string | undefined {
  if (!input) return undefined;
  return input
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

async function fetchWithTimeout(url: string, timeout = 8000): Promise<Response> {
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), timeout);
  try {
    return await fetch(url, { signal: controller.signal });
  } finally {
    clearTimeout(id);
  }
}

interface RawPhonetic {
  text?: string;
  phonetic?: string;
  audio?: string;
  sourceUrl?: string;
  license?: { name?: string; url?: string };
}

interface RawDefinition {
  definition?: string;
  synonyms?: string[];
  antonyms?: string[];
  example?: string;
}

interface RawMeaning {
  partOfSpeech?: string;
  definitions?: RawDefinition[];
  synonyms?: string[];
  antonyms?: string[];
}

function normalizePhonetic(phonetic: RawPhonetic): Phonetic {
  const rawAudio = phonetic.audio?.trim();
  const normalizedAudio = rawAudio
    ? rawAudio.startsWith("//")
      ? `https:${rawAudio}`
      : rawAudio
    : undefined;
  return {
    text: phonetic.text || phonetic.phonetic,
    audio: normalizedAudio,
    sourceUrl: phonetic.sourceUrl,
    license: phonetic.license?.name && phonetic.license?.url
      ? { name: phonetic.license.name, url: phonetic.license.url }
      : undefined,
  };
}

function normalizeMeaning(meaning: RawMeaning): Meaning {
  return {
    partOfSpeech: meaning.partOfSpeech || "noun",
    definitions: (meaning.definitions || [])
      .filter((def) => Boolean(def.definition))
      .map((def) => {
        const example = stripHtml(def.example);
        return {
          definition: stripHtml(def.definition) || "",
          synonyms: def.synonyms || [],
          antonyms: def.antonyms || [],
          example,
          examples: example ? [example] : [],
        };
      }),
    synonyms: meaning.synonyms || [],
    antonyms: meaning.antonyms || [],
  };
}

function normalizeLicense(license: { name?: string; url?: string }): License {
  return {
    name: license.name || "Free Dictionary API",
    url: license.url || "https://dictionaryapi.dev/",
  };
}

export const freeDictionarySource: DictionarySource = {
  name: "Free Dictionary API",
  async fetch(word: string) {
    try {
      const response = await fetchWithTimeout(`${FREE_DICTIONARY_API}${encodeURIComponent(word.toLowerCase())}`);
      if (response.status === 404) return { entry: null, networkError: false };
      if (!response.ok) return { entry: null, networkError: true };

      const data = await response.json();
      if (!Array.isArray(data) || data.length === 0) return { entry: null, networkError: false };

      const normalizedEntries: DictionaryEntry[] = data.map((entry) => ({
        word: entry.word || word,
        phonetics: (entry.phonetics || []).map(normalizePhonetic).filter((p: Phonetic) => p.text || p.audio),
        meanings: (entry.meanings || []).map(normalizeMeaning),
        license: entry.license ? normalizeLicense(entry.license) : { name: "Free Dictionary API", url: "https://dictionaryapi.dev/" },
        sourceUrls: entry.sourceUrls || [],
      }));

      return { entry: mergeDictionaryEntries(normalizedEntries), networkError: false };
    } catch (error) {
      console.warn(`Free Dictionary API error for "${word}":`, error);
      return { entry: null, networkError: true };
    }
  },
};

export const wiktionarySource: DictionarySource = {
  name: "Wiktionary",
  async fetch(word: string) {
    try {
      const response = await fetchWithTimeout(`${WIKTIONARY_API}${encodeURIComponent(word.toLowerCase())}`);
      if (response.status === 404) return { entry: null, networkError: false };
      if (!response.ok) return { entry: null, networkError: true };

      const data = await response.json();
      if (!data || !data.en || !Array.isArray(data.en) || data.en.length === 0) {
        return { entry: null, networkError: false };
      }

      const meanings: Meaning[] = [];
      const phonetics: Phonetic[] = [];

      for (const entry of data.en) {
        if (entry.partOfSpeech && Array.isArray(entry.definitions)) {
          const defs = entry.definitions
            .map((def: { definition?: string; examples?: string[]; parsedExamples?: Array<{ example?: string }>; example?: string }) => {
              const collected = new Set<string>();
              const single = stripHtml(def.example);
              if (single) collected.add(single);
              if (Array.isArray(def.examples)) {
                for (const ex of def.examples) {
                  const cleaned = stripHtml(ex);
                  if (cleaned) collected.add(cleaned);
                }
              }
              if (Array.isArray(def.parsedExamples)) {
                for (const pex of def.parsedExamples) {
                  const cleaned = stripHtml(pex?.example);
                  if (cleaned) collected.add(cleaned);
                }
              }
              const examples = Array.from(collected);
              return {
                definition: stripHtml(def.definition) || "",
                synonyms: [],
                antonyms: [],
                example: examples[0],
                examples,
              };
            })
            .filter((d: { definition: string }) => Boolean(d.definition));

          if (defs.length > 0) {
            meanings.push({
              partOfSpeech: entry.partOfSpeech.toLowerCase(),
              definitions: defs,
              synonyms: [],
              antonyms: [],
            });
          }
        }

        if (Array.isArray(entry.pronunciation)) {
          for (const pron of entry.pronunciation) {
            if (pron.ipa || pron.audio) {
              const rawAudio = typeof pron.audio === "string" ? pron.audio.trim() : undefined;
              phonetics.push({
                text: pron.ipa,
                audio: rawAudio ? (rawAudio.startsWith("//") ? `https:${rawAudio}` : rawAudio) : undefined,
              });
            }
          }
        }
      }

      if (meanings.length === 0) return { entry: null, networkError: false };

      return {
        entry: {
          word,
          phonetics,
          meanings,
          license: { name: "CC BY-SA 3.0", url: "https://creativecommons.org/licenses/by-sa/3.0/" },
          sourceUrls: [`https://en.wiktionary.org/wiki/${encodeURIComponent(word)}`],
        },
        networkError: false,
      };
    } catch (error) {
      console.warn(`Wiktionary API error for "${word}":`, error);
      return { entry: null, networkError: true };
    }
  },
};

export interface DictionarySearchOutcome {
  entry: DictionaryEntry | null;
  source?: "freedictionary" | "wiktionary";
  networkError: boolean;
}

function entryHasExamples(entry: DictionaryEntry): boolean {
  return entry.meanings.some((m) =>
    m.definitions.some((d) => Boolean(d.example) || (d.examples && d.examples.length > 0))
  );
}

function entryHasAudio(entry: DictionaryEntry): boolean {
  return entry.phonetics.some((p) => Boolean(p.audio));
}

export async function searchDictionaryWithStatus(word: string): Promise<DictionarySearchOutcome> {
  const normalizedWord = word.toLowerCase().trim();
  if (!normalizedWord) return { entry: null, networkError: false };

  const primary = await freeDictionarySource.fetch(normalizedWord);
  if (primary.entry) {
    // Enrich with Wiktionary when Free Dictionary lacks examples or audio
    if (!entryHasExamples(primary.entry) || !entryHasAudio(primary.entry)) {
      const secondary = await wiktionarySource.fetch(normalizedWord);
      if (secondary.entry) {
        return {
          entry: {
            ...mergeDictionaryEntries([primary.entry, secondary.entry]),
            word: normalizedWord,
          },
          source: "freedictionary",
          networkError: false,
        };
      }
    }
    return {
      entry: { ...primary.entry, word: normalizedWord },
      source: "freedictionary",
      networkError: false,
    };
  }

  const fallback = await wiktionarySource.fetch(normalizedWord);
  if (fallback.entry) {
    return {
      entry: { ...fallback.entry, word: normalizedWord },
      source: "wiktionary",
      networkError: false,
    };
  }

  return { entry: null, networkError: primary.networkError && fallback.networkError };
}

export async function searchDictionary(word: string): Promise<DictionaryEntry | null> {
  const outcome = await searchDictionaryWithStatus(word);
  return outcome.entry;
}

export async function getSpellingSuggestions(word: string): Promise<string[]> {
  try {
    const response = await fetchWithTimeout(
      `https://api.datamuse.com/sug?s=${encodeURIComponent(word.trim())}&max=6`,
      4000
    );
    if (response.ok) {
      const data: Array<{ word: string }> = await response.json();
      return data
        .map((item) => item.word)
        .filter((w) => w.toLowerCase() !== word.toLowerCase())
        .slice(0, 5);
    }
  } catch {
    // Ignore suggestion lookup errors when offline
  }
  return [];
}

function matchesAccent(value: string, accent: "american" | "british"): boolean {
  const lower = value.toLowerCase();
  if (accent === "american") {
    return (
      lower.includes("-us.") ||
      lower.includes("-us-") ||
      lower.includes("_us") ||
      lower.includes("/us/") ||
      lower.includes("us:") ||
      lower.includes("american") ||
      lower.includes("en-us")
    );
  }
  return (
    lower.includes("-uk.") ||
    lower.includes("-uk-") ||
    lower.includes("_uk") ||
    lower.includes("/uk/") ||
    lower.includes("uk:") ||
    lower.includes("british") ||
    lower.includes("en-gb")
  );
}

export function getAudioUrl(entry: DictionaryEntry, preferredAccent: "american" | "british" = "american"): string | null {
  for (const phonetic of entry.phonetics) {
    if (phonetic.audio && matchesAccent(phonetic.audio, preferredAccent)) {
      return phonetic.audio;
    }
  }

  // Only fall back to unmarked audio if no accent tag conflicts
  const otherAccent = preferredAccent === "american" ? "british" : "american";
  for (const phonetic of entry.phonetics) {
    if (phonetic.audio && !matchesAccent(phonetic.audio, otherAccent)) {
      return phonetic.audio;
    }
  }

  return null;
}

export function getIPA(entry: DictionaryEntry, preferredAccent: "american" | "british" = "american"): string | null {
  for (const phonetic of entry.phonetics) {
    if (phonetic.text && (matchesAccent(phonetic.text, preferredAccent) || (phonetic.audio && matchesAccent(phonetic.audio, preferredAccent)))) {
      return phonetic.text;
    }
  }

  for (const phonetic of entry.phonetics) {
    if (phonetic.text) return phonetic.text;
  }

  return null;
}

export function mergeDictionaryEntries(entries: DictionaryEntry[]): DictionaryEntry {
  if (entries.length === 1) return entries[0];

  const merged: DictionaryEntry = {
    word: entries[0].word,
    phonetics: [],
    meanings: [],
    license: entries[0].license,
    sourceUrls: [],
  };

  const seenPhonetics = new Set<string>();
  const seenMeanings = new Set<string>();

  for (const entry of entries) {
    for (const phonetic of entry.phonetics) {
      const key = `${phonetic.text || ""}|${phonetic.audio || ""}`;
      if (!seenPhonetics.has(key)) {
        seenPhonetics.add(key);
        merged.phonetics.push(phonetic);
      }
    }

    for (const meaning of entry.meanings) {
      for (const def of meaning.definitions) {
        const key = `${meaning.partOfSpeech}|${def.definition}`;
        let existingMeaning = merged.meanings.find((m) => m.partOfSpeech === meaning.partOfSpeech);
        if (!existingMeaning) {
          existingMeaning = { partOfSpeech: meaning.partOfSpeech, definitions: [], synonyms: [], antonyms: [] };
          merged.meanings.push(existingMeaning);
        }

        if (!seenMeanings.has(key)) {
          seenMeanings.add(key);
          existingMeaning.definitions.push({
            ...def,
            examples: def.examples ? [...def.examples] : def.example ? [def.example] : [],
          });
        } else {
          const targetDef = existingMeaning.definitions.find((d) => d.definition === def.definition);
          if (targetDef) {
            const mergedEx = new Set<string>([
              ...(targetDef.examples || []),
              ...(targetDef.example ? [targetDef.example] : []),
              ...(def.examples || []),
              ...(def.example ? [def.example] : []),
            ]);
            const list = Array.from(mergedEx);
            targetDef.examples = list;
            if (!targetDef.example && list[0]) targetDef.example = list[0];
          }
        }

        for (const s of meaning.synonyms) {
          if (!existingMeaning.synonyms.includes(s)) existingMeaning.synonyms.push(s);
        }
        for (const a of meaning.antonyms) {
          if (!existingMeaning.antonyms.includes(a)) existingMeaning.antonyms.push(a);
        }
      }
    }

    for (const url of entry.sourceUrls) {
      if (!merged.sourceUrls.includes(url)) merged.sourceUrls.push(url);
    }
  }

  return merged;
}
