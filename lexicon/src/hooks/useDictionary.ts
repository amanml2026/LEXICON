"use client";

import { useState, useCallback, useEffect } from "react";
import { DictionaryEntry } from "@/types";
import { searchDictionary, getSpellingSuggestions } from "@/features/dictionary/api";
import { getCachedWord as getCachedWordDB, cacheWord as cacheWordDB } from "@/lib/indexeddb";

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
    setRecentSearches(prev => {
      const filtered = prev.filter(w => w !== word);
      const updated = [word, ...filtered].slice(0, 10);
      localStorage.setItem("lexicon-recent-searches", JSON.stringify(updated));
      return updated;
    });
  }, []);

  const search = useCallback(async (word: string) => {
    const normalized = word.toLowerCase().trim();
    if (!normalized) return;
    
    setLoading(true);
    setError(null);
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
      
      const apiResult = await searchDictionary(normalized);
      
      if (apiResult) {
        await cacheWordDB({
          word: normalized,
          data: apiResult,
          timestamp: Date.now(),
          source: "freedictionary",
        });
        setResult(apiResult);
        setCached(false);
      } else {
        setResult(null);
        setError(`No definition found for "${normalized}"`);
        
        const suggestions = await getSpellingSuggestions(normalized);
        if (suggestions.length > 0) {
          setSuggestions(suggestions);
        }
      }
    } catch (err) {
      console.error(err);
      setError("Search failed. Please try again.");
      setResult(null);
    } finally {
      setLoading(false);
    }
    
    addToRecent(normalized);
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

  useEffect(() => {
    if (!word) {
      setEntry(null);
      return;
    }

    const loadWord = async () => {
      setLoading(true);
      setError(null);
      
      try {
        const cachedEntry = await getCachedWordDB(word.toLowerCase());
        if (cachedEntry) {
          setEntry(cachedEntry.data);
          setLoading(false);
          return;
        }

        const apiResult = await searchDictionary(word);
        if (apiResult) {
          await cacheWordDB({
            word: word.toLowerCase(),
            data: apiResult,
            timestamp: Date.now(),
            source: "freedictionary",
          });
          setEntry(apiResult);
        } else {
          setError(`No definition found for "${word}"`);
        }
      } catch (err) {
        console.error(err);
        setError("Failed to load word details");
      } finally {
        setLoading(false);
      }
    };

    loadWord();
  }, [word]);

  return { entry, loading, error };
}