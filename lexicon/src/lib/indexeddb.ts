import { openDB, DBSchema, IDBPDatabase } from "idb";

interface LexiconDB extends DBSchema {
  vocabulary: {
    key: string;
    value: VocabularyWord;
    indexes: { "by-word": string; "by-date": number; "by-mastery": string; "by-category": string };
  };
  cachedWords: {
    key: string;
    value: CachedWord;
    indexes: { "by-timestamp": number };
  };
  learningSessions: {
    key: string;
    value: LearningSession;
    indexes: { "by-date": number };
  };
  readingTexts: {
    key: string;
    value: ReadingText;
    indexes: { "by-date": number };
  };
  writingExercises: {
    key: string;
    value: WritingExercise;
    indexes: { "by-date": number };
  };
  settings: {
    key: string;
    value: AppSettings & { key: string };
  };
  progress: {
    key: string;
    value: ProgressStats & { key: string };
  };
}

export interface VocabularyWord {
  id: string;
  word: string;
  definitions: VocabularyDefinition[];
  phonetics: Phonetic[];
  synonyms: string[];
  antonyms: string[];
  collocations: string[];
  exampleSentences: ExampleSentence[];
  personalSentences: PersonalSentence[];
  masteryStatus: MasteryStatus;
  dateAdded: number;
  lastReviewed: number | null;
  reviewHistory: ReviewRecord[];
  category?: string;
  isFavorite: boolean;
  notes?: string;
  nextReviewDate?: number;
  interval?: number;
  easeFactor?: number;
  reviewCount?: number;
  lapses?: number;
}

export interface VocabularyDefinition {
  partOfSpeech: string;
  definition: string;
  example?: string;
}

export interface Phonetic {
  text?: string;
  audio?: string;
  sourceUrl?: string;
  license?: License;
}

export interface License {
  name: string;
  url: string;
}

export interface ExampleSentence {
  id: string;
  sentence: string;
  translation?: string;
  source: string;
  context?: SentenceContext;
  highlightedWord?: string;
}

export interface PersonalSentence {
  id: string;
  sentence: string;
  createdAt: number;
  selfEvaluation?: SelfEvaluation;
}

export interface SelfEvaluation {
  correctMeaning: boolean;
  correctGrammar: boolean;
  appropriateContext: boolean;
  naturalUsage: boolean;
  correctCollocation: boolean;
  notes?: string;
}

export interface ReviewRecord {
  date: number;
  success: boolean;
  interval: number;
  easeFactor: number;
}

export type MasteryStatus = "discovered" | "understood" | "recalled" | "active";

export interface SentenceContext {
  type: "everyday" | "informal" | "professional" | "academic" | "research" | "technical" | "intellectual" | "formal" | "general";
  confidence: number;
}

export interface CachedWord {
  word: string;
  data: DictionaryEntry;
  timestamp: number;
  source: "freedictionary" | "wiktionary" | "wordnet";
}

export interface DictionaryEntry {
  word: string;
  phonetics: Phonetic[];
  meanings: Meaning[];
  license: License;
  sourceUrls: string[];
}

export interface Meaning {
  partOfSpeech: string;
  definitions: Definition[];
  synonyms: string[];
  antonyms: string[];
}

export interface Definition {
  definition: string;
  synonyms: string[];
  antonyms: string[];
  example?: string;
  examples?: string[];
}

export interface LearningSession {
  id: string;
  wordId: string;
  exercises: Exercise[];
  currentExerciseIndex: number;
  score: number;
  startedAt: number;
  completedAt?: number;
}

export interface Exercise {
  id: string;
  type: ExerciseType;
  question: string;
  options?: string[];
  correctAnswer: string | string[];
  userAnswer?: string | string[];
  explanation?: string;
  completed: boolean;
}

export type ExerciseType =
  | "meaning-recall"
  | "multiple-choice"
  | "context-recognition"
  | "synonym-antonym"
  | "sentence-construction";

export interface ReadingText {
  id: string;
  title: string;
  content: string;
  createdAt: number;
  words: ReadingWord[];
}

export interface ReadingWord {
  word: string;
  frequency: number;
  inVocabulary: boolean;
  vocabularyId?: string;
}

export interface WritingExercise {
  id: string;
  title: string;
  content: string;
  createdAt: number;
  updatedAt: number;
  analysis?: WritingAnalysis;
}

export interface WritingAnalysis {
  wordCount: number;
  sentenceCount: number;
  avgSentenceLength: number;
  repeatedWords: RepeatedWord[];
  vocabularyDiversity: number;
  spellingIssues: SpellingIssue[];
  grammarPatterns: GrammarPattern[];
}

export interface RepeatedWord {
  word: string;
  count: number;
  positions: number[];
}

export interface SpellingIssue {
  word: string;
  position: number;
  suggestions: string[];
}

export interface GrammarPattern {
  pattern: string;
  count: number;
  examples: string[];
}

export interface AppSettings {
  theme: "light" | "dark" | "system";
  defaultAccent: "american" | "british";
  dailyGoal: number;
  autoPlayAudio: boolean;
  showIPA: boolean;
  enableSpeechRecognition: boolean;
  offlineMode: boolean;
}

export interface ProgressStats {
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
  lastUpdated: number;
}

export interface DailyReview {
  date: string;
  reviewed: number;
  correct: number;
  incorrect: number;
}

let dbPromise: Promise<IDBPDatabase<LexiconDB>> | null = null;

export function getDB(): Promise<IDBPDatabase<LexiconDB>> {
  if (!dbPromise) {
    dbPromise = openDB<LexiconDB>("lexicon-db", 1, {
      upgrade(db) {
        const vocabStore = db.createObjectStore("vocabulary", { keyPath: "id" });
        vocabStore.createIndex("by-word", "word", { unique: false });
        vocabStore.createIndex("by-date", "dateAdded", { unique: false });
        vocabStore.createIndex("by-mastery", "masteryStatus", { unique: false });
        vocabStore.createIndex("by-category", "category", { unique: false });

        const cachedStore = db.createObjectStore("cachedWords", { keyPath: "word" });
        cachedStore.createIndex("by-timestamp", "timestamp", { unique: false });

        const sessionStore = db.createObjectStore("learningSessions", { keyPath: "id" });
        sessionStore.createIndex("by-date", "startedAt", { unique: false });

        const readingStore = db.createObjectStore("readingTexts", { keyPath: "id" });
        readingStore.createIndex("by-date", "createdAt", { unique: false });

        const writingStore = db.createObjectStore("writingExercises", { keyPath: "id" });
        writingStore.createIndex("by-date", "createdAt", { unique: false });

        db.createObjectStore("settings", { keyPath: "key" });
        db.createObjectStore("progress", { keyPath: "key" });
      },
    });
  }
  return dbPromise;
}

export async function addVocabularyWord(word: VocabularyWord): Promise<void> {
  const db = await getDB();
  await db.put("vocabulary", word);
}

export async function getVocabularyWord(id: string): Promise<VocabularyWord | undefined> {
  const db = await getDB();
  return db.get("vocabulary", id);
}

export async function getVocabularyWordByWord(word: string): Promise<VocabularyWord | undefined> {
  const db = await getDB();
  const results = await db.getAllFromIndex("vocabulary", "by-word", word);
  return results[0];
}

export async function getAllVocabularyWords(): Promise<VocabularyWord[]> {
  const db = await getDB();
  return db.getAll("vocabulary");
}

export async function getVocabularyWordsByMastery(status: MasteryStatus): Promise<VocabularyWord[]> {
  const db = await getDB();
  return db.getAllFromIndex("vocabulary", "by-mastery", status);
}

export async function getVocabularyWordsByCategory(category: string): Promise<VocabularyWord[]> {
  const db = await getDB();
  return db.getAllFromIndex("vocabulary", "by-category", category);
}

export async function updateVocabularyWord(word: VocabularyWord): Promise<void> {
  const db = await getDB();
  await db.put("vocabulary", word);
}

export async function deleteVocabularyWord(id: string): Promise<void> {
  const db = await getDB();
  await db.delete("vocabulary", id);
}

export async function cacheWord(word: CachedWord): Promise<void> {
  const db = await getDB();
  await db.put("cachedWords", word);
}

export async function getCachedWord(word: string): Promise<CachedWord | undefined> {
  const db = await getDB();
  return db.get("cachedWords", word);
}

export async function getCachedWords(limit = 100): Promise<CachedWord[]> {
  const db = await getDB();
  return db.getAllFromIndex("cachedWords", "by-timestamp", undefined, limit);
}

export async function saveLearningSession(session: LearningSession): Promise<void> {
  const db = await getDB();
  await db.put("learningSessions", session);
}

export async function getLearningSessions(limit = 50): Promise<LearningSession[]> {
  const db = await getDB();
  return db.getAllFromIndex("learningSessions", "by-date", undefined, limit);
}

export async function saveReadingText(text: ReadingText): Promise<void> {
  const db = await getDB();
  await db.put("readingTexts", text);
}

export async function getReadingTexts(limit = 50): Promise<ReadingText[]> {
  const db = await getDB();
  return db.getAllFromIndex("readingTexts", "by-date", undefined, limit);
}

export async function saveWritingExercise(exercise: WritingExercise): Promise<void> {
  const db = await getDB();
  await db.put("writingExercises", exercise);
}

export async function getWritingExercises(limit = 50): Promise<WritingExercise[]> {
  const db = await getDB();
  return db.getAllFromIndex("writingExercises", "by-date", undefined, limit);
}

export async function getSettings(): Promise<AppSettings> {
  const db = await getDB();
  const settings = await db.get("settings", "user-settings");
  return settings || {
    theme: "system",
    defaultAccent: "american",
    dailyGoal: 10,
    autoPlayAudio: false,
    showIPA: true,
    enableSpeechRecognition: true,
    offlineMode: false,
  };
}

export async function saveSettings(settings: AppSettings): Promise<void> {
  const db = await getDB();
  await db.put("settings", { key: "user-settings", ...settings });
}

export async function getProgressStats(): Promise<ProgressStats> {
  const db = await getDB();
  const stats = await db.get("progress", "user-progress");
  return stats || {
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
    lastUpdated: Date.now(),
  };
}

export async function saveProgressStats(stats: ProgressStats): Promise<void> {
  const db = await getDB();
  await db.put("progress", { key: "user-progress", ...stats });
}

export async function clearAllData(): Promise<void> {
  const db = await getDB();
  const tx = db.transaction(["vocabulary", "cachedWords", "learningSessions", "readingTexts", "writingExercises"], "readwrite");
  await Promise.all([
    tx.objectStore("vocabulary").clear(),
    tx.objectStore("cachedWords").clear(),
    tx.objectStore("learningSessions").clear(),
    tx.objectStore("readingTexts").clear(),
    tx.objectStore("writingExercises").clear(),
  ]);
  await tx.done;
}