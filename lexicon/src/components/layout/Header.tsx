"use client";

import { useState, useRef } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { Dropdown, DropdownItem, DropdownSeparator } from "@/components/ui/Dropdown";
import { useVocabulary } from "@/hooks/useVocabulary";

export function Header({ onMenuClick }: { onMenuClick: () => void }) {
  const router = useRouter();
  const { words, getDueWords } = useVocabulary();
  const [searchQuery, setSearchQuery] = useState("");
  const [showResults, setShowResults] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const dueCount = getDueWords().length;

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = searchQuery.trim();
    if (trimmed) {
      setShowResults(false);
      router.push(`/dictionary?q=${encodeURIComponent(trimmed)}`);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      setShowResults(false);
      searchInputRef.current?.blur();
    }
  };

  return (
    <header className="sticky top-0 z-30 h-16 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="flex h-full items-center justify-between px-3 sm:px-4 gap-2 sm:gap-4">
        <div className="flex items-center gap-2 sm:gap-4 flex-1 max-w-[440px]">
          <Button
            variant="ghost"
            size="icon"
            onClick={onMenuClick}
            className="lg:hidden"
            aria-label="Open menu"
          >
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M3 12h18M3 6h18M3 18h18" />
            </svg>
          </Button>

          <form onSubmit={handleSearch} className="relative flex-1">
            <svg
              className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              aria-hidden="true"
            >
              <circle cx="11" cy="11" r="8" />
              <path d="M21 21l-4.35-4.35" />
            </svg>
            <input
              ref={searchInputRef}
              type="search"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setShowResults(e.target.value.trim().length > 0);
              }}
              onFocus={() => setShowResults(searchQuery.trim().length > 0)}
              onBlur={() => setTimeout(() => setShowResults(false), 180)}
              onKeyDown={handleKeyDown}
              placeholder="Look up any English word..."
              className="h-10 w-full pl-10 pr-10 py-2 bg-muted border-0 rounded-lg text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary focus:bg-background transition-smooth"
              aria-label="Search dictionary"
              autoComplete="off"
            />
            {searchQuery && (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="absolute right-1 top-1/2 -translate-y-1/2 h-8 w-8 text-muted-foreground hover:text-foreground"
                onClick={() => {
                  setSearchQuery("");
                  setShowResults(false);
                }}
                aria-label="Clear search"
              >
                <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M18 6L6 18M6 6l12 12" />
                </svg>
              </Button>
            )}

            {showResults && searchQuery.trim().length >= 1 && (
              <div className="absolute left-0 right-0 top-full mt-1 z-50 bg-popover border shadow-lg rounded-lg overflow-hidden animate-slide-down">
                <div className="p-2 space-y-1">
                  <button
                    type="submit"
                    className="w-full text-left px-3 py-2 text-sm rounded-md hover:bg-accent flex items-center justify-between"
                  >
                    <span>
                      Search dictionary for &ldquo;<span className="font-medium text-foreground">{searchQuery.trim()}</span>&rdquo;
                    </span>
                    <span className="text-xs text-muted-foreground">Enter</span>
                  </button>
                  <button
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      setShowResults(false);
                      router.push(`/word-explorer?word=${encodeURIComponent(searchQuery.trim())}`);
                    }}
                    className="w-full text-left px-3 py-2 text-sm rounded-md hover:bg-accent text-muted-foreground hover:text-foreground"
                  >
                    Open in Word Explorer
                  </button>
                </div>
              </div>
            )}
          </form>
        </div>

        <div className="flex items-center gap-2 ml-auto">
          {dueCount > 0 && (
            <Button variant="outline" size="sm" asChild>
              <Link href="/revision" className="gap-1.5">
                <span className="h-2 w-2 rounded-full bg-warning" />
                <span>{dueCount} due</span>
              </Link>
            </Button>
          )}

          <Dropdown
            trigger={
              <Button variant="ghost" size="icon" className="relative" aria-label="Workspace menu">
                <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
                  <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
                </svg>
              </Button>
            }
            align="end"
          >
            <div className="px-3 py-2 text-xs text-muted-foreground">
              {words.length} saved {words.length === 1 ? "word" : "words"} · Local IndexedDB
            </div>
            <DropdownSeparator />
            <DropdownItem onClick={() => router.push("/vocabulary")}>My Vocabulary</DropdownItem>
            <DropdownItem onClick={() => router.push("/revision")}>Revision ({dueCount} due)</DropdownItem>
            <DropdownItem onClick={() => router.push("/practice")}>Practice</DropdownItem>
            <DropdownSeparator />
            <DropdownItem onClick={() => router.push("/settings")}>Settings</DropdownItem>
          </Dropdown>
        </div>
      </div>
    </header>
  );
}
