"use client";

import { useState, useEffect, useCallback } from "react";
import { 
  VocabularyWord, 
  MasteryStatus, 
  ExampleSentence, 
  PersonalSentence,
  ReviewRecord 
} from "@/types";
import { 
  addVocabularyWord, 
  getVocabularyWord, 
  getAllVocabularyWords, 
  getVocabularyWordsByMastery,
  getVocabularyWordByWord,
  updateVocabularyWord, 
  deleteVocabularyWord,
  getProgressStats,
  saveProgressStats
} from "@/lib/indexeddb";
import { generateId } from "@/lib/utils";

export function useVocabulary() {
  const [words, setWords] = useState<VocabularyWord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadWords = useCallback(async () => {
    try {
      setLoading(true);
      const data = await getAllVocabularyWords();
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
  }, [loadWords]);

  const addWord = async (word: Omit<VocabularyWord, "id" | "dateAdded" | "lastReviewed" | "reviewHistory">): Promise<VocabularyWord> => {
    const newWord: VocabularyWord = {
      ...word,
      id: generateId(),
      dateAdded: Date.now(),
      lastReviewed: null,
      reviewHistory: [],
    };
    
    await addVocabularyWord(newWord);
    setWords(prev => [newWord, ...prev]);
    await updateProgressStats();
    return newWord;
  };

  const updateWord = async (id: string, updates: Partial<VocabularyWord>): Promise<void> => {
    const word = words.find(w => w.id === id);
    if (!word) return;
    
    const updated = { ...word, ...updates };
    await updateVocabularyWord(updated);
    setWords(prev => prev.map(w => w.id === id ? updated : w));
    await updateProgressStats();
  };

  const removeWord = async (id: string): Promise<void> => {
    await deleteVocabularyWord(id);
    setWords(prev => prev.filter(w => w.id !== id));
    await updateProgressStats();
  };

  const setMasteryStatus = async (id: string, status: MasteryStatus): Promise<void> => {
    await updateWord(id, { masteryStatus: status });
  };

  const addExampleSentence = async (id: string, sentence: Omit<ExampleSentence, "id">): Promise<void> => {
    const word = words.find(w => w.id === id);
    if (!word) return;
    
    const newSentence: ExampleSentence = {
      ...sentence,
      id: generateId(),
    };
    
    await updateWord(id, {
      exampleSentences: [...word.exampleSentences, newSentence],
    });
  };

  const addPersonalSentence = async (id: string, sentence: Omit<PersonalSentence, "id" | "createdAt">): Promise<void> => {
    const word = words.find(w => w.id === id);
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

  const addReviewRecord = async (id: string, record: ReviewRecord): Promise<void> => {
    const word = words.find(w => w.id === id);
    if (!word) return;
    
    await updateWord(id, {
      lastReviewed: record.date,
      reviewHistory: [...word.reviewHistory, record],
      masteryStatus: getMasteryStatusFromHistory([...word.reviewHistory, record]),
    });
  };

  const getWordsByMastery = (status: MasteryStatus): VocabularyWord[] => {
    return words.filter(w => w.masteryStatus === status);
  };

  const getDueWords = (): VocabularyWord[] => {
    const now = Date.now();
    return words.filter(w => {
      if (w.masteryStatus === "active") return false;
      if (!w.lastReviewed) return true;
      
      const intervals: Record<MasteryStatus, number> = {
        discovered: 1,
        understood: 3,
        recalled: 7,
        active: 30,
      };
      
      const interval = intervals[w.masteryStatus] || 1;
      return now - w.lastReviewed >= interval * 24 * 60 * 60 * 1000;
    });
  };

  const searchWords = (query: string): VocabularyWord[] => {
    const lower = query.toLowerCase();
    return words.filter(w => 
      w.word.toLowerCase().includes(lower) ||
      w.definitions.some(d => d.definition.toLowerCase().includes(lower))
    );
  };

  const updateProgressStats = async (): Promise<void> => {
    const stats = await getProgressStats();
    const totalWords = words.length;
    const understoodWords = words.filter(w => w.masteryStatus === "understood" || w.masteryStatus === "recalled" || w.masteryStatus === "active").length;
    const recalledWords = words.filter(w => w.masteryStatus === "recalled" || w.masteryStatus === "active").length;
    const activeWords = words.filter(w => w.masteryStatus === "active").length;
    const wordsDueForReview = getDueWords().length;
    
    await saveProgressStats({
      ...stats,
      totalWords,
      understoodWords,
      recalledWords,
      activeWords,
      wordsDueForReview,
    });
  };

  return {
    words,
    loading,
    error,
    addWord,
    updateWord,
    removeWord,
    setMasteryStatus,
    addExampleSentence,
    addPersonalSentence,
    addReviewRecord,
    getWordsByMastery,
    getDueWords,
    searchWords,
    refresh: loadWords,
  };
}

function getMasteryStatusFromHistory(history: ReviewRecord[]): MasteryStatus {
  if (history.length === 0) return "discovered";
  if (history.length <= 2) return "understood";
  if (history.length <= 5) return "recalled";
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
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadStats = async () => {
      try {
        const data = await getProgressStats();
        setStats(data);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    loadStats();
  }, []);

  return { stats, loading };
}