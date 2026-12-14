"use client";

import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Dropdown, DropdownItem, DropdownSeparator } from "@/components/ui/Dropdown";
import { Badge } from "@/components/ui/Badge";
import { Separator } from "@/components/ui/Separator";
import { Avatar } from "@/components/ui/Avatar";

export function Header({ onMenuClick }: { onMenuClick: () => void }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [searchQuery, setSearchQuery] = useState("");
  const [showResults, setShowResults] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      const params = new URLSearchParams(searchParams.toString());
      params.set("q", searchQuery.trim());
      window.location.href = `/dictionary?${params.toString()}`;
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
      <div className="flex h-full items-center justify-between px-4 gap-4">
        <div className="flex items-center gap-4 flex-1 max-w-[400px]">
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
                setShowResults(e.target.value.length > 0);
              }}
              onFocus={() => setShowResults(searchQuery.length > 0)}
              onBlur={() => setTimeout(() => setShowResults(false), 200)}
              onKeyDown={handleKeyDown}
              placeholder="Search words..."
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
                onClick={() => setSearchQuery("")}
                aria-label="Clear search"
              >
                <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M18 6L6 18M6 6l12 12" />
                </svg>
              </Button>
            )}
          </form>

          {showResults && searchQuery.length >= 2 && (
            <div className="absolute left-0 right-0 top-full mt-1 z-50 bg-popover border shadow-lg rounded-lg overflow-hidden animate-slide-down">
              <div className="p-2">
                <p className="px-3 py-2 text-sm text-muted-foreground">
                  Press Enter to search for "<span className="font-medium text-foreground">{searchQuery}</span>"
                </p>
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2 ml-auto">
          <Dropdown
            trigger={
              <Button variant="ghost" size="icon" className="relative" aria-label="Notifications">
                <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
                  <path d="M13.73 21a2 2 0 0 1-3.46 0" />
                </svg>
                <span className="absolute -top-1 -right-1 h-4 w-4 rounded-full bg-destructive text-[10px] font-medium text-destructive-foreground flex items-center justify-center">
                  3
                </span>
              </Button>
            }
            align="end"
          >
            <DropdownItem>5 words due for review</DropdownItem>
            <DropdownItem>New dictionary update available</DropdownItem>
            <DropdownSeparator />
            <DropdownItem className="text-center text-primary">
              View all notifications
            </DropdownItem>
          </Dropdown>

          <Dropdown
            trigger={
              <Button variant="ghost" className="gap-2 px-3" aria-label="User menu">
                <Avatar fallback="U" size="sm" />
                <span className="hidden sm:block truncate max-w-[120px] font-medium">User</span>
                <svg className="h-4 w-4 text-muted-foreground" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M15 18l-6-6 6-6" />
                </svg>
              </Button>
            }
            align="end"
          >
            <DropdownItem>
              <Avatar fallback="U" size="sm" />
              <div className="flex flex-col ml-2">
                <span className="font-medium">User</span>
                <span className="text-xs text-muted-foreground">user@example.com</span>
              </div>
            </DropdownItem>
            <DropdownSeparator />
            <DropdownItem onClick={() => window.location.href = "/settings"}>
              <svg className="h-4 w-4 mr-2" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="12" cy="12" r="3" />
                <path d="M12 2v2M12 20v2M2 12h2M20 12h2" />
              </svg>
              Settings
            </DropdownItem>
            <DropdownItem>
              <svg className="h-4 w-4 mr-2" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                <polyline points="16 17 21 12 16 7" />
                <line x1="21" x2="9" y1="12" y2="12" />
              </svg>
              Logout
            </DropdownItem>
          </Dropdown>
        </div>
      </div>
    </header>
  );
}