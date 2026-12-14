"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import {
  AutocompleteSuggestion,
  fetchAutocompleteSuggestions,
} from "@/features/dictionary/autocomplete";
import { getCachedWords, getSettings } from "@/lib/indexeddb";

interface DictionarySearchInputProps {
  value: string;
  onChange: (value: string) => void;
  onSearch: (word: string) => void;
  onClear?: () => void;
  loading?: boolean;
  savedWords: string[];
  recentSearches: string[];
  placeholder?: string;
}

export function DictionarySearchInput({
  value,
  onChange,
  onSearch,
  onClear,
  loading = false,
  savedWords,
  recentSearches,
  placeholder = "Search any English word (e.g., eloquent, pragmatic, ubiquitous)...",
}: DictionarySearchInputProps) {
  const [open, setOpen] = useState(false);
  const [suggestions, setSuggestions] = useState<AutocompleteSuggestion[]>([]);
  const [fetching, setFetching] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [cachedPool, setCachedPool] = useState<string[]>([]);
  const [offlineMode, setOfflineMode] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    Promise.all([getCachedWords(100), getSettings()])
      .then(([cached, settings]) => {
        setCachedPool(cached.map((c) => c.word));
        setOfflineMode(settings.offlineMode);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  useEffect(() => {
    const q = value.trim();
    if (!q) {
      setSuggestions([]);
      setFetching(false);
      setActiveIndex(-1);
      return;
    }

    const controller = new AbortController();
    setFetching(true);

    const timer = setTimeout(async () => {
      try {
        const result = await fetchAutocompleteSuggestions(
          q,
          { saved: savedWords, recent: recentSearches, cached: cachedPool },
          offlineMode,
          controller.signal
        );
        setSuggestions(result.suggestions);
        setActiveIndex(-1);
      } catch (err) {
        if ((err as { name?: string })?.name !== "AbortError") {
          setSuggestions([]);
        }
      } finally {
        setFetching(false);
      }
    }, 200);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [value, savedWords, recentSearches, cachedPool, offlineMode]);

  const handleSelect = (word: string) => {
    onChange(word);
    setOpen(false);
    setActiveIndex(-1);
    onSearch(word);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (open && activeIndex >= 0 && suggestions[activeIndex]) {
      handleSelect(suggestions[activeIndex].word);
      return;
    }
    setOpen(false);
    onSearch(value.trim());
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!open && (e.key === "ArrowDown" || e.key === "ArrowUp") && value.trim()) {
      setOpen(true);
      return;
    }
    if (!open) return;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((prev) => (suggestions.length === 0 ? -1 : (prev + 1) % suggestions.length));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((prev) =>
        suggestions.length === 0 ? -1 : prev <= 0 ? suggestions.length - 1 : prev - 1
      );
    } else if (e.key === "Escape") {
      setOpen(false);
      setActiveIndex(-1);
    }
  };

  const showDropdown = open && value.trim().length > 0;

  return (
    <div ref={containerRef} className="relative flex-1">
      <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <svg
            className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground pointer-events-none"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          >
            <circle cx="11" cy="11" r="8" />
            <path d="M21 21l-4.35-4.35" />
          </svg>
          <input
            ref={inputRef}
            type="search"
            value={value}
            onChange={(e) => {
              onChange(e.target.value);
              setOpen(true);
            }}
            onFocus={() => {
              if (value.trim()) setOpen(true);
            }}
            onKeyDown={handleKeyDown}
            placeholder={placeholder}
            className="h-12 w-full pl-12 pr-4 py-2 bg-muted border-0 rounded-lg text-base text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary focus:bg-background"
            autoComplete="off"
            aria-autocomplete="list"
            aria-expanded={showDropdown}
            disabled={loading}
          />
        </div>
        <div className="flex gap-2">
          <Button type="submit" size="lg" disabled={loading}>
            {loading ? "Searching..." : "Search"}
          </Button>
          {onClear && value && (
            <Button
              type="button"
              variant="ghost"
              size="lg"
              onClick={() => {
                setOpen(false);
                setSuggestions([]);
                onClear();
              }}
            >
              Clear
            </Button>
          )}
        </div>
      </form>

      {showDropdown && (
        <div
          role="listbox"
          className="absolute left-0 right-0 top-13 z-50 mt-1 rounded-lg border bg-popover text-popover-foreground shadow-lg overflow-hidden"
        >
          {fetching ? (
            <div className="px-4 py-3 text-sm text-muted-foreground">
              Finding suggestions...
            </div>
          ) : suggestions.length === 0 ? (
            <div className="px-4 py-3 text-sm text-muted-foreground">
              No matching suggestions for &ldquo;{value.trim()}&rdquo; — press Enter to search directly.
            </div>
          ) : (
            <ul className="py-1 max-h-72 overflow-auto">
              {suggestions.map((item, idx) => {
                const isActive = idx === activeIndex;
                return (
                  <li key={item.word}>
                    <button
                      type="button"
                      role="option"
                      aria-selected={isActive}
                      onMouseDown={(e) => {
                        e.preventDefault();
                        handleSelect(item.word);
                      }}
                      onMouseEnter={() => setActiveIndex(idx)}
                      className={`w-full px-4 py-2.5 text-left text-sm flex items-center justify-between gap-2 transition-colors ${
                        isActive ? "bg-accent text-accent-foreground" : "hover:bg-accent/60"
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <svg
                          className="h-4 w-4 text-muted-foreground flex-shrink-0"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                        >
                          <circle cx="11" cy="11" r="8" />
                          <path d="M21 21l-4.35-4.35" />
                        </svg>
                        <span className="truncate font-medium">{item.word}</span>
                      </div>
                      {item.source === "saved" && (
                        <Badge variant="success" size="sm">
                          Saved
                        </Badge>
                      )}
                      {item.source === "recent" && (
                        <span className="text-xs text-muted-foreground">Recent</span>
                      )}
                      {item.source === "cached" && (
                        <span className="text-xs text-muted-foreground">Cached</span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
