"use client";

import { useState, useEffect, useCallback } from "react";
import {
  VocabularyWord,
  MasteryStatus,
  ExampleSentence,
  PersonalSentence,
  ReviewRecord,
  DictionaryEntry,
  DailyReview,
} from "@/types";
import {
  addVocabularyWord,
  getAllVocabularyWords,
  getVocabularyWordByWord,
  updateVocabularyWord,
  deleteVocabularyWord,
  getProgressStats,
  saveProgressStats,
  getSettings,
} from "@/lib/indexeddb";
import { generateId } from "@/lib/utils";
import { dictionaryEntryToVocabularyDraft } from "@/lib/word-helpers";

const VOCAB_UPDATED_EVENT = "lexicon:vocab-updated";

function emitVocabUpdated() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(VOCAB_UPDATED_EVENT));
  }
}

export function isWordDueForReview(word: VocabularyWord, now = Date.now()): boolean {
  if (word.nextReviewDate !== undefined) {
    return now >= word.nextReviewDate;
  }
  if (!word.lastReviewed) return true;
  if (word.masteryStatus === "active") {
    return now - word.lastReviewed >= 30 * 24 * 60 * 60 * 1000;
  }
  const intervals: Record<MasteryStatus, number> = {
    discovered: 1,
    understood: 3,
    recalled: 7,
    active: 30,
  };
  const interval = intervals[word.masteryStatus] || 1;
  return now - word.lastReviewed >= interval * 24 * 60 * 60 * 1000;
}

function toDayKey(timestamp: number): string {
  const d = new Date(timestamp);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function computeVocabularyStats(words: VocabularyWord[], dailyGoal = 10) {
  const now = Date.now();
  const todayKey = toDayKey(now);

  const totalWords = words.length;
  const understoodWords = words.filter(
    (w) => w.masteryStatus === "understood" || w.masteryStatus === "recalled" || w.masteryStatus === "active"
  ).length;
  const recalledWords = words.filter(
    (w) => w.masteryStatus === "recalled" || w.masteryStatus === "active"
  ).length;
  const activeWords = words.filter((w) => w.masteryStatus === "active").length;
  const wordsDueForReview = words.filter((w) => isWordDueForReview(w, now)).length;

  const dailyMap = new Map<string, DailyReview>();
  const activeDays = new Set<string>();

  for (const word of words) {
    const addedDay = toDayKey(word.dateAdded);
    activeDays.add(addedDay);
    for (const rec of word.reviewHistory) {
      const dayKey = toDayKey(rec.date);
      activeDays.add(dayKey);
      const existing = dailyMap.get(dayKey) || { date: dayKey, reviewed: 0, correct: 0, incorrect: 0 };
      existing.reviewed += 1;
      if (rec.success) existing.correct += 1;
      else existing.incorrect += 1;
      dailyMap.set(dayKey, existing);
    }
  }

  const wordsAddedOrReviewedToday = words.filter(
    (w) => toDayKey(w.dateAdded) === todayKey || w.reviewHistory.some((r) => toDayKey(r.date) === todayKey)
  ).length;

  // Compute current & longest streaks from days with activity (added or reviewed)
  let currentStreak = 0;
  const cursor = new Date();
  cursor.setHours(0, 0, 0, 0);
  if (!activeDays.has(toDayKey(cursor.getTime()))) {
    cursor.setDate(cursor.getDate() - 1);
  }
  while (activeDays.has(toDayKey(cursor.getTime()))) {
    currentStreak++;
    cursor.setDate(cursor.getDate() - 1);
  }

  const sortedDays = Array.from(activeDays).sort();
  let longestStreak = 0;
  let running = 0;
  let prevTime: number | null = null;
  for (const day of sortedDays) {
    const [y, m, d] = day.split("-").map(Number);
    const t = new Date(y, m - 1, d).getTime();
    if (prevTime !== null && Math.round((t - prevTime) / (24 * 60 * 60 * 1000)) === 1) {
      running++;
    } else {
      running = 1;
    }
    longestStreak = Math.max(longestStreak, running);
    prevTime = t;
  }

  const reviewHistory = Array.from(dailyMap.values()).sort((a, b) => a.date.localeCompare(b.date));

  return {
    totalWords,
    understoodWords,
    recalledWords,
    activeWords,
    wordsDueForReview,
    currentStreak,
    longestStreak,
    dailyGoal,
    wordsLearnedToday: wordsAddedOrReviewedToday,
    reviewHistory,
  };
}

async function syncProgressStatsToDB(): Promise<void> {
  const [freshWords, settings, prevStats] = await Promise.all([
    getAllVocabularyWords(),
    getSettings(),
    getProgressStats(),
  ]);
  const computed = computeVocabularyStats(freshWords, settings.dailyGoal || prevStats.dailyGoal || 10);
  await saveProgressStats({
    ...computed,
    lastUpdated: Date.now(),
  });
}

export function useVocabulary() {
  const [words, setWords] = useState<VocabularyWord[]>([]);
  const [nowTs, setNowTs] = useState<number>(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadWords = useCallback(async () => {
    try {
      const data = await getAllVocabularyWords();
      setNowTs(Date.now());
      setWords(data.sort((a, b) => b.dateAdded - a.dateAdded));
      setError(null);
    } catch (err) {
      setError("Failed to load vocabulary");
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadWords();
    const handleUpdate = () => {
      loadWords();
    };
    window.addEventListener(VOCAB_UPDATED_EVENT, handleUpdate);
    return () => window.removeEventListener(VOCAB_UPDATED_EVENT, handleUpdate);
  }, [loadWords]);

  const addWord = async (
    word: Omit<VocabularyWord, "id" | "dateAdded" | "lastReviewed" | "reviewHistory">
  ): Promise<VocabularyWord> => {
    const existing = await getVocabularyWordByWord(word.word.toLowerCase().trim());
    if (existing) return existing;

    const newWord: VocabularyWord = {
      ...word,
      word: word.word.toLowerCase().trim(),
      id: generateId(),
      dateAdded: Date.now(),
      lastReviewed: null,
      reviewHistory: [],
    };

    await addVocabularyWord(newWord);
    setWords((prev) => [newWord, ...prev]);
    await syncProgressStatsToDB();
    emitVocabUpdated();
    return newWord;
  };

  const saveFromDictionaryEntry = async (
    entry: DictionaryEntry,
    category?: string
  ): Promise<VocabularyWord> => {
    const existing = await getVocabularyWordByWord(entry.word.toLowerCase().trim());
    if (existing) return existing;
    const draft = dictionaryEntryToVocabularyDraft(entry, category);
    return addWord(draft);
  };

  const updateWord = async (id: string, updates: Partial<VocabularyWord>): Promise<void> => {
    const all = await getAllVocabularyWords();
    const word = all.find((w) => w.id === id);
    if (!word) return;

    const updated = { ...word, ...updates };
    await updateVocabularyWord(updated);
    setWords((prev) => prev.map((w) => (w.id === id ? updated : w)));
    await syncProgressStatsToDB();
    emitVocabUpdated();
  };

  const removeWord = async (id: string): Promise<void> => {
    await deleteVocabularyWord(id);
    setWords((prev) => prev.filter((w) => w.id !== id));
    await syncProgressStatsToDB();
    emitVocabUpdated();
  };

  const setMasteryStatus = async (id: string, status: MasteryStatus): Promise<void> => {
    await updateWord(id, { masteryStatus: status });
  };

  const addExampleSentence = async (id: string, sentence: Omit<ExampleSentence, "id">): Promise<void> => {
    const word = words.find((w) => w.id === id);
    if (!word) return;

    const newSentence: ExampleSentence = {
      ...sentence,
      id: generateId(),
    };

    await updateWord(id, {
      exampleSentences: [...word.exampleSentences, newSentence],
    });
  };

  const addPersonalSentence = async (
    id: string,
    sentence: Omit<PersonalSentence, "id" | "createdAt">
  ): Promise<void> => {
    const word = words.find((w) => w.id === id);
    if (!word) return;

    const newSentence: PersonalSentence = {
      ...sentence,
      id: generateId(),
      createdAt: Date.now(),
    };

    await updateWord(id, {
      personalSentences: [...word.personalSentences, newSentence],
    });
  };

  const addReviewRecord = async (
    id: string,
    record: ReviewRecord,
    srsUpdates?: {
      nextReviewDate: number;
      interval: number;
      easeFactor: number;
      reviewCount: number;
      lapses: number;
      masteryStatus: MasteryStatus;
    }
  ): Promise<void> => {
    const all = await getAllVocabularyWords();
    const word = all.find((w) => w.id === id);
    if (!word) return;

    const nextHistory = [...word.reviewHistory, record];
    await updateWord(id, {
      lastReviewed: record.date,
      reviewHistory: nextHistory,
      masteryStatus: srsUpdates?.masteryStatus ?? getMasteryStatusFromHistory(nextHistory),
      nextReviewDate: srsUpdates?.nextReviewDate,
      interval: srsUpdates?.interval,
      easeFactor: srsUpdates?.easeFactor,
      reviewCount: srsUpdates?.reviewCount,
      lapses: srsUpdates?.lapses,
    });
  };

  const getWordsByMastery = (status: MasteryStatus): VocabularyWord[] => {
    return words.filter((w) => w.masteryStatus === status);
  };

  const getDueWords = useCallback((): VocabularyWord[] => {
    if (nowTs === 0 || words.length === 0) return [];
    return words.filter((w) => isWordDueForReview(w, nowTs));
  }, [words, nowTs]);

  const searchWords = (query: string): VocabularyWord[] => {
    const lower = query.toLowerCase();
    return words.filter(
      (w) =>
        w.word.toLowerCase().includes(lower) ||
        w.definitions.some((d) => d.definition.toLowerCase().includes(lower))
    );
  };

  const isWordSaved = (word: string): boolean => {
    const norm = word.toLowerCase().trim();
    return words.some((w) => w.word.toLowerCase() === norm);
  };

  const getSavedWord = (word: string): VocabularyWord | undefined => {
    const norm = word.toLowerCase().trim();
    return words.find((w) => w.word.toLowerCase() === norm);
  };

  return {
    words,
    nowTs,
    loading,
    error,
    addWord,
    saveFromDictionaryEntry,
    updateWord,
    removeWord,
    setMasteryStatus,
    addExampleSentence,
    addPersonalSentence,
    addReviewRecord,
    getWordsByMastery,
    getDueWords,
    searchWords,
    isWordSaved,
    getSavedWord,
    refresh: loadWords,
  };
}

function getMasteryStatusFromHistory(history: ReviewRecord[]): MasteryStatus {
  if (history.length === 0) return "discovered";
  const successful = history.filter((r) => r.success).length;
  if (successful <= 1) return "understood";
  if (successful <= 3) return "recalled";
  return "active";
}

export function useVocabularyStats() {
  const [stats, setStats] = useState<{
    totalWords: number;
    understoodWords: number;
    recalledWords: number;
    activeWords: number;
    wordsDueForReview: number;
    currentStreak: number;
    longestStreak: number;
    dailyGoal: number;
    wordsLearnedToday: number;
    reviewHistory: DailyReview[];
  }>({
    totalWords: 0,
    understoodWords: 0,
    recalledWords: 0,
    activeWords: 0,
    wordsDueForReview: 0,
    currentStreak: 0,
    longestStreak: 0,
    dailyGoal: 10,
    wordsLearnedToday: 0,
    reviewHistory: [],
  });
  const [loading, setLoading] = useState(true);

  const loadStats = useCallback(async () => {
    try {
      const [words, settings] = await Promise.all([getAllVocabularyWords(), getSettings()]);
      setStats(computeVocabularyStats(words, settings.dailyGoal || 10));
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStats();
    const handleUpdate = () => {
      loadStats();
    };
    window.addEventListener(VOCAB_UPDATED_EVENT, handleUpdate);
    return () => window.removeEventListener(VOCAB_UPDATED_EVENT, handleUpdate);
  }, [loadStats]);

  return { stats, loading, refresh: loadStats };
}
