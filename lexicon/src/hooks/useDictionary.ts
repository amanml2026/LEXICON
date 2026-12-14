"use client";

import { useState, useCallback, useEffect } from "react";
import { DictionaryEntry, VocabularyWord } from "@/types";
import { searchDictionaryWithStatus, getSpellingSuggestions } from "@/features/dictionary/api";
import {
  getCachedWord as getCachedWordDB,
  cacheWord as cacheWordDB,
  getVocabularyWordByWord,
  getSettings,
} from "@/lib/indexeddb";

function vocabularyToDictionaryEntry(vocab: VocabularyWord): DictionaryEntry {
  const grouped = new Map<string, Array<{ definition: string; example?: string; synonyms: string[]; antonyms: string[] }>>();
  for (const d of vocab.definitions) {
    const pos = d.partOfSpeech || "noun";
    const list = grouped.get(pos) || [];
    list.push({
      definition: d.definition,
      example: d.example,
      synonyms: [],
      antonyms: [],
    });
    grouped.set(pos, list);
  }

  const meanings = Array.from(grouped.entries()).map(([partOfSpeech, definitions], idx) => ({
    partOfSpeech,
    definitions,
    synonyms: idx === 0 ? vocab.synonyms : [],
    antonyms: idx === 0 ? vocab.antonyms : [],
  }));

  return {
    word: vocab.word,
    phonetics: vocab.phonetics,
    meanings,
    license: { name: "Saved in Local Vocabulary", url: "" },
    sourceUrls: [],
  };
}

export function useDictionary() {
  const [query, setQuery] = useState("");
  const [result, setResult] = useState<DictionaryEntry | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [recentSearches, setRecentSearches] = useState<string[]>([]);
  const [cached, setCached] = useState(false);

  useEffect(() => {
    const stored = localStorage.getItem("lexicon-recent-searches");
    if (stored) {
      try {
        setRecentSearches(JSON.parse(stored));
      } catch {
        setRecentSearches([]);
      }
    }
  }, []);

  const addToRecent = useCallback((word: string) => {
    setRecentSearches((prev) => {
      const filtered = prev.filter((w) => w !== word);
      const updated = [word, ...filtered].slice(0, 10);
      localStorage.setItem("lexicon-recent-searches", JSON.stringify(updated));
      return updated;
    });
  }, []);

  const search = useCallback(async (word: string) => {
    const normalized = word.toLowerCase().trim();
    if (!normalized) {
      setError("Please enter a word to search.");
      setResult(null);
      setSuggestions([]);
      return null;
    }

    if (!/^[a-zA-Z\s'-]+$/.test(normalized)) {
      setError(`"${word.trim()}" doesn't look like a valid English word.`);
      setResult(null);
      setSuggestions([]);
      return null;
    }

    setQuery(normalized);
    setLoading(true);
    setError(null);
    setSuggestions([]);
    setCached(false);

    try {
      const cachedEntry = await getCachedWordDB(normalized);
      if (cachedEntry) {
        setResult(cachedEntry.data);
        setCached(true);
        setLoading(false);
        addToRecent(normalized);
        return cachedEntry.data;
      }

      const [savedVocab, settings] = await Promise.all([
        getVocabularyWordByWord(normalized),
        getSettings(),
      ]);
      const isOffline = settings.offlineMode || (typeof navigator !== "undefined" && !navigator.onLine);
      if (isOffline) {
        if (savedVocab) {
          const localEntry = vocabularyToDictionaryEntry(savedVocab);
          setResult(localEntry);
          setCached(true);
          setLoading(false);
          addToRecent(normalized);
          return localEntry;
        }
        setResult(null);
        setError(
          settings.offlineMode
            ? `Offline-First Mode is enabled and "${normalized}" is not in your local cache or saved vocabulary.`
            : `You appear to be offline and "${normalized}" is not in your local cache or saved vocabulary.`
        );
        setLoading(false);
        return null;
      }

      const outcome = await searchDictionaryWithStatus(normalized);

      if (outcome.entry) {
        await cacheWordDB({
          word: normalized,
          data: outcome.entry,
          timestamp: Date.now(),
          source: outcome.source || "freedictionary",
        });
        setResult(outcome.entry);
        setCached(false);
        addToRecent(normalized);
        return outcome.entry;
      }

      if (savedVocab) {
        const localEntry = vocabularyToDictionaryEntry(savedVocab);
        setResult(localEntry);
        setCached(true);
        addToRecent(normalized);
        return localEntry;
      }

      setResult(null);
      if (outcome.networkError) {
        setError("Could not reach the dictionary service. Check your connection or browse your saved vocabulary offline.");
      } else {
        setError(`No definition found for "${normalized}". Check the spelling or try another word.`);
        const foundSuggestions = await getSpellingSuggestions(normalized);
        if (foundSuggestions.length > 0) {
          setSuggestions(foundSuggestions);
        }
      }
      return null;
    } catch (err) {
      console.error(err);
      setError("Search failed due to an unexpected error. Please try again.");
      setResult(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, [addToRecent]);

  const clearSearch = useCallback(() => {
    setQuery("");
    setResult(null);
    setError(null);
    setSuggestions([]);
    setCached(false);
  }, []);

  const selectSuggestion = useCallback((suggestion: string) => {
    setQuery(suggestion);
    search(suggestion);
  }, [search]);

  return {
    query,
    setQuery,
    result,
    loading,
    error,
    suggestions,
    recentSearches,
    cached,
    search,
    clearSearch,
    selectSuggestion,
  };
}

export function useWordExplorer(word: string | null) {
  const [entry, setEntry] = useState<DictionaryEntry | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fromCache, setFromCache] = useState(false);

  useEffect(() => {
    if (!word || !word.trim()) {
      setEntry(null);
      setError(null);
      return;
    }

    const normalized = word.toLowerCase().trim();
    let cancelled = false;

    const loadWord = async () => {
      setLoading(true);
      setError(null);
      setFromCache(false);

      try {
        const cachedEntry = await getCachedWordDB(normalized);
        if (cachedEntry) {
          if (!cancelled) {
            setEntry(cachedEntry.data);
            setFromCache(true);
            setLoading(false);
          }
          return;
        }

        const [savedVocab, settings] = await Promise.all([
          getVocabularyWordByWord(normalized),
          getSettings(),
        ]);
        const isOffline = settings.offlineMode || (typeof navigator !== "undefined" && !navigator.onLine);
        if (isOffline) {
          if (!cancelled) {
            if (savedVocab) {
              setEntry(vocabularyToDictionaryEntry(savedVocab));
              setFromCache(true);
            } else {
              setError(
                settings.offlineMode
                  ? `Offline-First Mode is enabled and "${normalized}" is not cached locally.`
                  : `You appear to be offline and "${normalized}" is not cached locally.`
              );
              setEntry(null);
            }
            setLoading(false);
          }
          return;
        }

        const outcome = await searchDictionaryWithStatus(normalized);
        if (cancelled) return;

        if (outcome.entry) {
          await cacheWordDB({
            word: normalized,
            data: outcome.entry,
            timestamp: Date.now(),
            source: outcome.source || "freedictionary",
          });
          setEntry(outcome.entry);
          setFromCache(false);
        } else if (savedVocab) {
          setEntry(vocabularyToDictionaryEntry(savedVocab));
          setFromCache(true);
        } else if (outcome.networkError) {
          setError("Dictionary service unavailable right now. Saved words remain accessible offline.");
          setEntry(null);
        } else {
          setError(`No dictionary entry found for "${normalized}".`);
          setEntry(null);
        }
      } catch (err) {
        console.error(err);
        if (!cancelled) {
          setError("Failed to load word details.");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    loadWord();
    return () => {
      cancelled = true;
    };
  }, [word]);

  return { entry, loading, error, fromCache };
}
