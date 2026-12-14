"use client";

import { useMemo } from "react";
import Link from "next/link";
import { MainLayout } from "@/components/layout/MainLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { useVocabulary, useVocabularyStats } from "@/hooks/useVocabulary";
import { calculateRetentionRate } from "@/features/revision/spaced-repetition";

function getLastNDaysFrom(nowTs: number, n: number): string[] {
  if (nowTs === 0) return [];
  const days: string[] = [];
  const cursor = new Date(nowTs);
  cursor.setHours(0, 0, 0, 0);
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(cursor);
    d.setDate(cursor.getDate() - i);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    days.push(`${y}-${m}-${day}`);
  }
  return days;
}

export default function ProgressPage() {
  const { words, nowTs, loading: vocabLoading } = useVocabulary();
  const { stats, loading: statsLoading } = useVocabularyStats();

  const allReviews = useMemo(
    () => words.flatMap((w) => w.reviewHistory),
    [words]
  );

  const retentionPercent = Math.round(calculateRetentionRate(allReviews) * 100);
  const beingLearnedCount = words.filter((w) => w.masteryStatus !== "active").length;
  const learnedCount = stats.activeWords;

  const last7Days = useMemo(() => {
    const keys = getLastNDaysFrom(nowTs, 7);
    const map = new Map(stats.reviewHistory.map((r) => [r.date, r]));
    return keys.map((key) => {
      const entry = map.get(key);
      return {
        date: key,
        label: key.slice(5),
        reviewed: entry?.reviewed || 0,
        correct: entry?.correct || 0,
      };
    });
  }, [stats.reviewHistory, nowTs]);

  const maxReviews = Math.max(1, ...last7Days.map((d) => d.reviewed));

  const masteryBreakdown = [
    { label: "Discovered", count: words.filter((w) => w.masteryStatus === "discovered").length, color: "bg-muted-foreground" },
    { label: "Understood", count: words.filter((w) => w.masteryStatus === "understood").length, color: "bg-info" },
    { label: "Recalled", count: words.filter((w) => w.masteryStatus === "recalled").length, color: "bg-warning" },
    { label: "Learned (Active)", count: learnedCount, color: "bg-success" },
  ];

  return (
    <MainLayout>
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Progress</h1>
            <p className="text-muted-foreground mt-1">
              Real vocabulary statistics calculated from your locally stored words and review history.
            </p>
          </div>
          <Button variant="outline" asChild>
            <Link href="/revision">Review Due Words ({stats.wordsDueForReview})</Link>
          </Button>
        </div>

        {vocabLoading || statsLoading ? (
          <Card>
            <CardContent className="p-8 text-center text-muted-foreground">
              Loading progress data...
            </CardContent>
          </Card>
        ) : (
          <>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Card>
                <CardContent className="p-5">
                  <p className="text-sm text-muted-foreground">Total Vocabulary</p>
                  <p className="text-3xl font-bold mt-1">{stats.totalWords}</p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-5">
                  <p className="text-sm text-muted-foreground">Learned Words</p>
                  <p className="text-3xl font-bold mt-1 text-success">{learnedCount}</p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-5">
                  <p className="text-sm text-muted-foreground">Being Learned</p>
                  <p className="text-3xl font-bold mt-1 text-info">{beingLearnedCount}</p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-5">
                  <p className="text-sm text-muted-foreground">Retention Rate</p>
                  <p className="text-3xl font-bold mt-1">
                    {allReviews.length > 0 ? `${retentionPercent}%` : "—"}
                  </p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Across {allReviews.length} {allReviews.length === 1 ? "review" : "reviews"}
                  </p>
                </CardContent>
              </Card>
            </div>

            <div className="grid gap-6 lg:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">7-Day Review Activity</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex items-end justify-between gap-2 h-44 pt-4">
                    {last7Days.map((day) => {
                      const heightPct = day.reviewed > 0 ? Math.max(12, Math.round((day.reviewed / maxReviews) * 100)) : 4;
                      return (
                        <div key={day.date} className="flex-1 flex flex-col items-center gap-2 h-full justify-end">
                          <span className="text-xs font-medium text-muted-foreground">{day.reviewed}</span>
                          <div className="w-full max-w-[36px] bg-muted rounded-md flex items-end h-28 overflow-hidden">
                            <div
                              className={`w-full rounded-md transition-all ${day.reviewed > 0 ? "bg-primary" : "bg-muted-foreground/20"}`}
                              style={{ height: `${heightPct}%` }}
                            />
                          </div>
                          <span className="text-[11px] text-muted-foreground">{day.label}</span>
                        </div>
                      );
                    })}
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Mastery Breakdown & Daily Goal</CardTitle>
                </CardHeader>
                <CardContent className="space-y-5">
                  <div>
                    <div className="flex justify-between text-sm mb-1.5">
                      <span>Daily Activity Target</span>
                      <span>
                        {stats.wordsLearnedToday} / {stats.dailyGoal} words today
                      </span>
                    </div>
                    <div className="h-2.5 bg-muted rounded-full overflow-hidden">
                      <div
                        className="h-full bg-primary rounded-full transition-all"
                        style={{
                          width: `${Math.min(100, Math.round((stats.wordsLearnedToday / Math.max(1, stats.dailyGoal)) * 100))}%`,
                        }}
                      />
                    </div>
                  </div>

                  <div className="space-y-3">
                    {masteryBreakdown.map((item) => {
                      const pct = stats.totalWords > 0 ? Math.round((item.count / stats.totalWords) * 100) : 0;
                      return (
                        <div key={item.label} className="space-y-1">
                          <div className="flex justify-between text-xs">
                            <span className="font-medium">{item.label}</span>
                            <span className="text-muted-foreground">
                              {item.count} ({pct}%)
                            </span>
                          </div>
                          <div className="h-2 bg-muted rounded-full overflow-hidden">
                            <div className={`h-full ${item.color} rounded-full`} style={{ width: `${pct}%` }} />
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="flex items-center gap-3 pt-1">
                    <Badge variant="outline">Current Streak: {stats.currentStreak}d</Badge>
                    <Badge variant="outline">Longest Streak: {stats.longestStreak}d</Badge>
                  </div>
                </CardContent>
              </Card>
            </div>
          </>
        )}
      </div>
    </MainLayout>
  );
}
