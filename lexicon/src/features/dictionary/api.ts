import { DictionaryEntry, Phonetic, Meaning, Definition, License } from "@/types";

const FREE_DICTIONARY_API = "https://api.dictionaryapi.dev/api/v2/entries/en/";
const WIKTIONARY_API = "https://en.wiktionary.org/api/rest_v1/page/definition/";

interface DictionarySource {
  name: string;
  fetch: (word: string) => Promise<DictionaryEntry | null>;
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

function normalizePhonetic(phonetic: any): Phonetic {
  return {
    text: phonetic.text || phonetic.phonetic,
    audio: phonetic.audio,
    sourceUrl: phonetic.sourceUrl,
    license: phonetic.license ? {
      name: phonetic.license.name,
      url: phonetic.license.url,
    } : undefined,
  };
}

function normalizeMeaning(meaning: any): Meaning {
  return {
    partOfSpeech: meaning.partOfSpeech,
    definitions: (meaning.definitions || []).map((def: any) => ({
      definition: def.definition,
      synonyms: def.synonyms || [],
      antonyms: def.antonyms || [],
      example: def.example,
    })),
    synonyms: meaning.synonyms || [],
    antonyms: meaning.antonyms || [],
  };
}

function normalizeLicense(license: any): License {
  return {
    name: license.name,
    url: license.url,
  };
}

export const freeDictionarySource: DictionarySource = {
  name: "Free Dictionary API",
  async fetch(word: string) {
    try {
      const response = await fetchWithTimeout(`${FREE_DICTIONARY_API}${encodeURIComponent(word.toLowerCase())}`);
      if (!response.ok) return null;
      
      const data = await response.json();
      if (!Array.isArray(data) || data.length === 0) return null;
      
      const entry = data[0];
      return {
        word: entry.word,
        phonetics: (entry.phonetics || []).map(normalizePhonetic).filter((p: Phonetic) => p.text || p.audio),
        meanings: (entry.meanings || []).map(normalizeMeaning),
        license: entry.license ? normalizeLicense(entry.license) : { name: "Free Dictionary API", url: "https://dictionaryapi.dev/" },
        sourceUrls: entry.sourceUrls || [],
      };
    } catch (error) {
      console.warn(`Free Dictionary API error for "${word}":`, error);
      return null;
    }
  },
};

export const wiktionarySource: DictionarySource = {
  name: "Wiktionary",
  async fetch(word: string) {
    try {
      const response = await fetchWithTimeout(`${WIKTIONARY_API}${encodeURIComponent(word.toLowerCase())}`);
      if (!response.ok) return null;
      
      const data = await response.json();
      if (!data || !data.en || !Array.isArray(data.en) || data.en.length === 0) return null;
      
      const meanings: Meaning[] = [];
      const phonetics: Phonetic[] = [];
      
      for (const entry of data.en) {
        if (entry.partOfSpeech && entry.definitions) {
          meanings.push({
            partOfSpeech: entry.partOfSpeech,
            definitions: entry.definitions.map((def: any) => ({
              definition: def.definition,
              synonyms: [],
              antonyms: [],
              example: def.example,
            })),
            synonyms: [],
            antonyms: [],
          });
        }
        
        if (entry.pronunciation) {
          for (const pron of entry.pronunciation) {
            if (pron.ipa) {
              phonetics.push({
                text: pron.ipa,
                audio: pron.audio,
              });
            }
          }
        }
      }
      
      if (meanings.length === 0) return null;
      
      return {
        word,
        phonetics,
        meanings,
        license: { name: "CC BY-SA 3.0", url: "https://creativecommons.org/licenses/by-sa/3.0/" },
        sourceUrls: [`https://en.wiktionary.org/wiki/${encodeURIComponent(word)}`],
      };
    } catch (error) {
      console.warn(`Wiktionary API error for "${word}":`, error);
      return null;
    }
  },
};

const sources: DictionarySource[] = [freeDictionarySource, wiktionarySource];

export async function searchDictionary(word: string): Promise<DictionaryEntry | null> {
  const normalizedWord = word.toLowerCase().trim();
  
  for (const source of sources) {
    const result = await source.fetch(normalizedWord);
    if (result) {
      return {
        ...result,
        word: normalizedWord,
      };
    }
  }
  
  return null;
}

export async function getSpellingSuggestions(word: string): Promise<string[]> {
  try {
    const response = await fetchWithTimeout(`https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(word)}`);
    if (!response.ok) {
      const text = await response.text();
      const matches = text.match(/"([^"]+)"/g);
      if (matches) {
        return matches.slice(0, 5).map(m => m.replace(/"/g, ""));
      }
    }
  } catch (error) {
    console.warn("Spelling suggestions error:", error);
  }
  return [];
}

export function getAudioUrl(entry: DictionaryEntry, preferredAccent: "american" | "british" = "american"): string | null {
  for (const phonetic of entry.phonetics) {
    if (phonetic.audio) {
      const audio = phonetic.audio.toLowerCase();
      if (preferredAccent === "american" && (audio.includes("us") || audio.includes("american"))) {
        return phonetic.audio;
      }
      if (preferredAccent === "british" && (audio.includes("uk") || audio.includes("british"))) {
        return phonetic.audio;
      }
    }
  }
  
  for (const phonetic of entry.phonetics) {
    if (phonetic.audio) return phonetic.audio;
  }
  
  return null;
}

export function getIPA(entry: DictionaryEntry, preferredAccent: "american" | "british" = "american"): string | null {
  for (const phonetic of entry.phonetics) {
    if (phonetic.text) {
      const text = phonetic.text.toLowerCase();
      if (preferredAccent === "american" && (text.includes("/us/") || text.includes("us:"))) {
        return phonetic.text;
      }
      if (preferredAccent === "british" && (text.includes("/uk/") || text.includes("uk:"))) {
        return phonetic.text;
      }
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
        if (!seenMeanings.has(key)) {
          seenMeanings.add(key);
          
          let existingMeaning = merged.meanings.find(m => m.partOfSpeech === meaning.partOfSpeech);
          if (!existingMeaning) {
            existingMeaning = { partOfSpeech: meaning.partOfSpeech, definitions: [], synonyms: [], antonyms: [] };
            merged.meanings.push(existingMeaning);
          }
          
          existingMeaning.definitions.push(def);
          existingMeaning.synonyms.push(...meaning.synonyms);
          existingMeaning.antonyms.push(...meaning.antonyms);
        }
      }
    }
    
    merged.sourceUrls.push(...entry.sourceUrls);
  }
  
  return merged;
}