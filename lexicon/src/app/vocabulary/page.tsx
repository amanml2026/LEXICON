"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { MainLayout } from "@/components/layout/MainLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { isWordDueForReview, useVocabulary } from "@/hooks/useVocabulary";
import { playPronunciation } from "@/lib/pronunciation";
import { capitalize, formatDate, truncate } from "@/lib/utils";
import { MasteryStatus } from "@/types";

type FilterOption = "all" | "due" | "favorites" | MasteryStatus;
type SortOption = "newest" | "alphabetical" | "due";

const masteryBadgeVariants: Record<MasteryStatus, "default" | "info" | "warning" | "success"> = {
  discovered: "default",
  understood: "info",
  recalled: "warning",
  active: "success",
};

export default function VocabularyPage() {
  const { words, nowTs, loading, addWord, updateWord, setMasteryStatus, removeWord } = useVocabulary();

  const [searchQuery, setSearchQuery] = useState("");
  const [filter, setFilter] = useState<FilterOption>("all");
  const [sortBy, setSortBy] = useState<SortOption>("newest");
  const [showAddForm, setShowAddForm] = useState(false);

  const [customWord, setCustomWord] = useState("");
  const [customPOS, setCustomPOS] = useState("noun");
  const [customDef, setCustomDef] = useState("");
  const [customExample, setCustomExample] = useState("");
  const [addError, setAddError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const filteredWords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = words.filter((w) => {
      if (q) {
        const matchesWord = w.word.toLowerCase().includes(q);
        const matchesDef = w.definitions.some((d) => d.definition.toLowerCase().includes(q));
        if (!matchesWord && !matchesDef) return false;
      }

      if (filter === "due") return nowTs > 0 && isWordDueForReview(w, nowTs);
      if (filter === "favorites") return w.isFavorite;
      if (filter !== "all") return w.masteryStatus === filter;
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === "alphabetical") return a.word.localeCompare(b.word);
      if (sortBy === "due") {
        const aDue = nowTs > 0 && isWordDueForReview(a, nowTs) ? 0 : 1;
        const bDue = nowTs > 0 && isWordDueForReview(b, nowTs) ? 0 : 1;
        if (aDue !== bDue) return aDue - bDue;
        return (a.nextReviewDate || 0) - (b.nextReviewDate || 0);
      }
      return b.dateAdded - a.dateAdded;
    });
  }, [words, nowTs, searchQuery, filter, sortBy]);

  const handleAddCustomWord = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddError(null);
    const cleanedWord = customWord.trim().toLowerCase();
    const cleanedDef = customDef.trim();
    if (!cleanedWord || !cleanedDef) {
      setAddError("Please provide both a word and a definition.");
      return;
    }

    await addWord({
      word: cleanedWord,
      definitions: [
        {
          partOfSpeech: customPOS,
          definition: cleanedDef,
          example: customExample.trim() || undefined,
        },
      ],
      phonetics: [],
      synonyms: [],
      antonyms: [],
      collocations: [],
      exampleSentences: customExample.trim()
        ? [
            {
              id: `${Date.now()}-custom`,
              sentence: customExample.trim(),
              source: "Personal Entry",
              highlightedWord: cleanedWord,
            },
          ]
        : [],
      personalSentences: [],
      masteryStatus: "discovered",
      isFavorite: false,
    });

    setCustomWord("");
    setCustomDef("");
    setCustomExample("");
    setShowAddForm(false);
  };

  const getRevisionLabel = (w: (typeof words)[number]) => {
    if (nowTs > 0 && isWordDueForReview(w, nowTs)) return "Due for review";
    if (w.nextReviewDate) return `Next review ${formatDate(w.nextReviewDate)}`;
    if (w.lastReviewed) return `Reviewed ${formatDate(w.lastReviewed)}`;
    return "Not reviewed yet";
  };

  return (
    <MainLayout>
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">My Vocabulary</h1>
            <p className="text-muted-foreground mt-1">
              {words.length} saved {words.length === 1 ? "word" : "words"} stored locally and available offline.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => setShowAddForm((prev) => !prev)}>
              {showAddForm ? "Close Form" : "Add Custom Word"}
            </Button>
            <Button asChild>
              <Link href="/dictionary">Search Dictionary</Link>
            </Button>
          </div>
        </div>

        {showAddForm && (
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Add Word Manually</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleAddCustomWord} className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-3">
                  <input
                    type="text"
                    value={customWord}
                    onChange={(e) => setCustomWord(e.target.value)}
                    placeholder="Word (e.g., lucid)"
                    className="h-10 px-3 rounded-lg border bg-background text-sm"
                  />
                  <select
                    value={customPOS}
                    onChange={(e) => setCustomPOS(e.target.value)}
                    className="h-10 px-3 rounded-lg border bg-background text-sm"
                  >
                    <option value="noun">Noun</option>
                    <option value="verb">Verb</option>
                    <option value="adjective">Adjective</option>
                    <option value="adverb">Adverb</option>
                    <option value="phrase">Phrase</option>
                  </select>
                  <input
                    type="text"
                    value={customExample}
                    onChange={(e) => setCustomExample(e.target.value)}
                    placeholder="Example sentence (optional)"
                    className="h-10 px-3 rounded-lg border bg-background text-sm"
                  />
                </div>
                <textarea
                  value={customDef}
                  onChange={(e) => setCustomDef(e.target.value)}
                  placeholder="Definition..."
                  rows={2}
                  className="w-full p-3 rounded-lg border bg-background text-sm"
                />
                {addError && <p className="text-xs text-destructive">{addError}</p>}
                <div className="flex justify-end gap-2">
                  <Button type="button" variant="ghost" size="sm" onClick={() => setShowAddForm(false)}>
                    Cancel
                  </Button>
                  <Button type="submit" size="sm">
                    Save Word
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        )}

        <Card>
          <CardContent className="p-4 space-y-4">
            <div className="flex flex-col md:flex-row gap-3">
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter saved words by spelling or meaning..."
                className="h-10 flex-1 px-3 bg-muted rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary focus:bg-background"
              />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                className="h-10 px-3 rounded-lg border bg-background text-sm"
                aria-label="Sort vocabulary"
              >
                <option value="newest">Newest Added</option>
                <option value="alphabetical">Alphabetical (A-Z)</option>
                <option value="due">Due for Review First</option>
              </select>
            </div>

            <div className="flex flex-wrap gap-2">
              {(
                [
                  { id: "all", label: `All (${words.length})` },
                  { id: "due", label: `Due (${nowTs > 0 ? words.filter((w) => isWordDueForReview(w, nowTs)).length : 0})` },
                  { id: "discovered", label: "Discovered" },
                  { id: "understood", label: "Understood" },
                  { id: "recalled", label: "Recalled" },
                  { id: "active", label: "Learned" },
                  { id: "favorites", label: "Favorites" },
                ] as const
              ).map((tab) => (
                <Button
                  key={tab.id}
                  type="button"
                  size="sm"
                  variant={filter === tab.id ? "primary" : "outline"}
                  onClick={() => setFilter(tab.id)}
                >
                  {tab.label}
                </Button>
              ))}
            </div>
          </CardContent>
        </Card>

        {loading ? (
          <Card>
            <CardContent className="p-8 text-center text-muted-foreground">
              Loading your vocabulary...
            </CardContent>
          </Card>
        ) : filteredWords.length === 0 ? (
          <Card>
            <CardContent className="p-10 text-center space-y-3">
              <p className="text-lg font-medium">
                {words.length === 0 ? "Your vocabulary library is empty" : "No words match your current filter"}
              </p>
              <p className="text-sm text-muted-foreground">
                {words.length === 0
                  ? "Search for words in the dictionary and click Save to Vocabulary to build your personal collection."
                  : "Try clearing your search text or selecting a different status filter."}
              </p>
              {words.length === 0 && (
                <Button asChild>
                  <Link href="/dictionary">Go to Dictionary</Link>
                </Button>
              )}
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {filteredWords.map((word) => {
              const due = nowTs > 0 && isWordDueForReview(word, nowTs);
              const firstDef = word.definitions[0];
              const ipa = word.phonetics.find((p) => p.text)?.text;

              return (
                <Card key={word.id}>
                  <CardContent className="p-5 space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <Link
                            href={`/word-explorer?word=${encodeURIComponent(word.word)}`}
                            className="text-xl font-bold hover:text-primary transition-colors"
                          >
                            {capitalize(word.word)}
                          </Link>
                          {ipa && <span className="font-mono text-xs text-muted-foreground">{ipa}</span>}
                          <Badge variant={masteryBadgeVariants[word.masteryStatus]} size="sm">
                            {word.masteryStatus === "active" ? "Learned" : capitalize(word.masteryStatus)}
                          </Badge>
                          {due && (
                            <Badge variant="warning" size="sm">
                              Due
                            </Badge>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground mt-1">
                          Added {formatDate(word.dateAdded)} · {getRevisionLabel(word)}
                        </p>
                      </div>

                      <div className="flex items-center gap-1">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => playPronunciation(word.word, "american", word.phonetics.find((p) => p.audio)?.audio)}
                          aria-label={`Hear ${word.word}`}
                        >
                          Hear
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => updateWord(word.id, { isFavorite: !word.isFavorite })}
                          aria-label="Toggle favorite"
                        >
                          {word.isFavorite ? "★" : "☆"}
                        </Button>
                      </div>
                    </div>

                    {firstDef ? (
                      <p className="text-sm text-foreground">
                        <span className="text-muted-foreground italic mr-1.5">({firstDef.partOfSpeech})</span>
                        {truncate(firstDef.definition, 150)}
                      </p>
                    ) : (
                      <p className="text-sm text-muted-foreground">No definition saved.</p>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t">
                      <div className="flex flex-wrap gap-2">
                        <Button variant="outline" size="sm" asChild>
                          <Link href={`/word-explorer?word=${encodeURIComponent(word.word)}`}>
                            Open
                          </Link>
                        </Button>
                        {word.masteryStatus !== "active" ? (
                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            onClick={() => setMasteryStatus(word.id, "active")}
                          >
                            Mark as Learned
                          </Button>
                        ) : (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => setMasteryStatus(word.id, "recalled")}
                          >
                            Re-enable Practice
                          </Button>
                        )}
                      </div>

                      {confirmDeleteId === word.id ? (
                        <div className="flex items-center gap-1.5">
                          <Button
                            type="button"
                            variant="destructive"
                            size="sm"
                            onClick={() => {
                              removeWord(word.id);
                              setConfirmDeleteId(null);
                            }}
                          >
                            Confirm
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => setConfirmDeleteId(null)}
                          >
                            Cancel
                          </Button>
                        </div>
                      ) : (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="text-destructive"
                          onClick={() => setConfirmDeleteId(word.id)}
                        >
                          Delete
                        </Button>
                      )}
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </MainLayout>
  );
}
