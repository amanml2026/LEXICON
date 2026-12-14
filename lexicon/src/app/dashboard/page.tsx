"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { MainLayout } from "@/components/layout/MainLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Separator } from "@/components/ui/Separator";
import { ScrollArea } from "@/components/ui/ScrollArea";
import { useVocabulary, useVocabularyStats } from "@/hooks/useVocabulary";
import { formatRelativeTime, capitalize } from "@/lib/utils";
import { MasteryStatus } from "@/types";

const masteryLabels: Record<MasteryStatus, string> = {
  discovered: "Discovered",
  understood: "Understood",
  recalled: "Recalled",
  active: "Active",
};

const masteryColors: Record<MasteryStatus, "default" | "secondary" | "success" | "warning" | "info" | "destructive"> = {
  discovered: "default",
  understood: "info",
  recalled: "warning",
  active: "success",
};

export default function Dashboard() {
  const { words, getDueWords, getWordsByMastery, loading: vocabLoading } = useVocabulary();
  const { stats, loading: statsLoading } = useVocabularyStats();
  const [recentActivity, setRecentActivity] = useState<Array<{
    id: string;
    type: "learned" | "reviewed" | "added" | "mastered";
    word: string;
    timestamp: number;
    details?: string;
  }>>([]);

  useEffect(() => {
    if (!vocabLoading && words.length > 0) {
      const activities: Array<{
        id: string;
        type: "learned" | "reviewed" | "added" | "mastered";
        word: string;
        timestamp: number;
        details?: string;
      }> = [];

      words.slice(0, 10).forEach(word => {
        activities.push({
          id: `added-${word.id}`,
          type: "added",
          word: word.word,
          timestamp: word.dateAdded,
          details: `Added to vocabulary`,
        });

        if (word.lastReviewed) {
          const lastReview = word.reviewHistory[word.reviewHistory.length - 1];
          if (lastReview) {
            activities.push({
              id: `reviewed-${word.id}-${lastReview.date}`,
              type: lastReview.success ? "learned" : "reviewed",
              word: word.word,
              timestamp: lastReview.date,
              details: lastReview.success ? "Reviewed successfully" : "Review failed",
            });
          }
        }

        if (word.masteryStatus === "active") {
          activities.push({
            id: `mastered-${word.id}`,
            type: "mastered",
            word: word.word,
            timestamp: word.lastReviewed || word.dateAdded,
            details: "Reached active mastery",
          });
        }
      });

      activities.sort((a, b) => b.timestamp - a.timestamp);
      setRecentActivity(activities.slice(0, 10));
    }
  }, [words, vocabLoading]);

  const dueWords = getDueWords();
  const discoveredWords = getWordsByMastery("discovered");
  const understoodWords = getWordsByMastery("understood");
  const recalledWords = getWordsByMastery("recalled");
  const activeWords = getWordsByMastery("active");

  const statCards = [
    {
      title: "Total Words",
      value: stats.totalWords,
      description: "In your vocabulary",
      icon: (
        <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
          <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
        </svg>
      ),
      color: "bg-primary/10 text-primary",
    },
    {
      title: "Understood",
      value: stats.understoodWords,
      description: "Words you understand",
      icon: (
        <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
          <polyline points="22 4 12 14.01 9 11.01" />
        </svg>
      ),
      color: "bg-info/10 text-info",
    },
    {
      title: "Recalled",
      value: stats.recalledWords,
      description: "Words you can recall",
      icon: (
        <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <circle cx="12" cy="12" r="10" />
          <polyline points="12 6 12 12 16 14" />
        </svg>
      ),
      color: "bg-warning/10 text-warning",
    },
    {
      title: "Active",
      value: stats.activeWords,
      description: "Fully mastered words",
      icon: (
        <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M20 6L9 17l-5-5" />
        </svg>
      ),
      color: "bg-success/10 text-success",
    },
  ];

  const masteryCards = [
    { status: "discovered" as MasteryStatus, count: discoveredWords.length },
    { status: "understood" as MasteryStatus, count: understoodWords.length },
    { status: "recalled" as MasteryStatus, count: recalledWords.length },
    { status: "active" as MasteryStatus, count: activeWords.length },
  ];

  if (vocabLoading || statsLoading) {
    return (
      <MainLayout>
        <div className="flex items-center justify-center h-[calc(100vh-4rem)]">
          <div className="animate-pulse-soft text-muted-foreground">Loading dashboard...</div>
        </div>
      </MainLayout>
    );
  }

  return (
    <MainLayout>
      <div className="space-y-6 max-w-7xl mx-auto">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Dashboard</h1>
            <p className="text-muted-foreground mt-1">Your personal English learning workspace</p>
          </div>
          <div className="flex gap-2">
            <Button asChild>
              <Link href="/dictionary">Search Dictionary</Link>
            </Button>
            <Button variant="outline" asChild>
              <Link href="/vocabulary">View All Words</Link>
            </Button>
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {statCards.map((stat, index) => (
            <Card key={index}>
              <CardContent className="p-6">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-sm font-medium text-muted-foreground">{stat.title}</p>
                    <p className="text-3xl font-bold mt-1">{stat.value}</p>
                    <p className="text-sm text-muted-foreground mt-1">{stat.description}</p>
                  </div>
                  <div className={`${stat.color} rounded-lg p-3`}>
                    {stat.icon}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {masteryCards.map((mastery, index) => (
            <Card key={index}>
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-muted-foreground">Mastery Level</p>
                    <div className="flex items-center gap-2 mt-1">
                      <Badge variant={masteryColors[mastery.status]} size="lg">
                        {masteryLabels[mastery.status]}
                      </Badge>
                      <span className="text-2xl font-bold">{mastery.count}</span>
                    </div>
                    <p className="text-sm text-muted-foreground mt-1">
                      {mastery.count === 1 ? "word" : "words"}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        <div className="grid gap-4 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle>Learning Progress</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div>
                  <div className="flex justify-between text-sm mb-1">
                    <span>Daily Goal</span>
                    <span>{stats.wordsLearnedToday}/{stats.dailyGoal} words</span>
                  </div>
                  <div className="h-2 bg-muted rounded-full overflow-hidden">
                    <div 
                      className="h-full bg-primary rounded-full transition-all duration-300"
                      style={{ width: `${Math.min(100, (stats.wordsLearnedToday / stats.dailyGoal) * 100)}%` }}
                    />
                  </div>
                </div>
                
                <Separator />
                
                <div className="grid grid-cols-2 gap-4">
                  <div className="p-4 bg-muted/50 rounded-lg">
                    <p className="text-3xl font-bold text-primary">{stats.currentStreak}</p>
                    <p className="text-sm text-muted-foreground">Current Streak</p>
                  </div>
                  <div className="p-4 bg-muted/50 rounded-lg">
                    <p className="text-3xl font-bold text-success">{stats.longestStreak}</p>
                    <p className="text-sm text-muted-foreground">Longest Streak</p>
                  </div>
                </div>

                {dueWords.length > 0 && (
                  <div className="p-4 bg-warning/10 border border-warning/20 rounded-lg">
                    <div className="flex items-center gap-2">
                      <svg className="h-5 w-5 text-warning" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
                        <line x1="12" x2="12" y1="9" y2="13" />
                        <line x1="12" x2="12.01" y1="17" y2="17" />
                      </svg>
                      <span className="font-medium text-warning">Words Due for Review</span>
                      <Badge variant="warning" className="ml-auto">{dueWords.length}</Badge>
                    </div>
                    <p className="text-sm text-muted-foreground mt-1">
                      {dueWords.length} word{dueWords.length !== 1 ? "s" : ""} waiting for revision
                    </p>
                    <Button 
                      variant="outline" 
                      size="sm" 
                      className="mt-2"
                      asChild
                    >
                      <Link href="/revision">Start Review Session</Link>
                    </Button>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Quick Actions</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                <Button 
                  variant="outline" 
                  className="w-full justify-start gap-3"
                  asChild
                >
                  <Link href="/dictionary">
                    <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <circle cx="11" cy="11" r="8" />
                      <path d="M21 21l-4.35-4.35" />
                    </svg>
                    Look up a word
                  </Link>
                </Button>
                <Button 
                  variant="outline" 
                  className="w-full justify-start gap-3"
                  asChild
                >
                  <Link href="/practice">
                    <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M9 11l3 3L22 4" />
                      <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
                    </svg>
                    Practice exercises
                  </Link>
                </Button>
                <Button 
                  variant="outline" 
                  className="w-full justify-start gap-3"
                  asChild
                >
                  <Link href="/reading">
                    <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
                      <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
                      <path d="M8 7h8" />
                      <path d="M8 11h6" />
                      <path d="M8 15h4" />
                    </svg>
                    Reading mode
                  </Link>
                </Button>
                <Button 
                  variant="outline" 
                  className="w-full justify-start gap-3"
                  asChild
                >
                  <Link href="/writing">
                    <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z" />
                      <path d="M15 5l4 4" />
                    </svg>
                    Writing lab
                  </Link>
                </Button>
                <Button 
                  variant="outline" 
                  className="w-full justify-start gap-3"
                  asChild
                >
                  <Link href="/pronunciation">
                    <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                      <path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07" />
                    </svg>
                    Pronunciation practice
                  </Link>
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Recent Activity</CardTitle>
          </CardHeader>
          <CardContent>
            {recentActivity.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <svg className="h-12 w-12 mx-auto mb-4 opacity-50" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                  <circle cx="12" cy="12" r="10" />
                  <polyline points="12 6 12 12 16 14" />
                </svg>
                <p className="text-lg font-medium">No activity yet</p>
                <p className="text-sm mt-1">Start by searching for a word or adding to your vocabulary</p>
                <Button asChild className="mt-4">
                  <Link href="/dictionary">Search Dictionary</Link>
                </Button>
              </div>
            ) : (
              <ScrollArea className="max-h-[400px]">
                <div className="space-y-3">
                  {recentActivity.map((activity) => (
                    <div 
                      key={activity.id} 
                      className="flex items-center gap-4 p-3 hover:bg-muted/50 rounded-lg transition-colors"
                    >
                      <div className="flex-shrink-0 w-10 h-10 rounded-full bg-muted flex items-center justify-center">
                        {activity.type === "learned" && (
                          <svg className="h-5 w-5 text-success" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <path d="M20 6L9 17l-5-5" />
                          </svg>
                        )}
                        {activity.type === "reviewed" && (
                          <svg className="h-5 w-5 text-warning" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <path d="M23 4v6h-6" />
                            <path d="M1 20v-6h6" />
                            <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" />
                          </svg>
                        )}
                        {activity.type === "added" && (
                          <svg className="h-5 w-5 text-primary" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <line x1="12" x2="12" y1="5" y2="19" />
                            <line x1="5" x2="19" y1="12" y2="12" />
                          </svg>
                        )}
                        {activity.type === "mastered" && (
                          <svg className="h-5 w-5 text-info" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                            <circle cx="12" cy="7" r="4" />
                          </svg>
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <Link 
                          href={`/word-explorer?word=${encodeURIComponent(activity.word)}`}
                          className="font-medium hover:text-primary transition-colors"
                        >
                          {activity.word}
                        </Link>
                        <p className="text-sm text-muted-foreground truncate">{activity.details}</p>
                      </div>
                      <span className="text-sm text-muted-foreground whitespace-nowrap">
                        {formatRelativeTime(activity.timestamp)}
                      </span>
                    </div>
                  ))}
                </div>
              </ScrollArea>
            )}
          </CardContent>
        </Card>
      </div>
    </MainLayout>
  );
}