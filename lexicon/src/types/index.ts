export interface DictionaryEntry {
  word: string;
  phonetics: Phonetic[];
  meanings: Meaning[];
  license: License;
  sourceUrls: string[];
}

export interface Phonetic {
  text?: string;
  audio?: string;
  sourceUrl?: string;
  license?: License;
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

export interface License {
  name: string;
  url: string;
}

export interface WordNetData {
  word: string;
  senses: WordNetSense[];
}

export interface WordNetSense {
  synset: string;
  partOfSpeech: string;
  definition: string;
  examples: string[];
  synonyms: string[];
  antonyms: string[];
  hypernyms: string[];
  hyponyms: string[];
}

export interface TatoebaSentence {
  id: number;
  text: string;
  language: string;
  translations: TatoebaTranslation[];
}

export interface TatoebaTranslation {
  id: number;
  text: string;
  language: string;
}

export interface CachedWord {
  word: string;
  data: DictionaryEntry;
  timestamp: number;
  source: 'freedictionary' | 'wiktionary' | 'wordnet';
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

export type MasteryStatus = 'discovered' | 'understood' | 'recalled' | 'active';

export interface SentenceContext {
  type: 'everyday' | 'informal' | 'professional' | 'academic' | 'research' | 'technical' | 'intellectual' | 'formal' | 'general';
  confidence: number;
}

export interface SearchResult {
  word: string;
  suggestions: string[];
  cached: boolean;
}

export interface LearningSession {
  wordId: string;
  exercises: Exercise[];
  currentExerciseIndex: number;
  score: number;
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
  | 'meaning-recall' 
  | 'multiple-choice' 
  | 'context-recognition' 
  | 'synonym-antonym' 
  | 'sentence-construction';

export interface SpacedRepetitionCard {
  id: string;
  wordId: string;
  interval: number;
  easeFactor: number;
  dueDate: number;
  lastReviewed: number | null;
  reviewCount: number;
  lapses: number;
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
}

export interface DailyReview {
  date: string;
  reviewed: number;
  correct: number;
  incorrect: number;
}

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

export interface AmericanBritishComparison {
  word: string;
  american: {
    spelling: string;
    pronunciation?: string;
    audio?: string;
  };
  british: {
    spelling: string;
    pronunciation?: string;
    audio?: string;
  };
  category: 'spelling' | 'vocabulary' | 'pronunciation' | 'expression';
}

export interface Settings {
  theme: 'light' | 'dark' | 'system';
  defaultAccent: 'american' | 'british';
  dailyGoal: number;
  autoPlayAudio: boolean;
  showIPA: boolean;
  enableSpeechRecognition: boolean;
  offlineMode: boolean;
}

export interface AppState {
  currentView: ViewName;
  searchQuery: string;
  selectedWord: string | null;
  sidebarOpen: boolean;
}

export type ViewName = 
  | 'dashboard' 
  | 'dictionary' 
  | 'word-explorer' 
  | 'practice' 
  | 'pronunciation' 
  | 'reading' 
  | 'writing' 
  | 'vocabulary' 
  | 'revision' 
  | 'progress' 
  | 'settings';