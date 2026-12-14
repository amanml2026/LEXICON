"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { MainLayout } from "@/components/layout/MainLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Separator } from "@/components/ui/Separator";
import { useVocabulary, useVocabularyStats } from "@/hooks/useVocabulary";
import { capitalize, formatRelativeTime, truncate } from "@/lib/utils";
import { MasteryStatus } from "@/types";

const masteryLabels: Record<MasteryStatus, string> = {
  discovered: "Discovered",
  understood: "Understood",
  recalled: "Recalled",
  active: "Learned",
};

const masteryVariants: Record<MasteryStatus, "default" | "info" | "warning" | "success"> = {
  discovered: "default",
  understood: "info",
  recalled: "warning",
  active: "success",
};

export default function Dashboard() {
  const router = useRouter();
  const { words, getDueWords, loading: vocabLoading } = useVocabulary();
  const { stats, loading: statsLoading } = useVocabularyStats();
  const [quickQuery, setQuickQuery] = useState("");

  const dueWords = getDueWords();
  const beingPractisedCount = words.filter((w) => w.masteryStatus !== "active").length;
  const recentWords = words.slice(0, 6);

  const handleQuickSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = quickQuery.trim();
    if (!cleaned) return;
    router.push(`/dictionary?q=${encodeURIComponent(cleaned)}`);
  };

  if (vocabLoading || statsLoading) {
    return (
      <MainLayout>
        <div className="flex items-center justify-center h-[calc(100vh-8rem)]">
          <div className="animate-pulse-soft text-muted-foreground">Loading Lexicon workspace...</div>
        </div>
      </MainLayout>
    );
  }

  const statCards = [
    {
      title: "Total Saved Words",
      value: stats.totalWords,
      description: "In your vocabulary library",
    },
    {
      title: "Words Learned",
      value: stats.activeWords,
      description: "Active mastery reached",
    },
    {
      title: "Currently Practising",
      value: beingPractisedCount,
      description: "Words in progress",
    },
    {
      title: "Due for Revision",
      value: dueWords.length,
      description: dueWords.length > 0 ? "Ready for SM-2 review" : "All caught up",
    },
  ];

  return (
    <MainLayout>
      <div className="space-y-6 max-w-6xl mx-auto">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Lexicon</h1>
            <p className="text-muted-foreground mt-1">Build Your Command of Language.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button asChild>
              <Link href="/dictionary">Dictionary</Link>
            </Button>
            <Button variant="outline" asChild>
              <Link href="/revision">Start Revision ({dueWords.length})</Link>
            </Button>
          </div>
        </div>

        <Card>
          <CardContent className="p-5">
            <form onSubmit={handleQuickSearch} className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <svg
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <circle cx="11" cy="11" r="8" />
                  <path d="M21 21l-4.35-4.35" />
                </svg>
                <input
                  type="search"
                  value={quickQuery}
                  onChange={(e) => setQuickQuery(e.target.value)}
                  placeholder="Quick dictionary search — look up any English word..."
                  className="h-11 w-full pl-10 pr-4 bg-muted rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary focus:bg-background"
                />
              </div>
              <Button type="submit">Look Up</Button>
            </form>
          </CardContent>
        </Card>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {statCards.map((stat) => (
            <Card key={stat.title}>
              <CardContent className="p-5">
                <p className="text-sm font-medium text-muted-foreground">{stat.title}</p>
                <p className="text-3xl font-bold mt-1">{stat.value}</p>
                <p className="text-xs text-muted-foreground mt-1">{stat.description}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle className="text-lg">Daily Learning Activity</CardTitle>
            </CardHeader>
            <CardContent className="space-y-5">
              <div>
                <div className="flex justify-between text-sm mb-1.5">
                  <span>Today&apos;s Activity</span>
                  <span className="font-medium">
                    {stats.wordsLearnedToday} / {stats.dailyGoal} words
                  </span>
                </div>
                <div className="h-2.5 bg-muted rounded-full overflow-hidden">
                  <div
                    className="h-full bg-primary rounded-full transition-all duration-300"
                    style={{
                      width: `${Math.min(100, Math.round((stats.wordsLearnedToday / Math.max(1, stats.dailyGoal)) * 100))}%`,
                    }}
                  />
                </div>
              </div>

              <Separator />

              <div className="grid grid-cols-2 gap-4">
                <div className="p-4 bg-muted/40 rounded-lg">
                  <p className="text-2xl font-bold text-primary">{stats.currentStreak}d</p>
                  <p className="text-xs text-muted-foreground mt-0.5">Current Learning Streak</p>
                </div>
                <div className="p-4 bg-muted/40 rounded-lg">
                  <p className="text-2xl font-bold text-success">{stats.longestStreak}d</p>
                  <p className="text-xs text-muted-foreground mt-0.5">Longest Streak</p>
                </div>
              </div>

              {dueWords.length > 0 && (
                <div className="p-4 bg-warning/10 border border-warning/20 rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <p className="font-medium text-sm">
                      {dueWords.length} {dueWords.length === 1 ? "word is" : "words are"} due for spaced repetition
                    </p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Review now to strengthen long-term recall.
                    </p>
                  </div>
                  <Button size="sm" asChild>
                    <Link href="/revision">Review Now</Link>
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Workspace</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <Button variant="outline" className="w-full justify-start" asChild>
                <Link href="/word-explorer">Word Explorer</Link>
              </Button>
              <Button variant="outline" className="w-full justify-start" asChild>
                <Link href="/pronunciation">Pronunciation (US / UK)</Link>
              </Button>
              <Button variant="outline" className="w-full justify-start" asChild>
                <Link href="/practice">Practice Exercises</Link>
              </Button>
              <Button variant="outline" className="w-full justify-start" asChild>
                <Link href="/vocabulary">My Vocabulary ({words.length})</Link>
              </Button>
              <Button variant="outline" className="w-full justify-start" asChild>
                <Link href="/progress">Progress & Statistics</Link>
              </Button>
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-lg">Recently Saved Words</CardTitle>
            {words.length > 0 && (
              <Button variant="ghost" size="sm" asChild>
                <Link href="/vocabulary">View All</Link>
              </Button>
            )}
          </CardHeader>
          <CardContent>
            {recentWords.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground space-y-3">
                <p className="font-medium text-foreground">No saved words yet</p>
                <p className="text-sm">
                  Look up a word in the dictionary and save it to begin building your personal lexicon.
                </p>
                <Button size="sm" asChild>
                  <Link href="/dictionary">Search Dictionary</Link>
                </Button>
              </div>
            ) : (
              <div className="grid gap-3 md:grid-cols-2">
                {recentWords.map((word) => (
                  <Link
                    key={word.id}
                    href={`/word-explorer?word=${encodeURIComponent(word.word)}`}
                    className="p-4 rounded-lg border hover:bg-muted/40 transition-colors block space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-base">{capitalize(word.word)}</span>
                      <Badge variant={masteryVariants[word.masteryStatus]} size="sm">
                        {masteryLabels[word.masteryStatus]}
                      </Badge>
                    </div>
                    {word.definitions[0] && (
                      <p className="text-xs text-muted-foreground">
                        {truncate(word.definitions[0].definition, 110)}
                      </p>
                    )}
                    <p className="text-[11px] text-muted-foreground">
                      Saved {formatRelativeTime(word.dateAdded)}
                    </p>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </MainLayout>
  );
}
