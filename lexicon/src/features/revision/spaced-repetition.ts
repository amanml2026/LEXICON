import { SpacedRepetitionCard, MasteryStatus, ReviewRecord } from "@/types";

const INITIAL_EASE_FACTOR = 2.5;
const MIN_EASE_FACTOR = 1.3;
const INITIAL_INTERVAL = 1;
const MAX_INTERVAL = 365;
const LAPSE_INTERVAL = 1;
const EASY_BONUS = 1.3;
const HARD_PENALTY = 0.8;

export interface SM2Result {
  interval: number;
  easeFactor: number;
  dueDate: number;
  reviewCount: number;
  lapses: number;
}

export function calculateSM2(
  card: SpacedRepetitionCard,
  quality: number
): SM2Result {
  let { interval, easeFactor, reviewCount, lapses } = card;
  const now = Date.now();
  
  if (quality < 3) {
    lapses += 1;
    interval = LAPSE_INTERVAL;
    reviewCount = 0;
  } else {
    if (reviewCount === 0) {
      interval = INITIAL_INTERVAL;
    } else if (reviewCount === 1) {
      interval = 6;
    } else {
      interval = Math.round(interval * easeFactor);
    }
    
    if (quality === 5) {
      interval = Math.round(interval * EASY_BONUS);
    } else if (quality === 3) {
      interval = Math.round(interval * HARD_PENALTY);
    }
    
    reviewCount += 1;
  }
  
  interval = Math.min(interval, MAX_INTERVAL);
  interval = Math.max(interval, 1);
  
  easeFactor = Math.max(MIN_EASE_FACTOR, easeFactor + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02)));
  
  const dueDate = now + interval * 24 * 60 * 60 * 1000;
  
  return {
    interval,
    easeFactor,
    dueDate,
    reviewCount,
    lapses,
  };
}

export function createNewCard(wordId: string): SpacedRepetitionCard {
  const now = Date.now();
  return {
    id: `${wordId}-${now}`,
    wordId,
    interval: INITIAL_INTERVAL,
    easeFactor: INITIAL_EASE_FACTOR,
    dueDate: now + INITIAL_INTERVAL * 24 * 60 * 60 * 1000,
    lastReviewed: null,
    reviewCount: 0,
    lapses: 0,
  };
}

export function getMasteryStatus(card: SpacedRepetitionCard): MasteryStatus {
  if (card.reviewCount === 0) return "discovered";
  if (card.reviewCount <= 2) return "understood";
  if (card.reviewCount <= 5 && card.interval <= 14) return "recalled";
  return "active";
}

export function getNextReviewDate(card: SpacedRepetitionCard): Date {
  return new Date(card.dueDate);
}

export function isDue(card: SpacedRepetitionCard): boolean {
  return Date.now() >= card.dueDate;
}

export function getDaysUntilDue(card: SpacedRepetitionCard): number {
  const diff = card.dueDate - Date.now();
  return Math.ceil(diff / (24 * 60 * 60 * 1000));
}

export function calculateRetentionRate(history: ReviewRecord[]): number {
  if (history.length === 0) return 0;
  const correct = history.filter(r => r.success).length;
  return correct / history.length;
}

export function calculateCurrentStreak(history: ReviewRecord[]): number {
  if (history.length === 0) return 0;
  
  const sorted = [...history].sort((a, b) => b.date - a.date);
  let streak = 0;
  let currentDate = new Date();
  currentDate.setHours(0, 0, 0, 0);
  
  for (const record of sorted) {
    const recordDate = new Date(record.date);
    recordDate.setHours(0, 0, 0, 0);
    
    const diffDays = Math.floor((currentDate.getTime() - recordDate.getTime()) / (24 * 60 * 60 * 1000));
    
    if (diffDays === streak) {
      if (record.success) {
        streak++;
      } else {
        break;
      }
    } else if (diffDays > streak) {
      break;
    }
    
    currentDate.setDate(currentDate.getDate() - 1);
  }
  
  return streak;
}

export function calculateLongestStreak(history: ReviewRecord[]): number {
  if (history.length === 0) return 0;
  
  const sorted = [...history].sort((a, b) => a.date - b.date);
  let longest = 0;
  let current = 0;
  let lastDate: Date | null = null;
  
  for (const record of sorted) {
    const recordDate = new Date(record.date);
    recordDate.setHours(0, 0, 0, 0);
    
    if (lastDate) {
      const diffDays = Math.floor((recordDate.getTime() - lastDate.getTime()) / (24 * 60 * 60 * 1000));
      if (diffDays === 1 && record.success) {
        current++;
      } else if (diffDays > 1 || !record.success) {
        longest = Math.max(longest, current);
        current = record.success ? 1 : 0;
      }
    } else if (record.success) {
      current = 1;
    }
    
    lastDate = recordDate;
  }
  
  return Math.max(longest, current);
}