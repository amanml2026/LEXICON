"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { MainLayout } from "@/components/layout/MainLayout";
import { Card, CardContent, CardHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { useVocabulary } from "@/hooks/useVocabulary";
import { calculateSM2, getMasteryStatus } from "@/features/revision/spaced-repetition";
import { playPronunciation } from "@/lib/pronunciation";
import { capitalize, formatDate } from "@/lib/utils";
import { SpacedRepetitionCard, VocabularyWord } from "@/types";

function toSrsCard(word: VocabularyWord, nowTs: number): SpacedRepetitionCard {
  const lastRecord = word.reviewHistory[word.reviewHistory.length - 1];
  return {
    id: word.id,
    wordId: word.id,
    interval: word.interval ?? lastRecord?.interval ?? 1,
    easeFactor: word.easeFactor ?? lastRecord?.easeFactor ?? 2.5,
    dueDate: word.nextReviewDate ?? nowTs,
    lastReviewed: word.lastReviewed,
    reviewCount: word.reviewCount ?? word.reviewHistory.filter((r) => r.success).length,
    lapses: word.lapses ?? word.reviewHistory.filter((r) => !r.success).length,
  };
}

export default function RevisionPage() {
  const { words, nowTs, loading, getDueWords, addReviewRecord } = useVocabulary();
  const [practiceAll, setPracticeAll] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const [reviewedInSession, setReviewedInSession] = useState(0);
  const [sessionQueueIds, setSessionQueueIds] = useState<string[] | null>(null);

  const dueWords = useMemo(() => getDueWords(), [getDueWords]);

  const activeQueue = useMemo(() => {
    if (sessionQueueIds) {
      return sessionQueueIds
        .map((id) => words.find((w) => w.id === id))
        .filter((w): w is VocabularyWord => Boolean(w));
    }
    return practiceAll ? words : dueWords;
  }, [sessionQueueIds, words, dueWords, practiceAll]);

  const currentWord = activeQueue[0] || null;
  const currentCard = currentWord ? toSrsCard(currentWord, nowTs) : null;

  const handleRate = async (quality: 1 | 3 | 4 | 5) => {
    if (!currentWord || !currentCard) return;
    const result = calculateSM2(currentCard, quality);
    const updatedCard: SpacedRepetitionCard = {
      ...currentCard,
      interval: result.interval,
      easeFactor: result.easeFactor,
      dueDate: result.dueDate,
      reviewCount: result.reviewCount,
      lapses: result.lapses,
      lastReviewed: Date.now(),
    };
    const nextStatus = getMasteryStatus(updatedCard);

    await addReviewRecord(
      currentWord.id,
      {
        date: Date.now(),
        success: quality >= 3,
        interval: result.interval,
        easeFactor: result.easeFactor,
      },
      {
        nextReviewDate: result.dueDate,
        interval: result.interval,
        easeFactor: result.easeFactor,
        reviewCount: result.reviewCount,
        lapses: result.lapses,
        masteryStatus: nextStatus,
      }
    );

    if (sessionQueueIds) {
      setSessionQueueIds(sessionQueueIds.slice(1));
    }
    setRevealed(false);
    setReviewedInSession((c) => c + 1);
  };

  const previewInterval = (quality: 1 | 3 | 4 | 5): string => {
    if (!currentCard) return "";
    const res = calculateSM2(currentCard, quality);
    return `${res.interval}d`;
  };

  return (
    <MainLayout>
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Spaced Repetition</h1>
            <p className="text-muted-foreground mt-1">
              Review words with SM-2 scheduling based on your recall confidence.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant={dueWords.length > 0 ? "warning" : "success"} size="lg">
              {dueWords.length} Due Now
            </Badge>
            {reviewedInSession > 0 && (
              <Badge variant="outline" size="lg">
                {reviewedInSession} Reviewed
              </Badge>
            )}
          </div>
        </div>

        {loading ? (
          <Card>
            <CardContent className="p-8 text-center text-muted-foreground">
              Loading revision queue...
            </CardContent>
          </Card>
        ) : words.length === 0 ? (
          <Card>
            <CardContent className="p-10 text-center space-y-3">
              <p className="text-lg font-medium">No vocabulary words saved yet</p>
              <p className="text-sm text-muted-foreground">
                Save words from the dictionary first to schedule them for spaced repetition.
              </p>
              <Button asChild>
                <Link href="/dictionary">Search Dictionary</Link>
              </Button>
            </CardContent>
          </Card>
        ) : !currentWord ? (
          <Card>
            <CardContent className="p-10 text-center space-y-4">
              <p className="text-xl font-semibold">All caught up!</p>
              <p className="text-sm text-muted-foreground">
                You have no words due for revision right now across your {words.length} saved{" "}
                {words.length === 1 ? "word" : "words"}.
              </p>
              <div className="flex flex-wrap justify-center gap-2">
                <Button
                  variant="outline"
                  onClick={() => {
                    setPracticeAll(true);
                    setSessionQueueIds(words.map((w) => w.id));
                    setRevealed(false);
                  }}
                >
                  Review All Saved Words Early
                </Button>
                <Button asChild>
                  <Link href="/dictionary">Discover New Words</Link>
                </Button>
              </div>
            </CardContent>
          </Card>
        ) : (
          <Card>
            <CardHeader className="border-b">
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">
                  {activeQueue.length} {activeQueue.length === 1 ? "card" : "cards"} remaining in queue
                </span>
                <div className="flex items-center gap-2">
                  <Badge variant="secondary" size="sm">
                    {capitalize(currentWord.masteryStatus)}
                  </Badge>
                  {currentWord.nextReviewDate && (
                    <span className="text-xs text-muted-foreground">
                      Scheduled: {formatDate(currentWord.nextReviewDate)}
                    </span>
                  )}
                </div>
              </div>
            </CardHeader>

            <CardContent className="p-6 space-y-6">
              <div className="text-center space-y-3 py-4">
                <h2 className="text-4xl font-bold tracking-tight">{capitalize(currentWord.word)}</h2>
                <div className="flex items-center justify-center gap-2 flex-wrap">
                  {currentWord.phonetics.find((p) => p.text)?.text && (
                    <span className="font-mono text-sm text-muted-foreground">
                      {currentWord.phonetics.find((p) => p.text)?.text}
                    </span>
                  )}
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() =>
                      playPronunciation(
                        currentWord.word,
                        "american",
                        currentWord.phonetics.find((p) => p.audio)?.audio
                      )
                    }
                  >
                    Play US
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => playPronunciation(currentWord.word, "british")}
                  >
                    Play UK
                  </Button>
                </div>
              </div>

              {!revealed ? (
                <div className="text-center pt-2">
                  <p className="text-sm text-muted-foreground mb-4">
                    Recall the meaning and an example sentence, then reveal the answer.
                  </p>
                  <Button size="lg" onClick={() => setRevealed(true)}>
                    Show Answer
                  </Button>
                </div>
              ) : (
                <div className="space-y-5">
                  <div className="p-4 rounded-lg border bg-muted/30 space-y-3">
                    {currentWord.definitions.slice(0, 4).map((def, idx) => (
                      <div key={idx} className="space-y-1">
                        <p className="text-sm">
                          <span className="font-medium text-muted-foreground mr-1.5">
                            ({def.partOfSpeech})
                          </span>
                          {def.definition}
                        </p>
                        {def.example && (
                          <p className="text-xs italic text-muted-foreground pl-3 border-l-2 border-border">
                            &ldquo;{def.example}&rdquo;
                          </p>
                        )}
                      </div>
                    ))}
                  </div>

                  <div>
                    <p className="text-xs font-medium text-muted-foreground text-center mb-3">
                      Rate how well you remembered this word (SM-2):
                    </p>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      <Button
                        type="button"
                        variant="destructive"
                        onClick={() => handleRate(1)}
                        className="flex-col h-auto py-2.5"
                      >
                        <span>Again</span>
                        <span className="text-[11px] opacity-80">{previewInterval(1)}</span>
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => handleRate(3)}
                        className="flex-col h-auto py-2.5"
                      >
                        <span>Hard</span>
                        <span className="text-[11px] text-muted-foreground">{previewInterval(3)}</span>
                      </Button>
                      <Button
                        type="button"
                        variant="primary"
                        onClick={() => handleRate(4)}
                        className="flex-col h-auto py-2.5"
                      >
                        <span>Good</span>
                        <span className="text-[11px] opacity-80">{previewInterval(4)}</span>
                      </Button>
                      <Button
                        type="button"
                        variant="success"
                        onClick={() => handleRate(5)}
                        className="flex-col h-auto py-2.5"
                      >
                        <span>Easy</span>
                        <span className="text-[11px] opacity-80">{previewInterval(5)}</span>
                      </Button>
                    </div>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        )}
      </div>
    </MainLayout>
  );
}
