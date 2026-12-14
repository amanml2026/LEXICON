"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { MainLayout } from "@/components/layout/MainLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { useVocabulary } from "@/hooks/useVocabulary";
import { playPronunciation } from "@/lib/pronunciation";
import { capitalize, truncate } from "@/lib/utils";
import { VocabularyWord } from "@/types";

type PracticeMode =
  | "mcq"
  | "matching"
  | "fill-blank"
  | "sentence"
  | "recall";

const FALLBACK_DISTRACTORS = [
  "to move slowly without a clear direction or purpose",
  "a temporary structure built to support heavy materials",
  "relating to ancient customs observed during seasonal festivals",
  "characterized by bright, contrasting colors in visual art",
  "a formal written request submitted to an authority",
];

function fisherYatesShuffle<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function shuffleSeeded<T>(items: T[], seed: number): T[] {
  const copy = [...items];
  let s = (seed + 1) * 2654435761;
  for (let i = copy.length - 1; i > 0; i--) {
    s = (s ^ (s << 13)) >>> 0;
    s = (s ^ (s >>> 17)) >>> 0;
    s = (s ^ (s << 5)) >>> 0;
    const j = s % (i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function getPrimaryDefinition(word: VocabularyWord): string {
  return word.definitions[0]?.definition || "No definition recorded";
}

export default function PracticePage() {
  const { words, loading, addPersonalSentence, addReviewRecord } = useVocabulary();
  const [mode, setMode] = useState<PracticeMode>("mcq");
  const [sessionQueue, setSessionQueue] = useState<string[]>([]);
  const [queueIndex, setQueueIndex] = useState(0);
  const [sessionSalt, setSessionSalt] = useState(1);
  const [lastAskedWordId, setLastAskedWordId] = useState<string | null>(null);
  const [score, setScore] = useState({ correct: 0, total: 0 });

  // MCQ & Fill-in-the-blank & Recall state
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [blankInput, setBlankInput] = useState("");
  const [blankChecked, setBlankChecked] = useState(false);
  const [blankCorrect, setBlankCorrect] = useState(false);
  const [recallRevealed, setRecallRevealed] = useState(false);
  const [recallGraded, setRecallGraded] = useState(false);

  // Sentence construction state
  const [sentenceText, setSentenceText] = useState("");
  const [evalMeaning, setEvalMeaning] = useState(true);
  const [evalGrammar, setEvalGrammar] = useState(true);
  const [evalContext, setEvalContext] = useState(true);
  const [sentenceSavedMsg, setSentenceSavedMsg] = useState<string | null>(null);

  // Matching mode state
  const [matchRound, setMatchRound] = useState(0);
  const [selectedWordId, setSelectedWordId] = useState<string | null>(null);
  const [matchedIds, setMatchedIds] = useState<string[]>([]);
  const [matchFeedback, setMatchFeedback] = useState<string | null>(null);

  const usableWords = useMemo(
    () => words.filter((w) => w.definitions.length > 0),
    [words]
  );

  const usableIdsKey = useMemo(
    () => usableWords.map((w) => w.id).sort().join(","),
    [usableWords]
  );

  const buildFreshQueue = (avoidFirstId: string | null = null) => {
    const ids = fisherYatesShuffle(usableWords.map((w) => w.id));
    if (avoidFirstId && ids.length > 1 && ids[0] === avoidFirstId) {
      const swapIdx = 1 + Math.floor(Math.random() * (ids.length - 1));
      [ids[0], ids[swapIdx]] = [ids[swapIdx], ids[0]];
    }
    setSessionQueue(ids);
    setQueueIndex(0);
    setSessionSalt((s) => s + 1);
  };

  useEffect(() => {
    if (usableWords.length === 0) {
      setSessionQueue([]);
      setQueueIndex(0);
      return;
    }
    const ids = fisherYatesShuffle(usableWords.map((w) => w.id));
    setSessionQueue(ids);
    setQueueIndex(0);
    setSessionSalt((s) => s + 1);
    // Re-initialize only when the set of saved usable word IDs actually changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [usableIdsKey]);

  const roundComplete = sessionQueue.length > 0 && queueIndex >= sessionQueue.length;
  const currentWordId = !roundComplete ? sessionQueue[queueIndex] : null;
  const currentWord = useMemo(
    () => (currentWordId ? usableWords.find((w) => w.id === currentWordId) || null : null),
    [currentWordId, usableWords]
  );

  const mcqOptions = useMemo(() => {
    if (!currentWord) return [];
    const correctDef = getPrimaryDefinition(currentWord);
    const otherDefs = usableWords
      .filter((w) => w.id !== currentWord.id)
      .map((w) => getPrimaryDefinition(w))
      .filter((d) => d !== correctDef);

    const distractors: string[] = [];
    for (const def of shuffleSeeded(otherDefs, queueIndex + sessionSalt * 13)) {
      if (distractors.length < 3 && !distractors.includes(def)) {
        distractors.push(def);
      }
    }
    for (const fallback of shuffleSeeded(FALLBACK_DISTRACTORS, queueIndex + sessionSalt * 7)) {
      if (distractors.length < 3 && fallback !== correctDef && !distractors.includes(fallback)) {
        distractors.push(fallback);
      }
    }
    return shuffleSeeded([correctDef, ...distractors], queueIndex + sessionSalt * 31);
  }, [currentWord, usableWords, queueIndex, sessionSalt]);

  const fillBlankPrompt = useMemo(() => {
    if (!currentWord) return null;
    const example =
      currentWord.exampleSentences[0]?.sentence ||
      currentWord.definitions.find((d) => d.example)?.example;

    if (example) {
      const regex = new RegExp(`\\b${currentWord.word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}[a-z]*\\b`, "gi");
      if (regex.test(example)) {
        return {
          masked: example.replace(regex, "_____"),
          hint: getPrimaryDefinition(currentWord),
          source: "example",
        };
      }
    }

    return {
      masked: `Which saved word means: "${getPrimaryDefinition(currentWord)}"?`,
      hint: `Starts with "${currentWord.word.slice(0, 1).toUpperCase()}" (${currentWord.word.length} letters)`,
      source: "definition",
    };
  }, [currentWord]);

  const matchingSet = useMemo(() => {
    if (usableWords.length < 2) return { left: [] as VocabularyWord[], right: [] as VocabularyWord[] };
    const ordered = sessionQueue
      .map((id) => usableWords.find((w) => w.id === id))
      .filter((w): w is VocabularyWord => Boolean(w));
    const pool = ordered.length >= 2 ? ordered : usableWords;
    const start = (matchRound * 4) % pool.length;
    const picked: VocabularyWord[] = [];
    for (let i = 0; i < Math.min(4, pool.length); i++) {
      picked.push(pool[(start + i) % pool.length]);
    }
    return {
      left: picked,
      right: shuffleSeeded(picked, matchRound + sessionSalt * 17),
    };
  }, [usableWords, sessionQueue, matchRound, sessionSalt]);

  const resetQuestionState = () => {
    setSelectedOption(null);
    setBlankInput("");
    setBlankChecked(false);
    setBlankCorrect(false);
    setRecallRevealed(false);
    setRecallGraded(false);
    setSentenceText("");
    setSentenceSavedMsg(null);
  };

  const handleModeChange = (nextMode: PracticeMode) => {
    setMode(nextMode);
    resetQuestionState();
    setSelectedWordId(null);
    setMatchedIds([]);
    setMatchFeedback(null);
    buildFreshQueue(currentWord?.id || lastAskedWordId);
  };

  const nextQuestion = () => {
    if (currentWord) {
      setLastAskedWordId(currentWord.id);
    }
    setQueueIndex((prev) => prev + 1);
    resetQuestionState();
  };

  const startNextRound = () => {
    resetQuestionState();
    buildFreshQueue(lastAskedWordId);
  };

  const handleSelectMCQ = async (option: string) => {
    if (!currentWord || selectedOption) return;
    setSelectedOption(option);
    const isCorrect = option === getPrimaryDefinition(currentWord);
    setScore((s) => ({
      correct: s.correct + (isCorrect ? 1 : 0),
      total: s.total + 1,
    }));
    await addReviewRecord(currentWord.id, {
      date: Date.now(),
      success: isCorrect,
      interval: currentWord.interval || 1,
      easeFactor: currentWord.easeFactor || 2.5,
    });
  };

  const handleCheckBlank = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentWord || blankChecked) return;
    const guess = blankInput.trim().toLowerCase();
    if (!guess) return;
    const isCorrect = guess === currentWord.word.toLowerCase();
    setBlankChecked(true);
    setBlankCorrect(isCorrect);
    setScore((s) => ({
      correct: s.correct + (isCorrect ? 1 : 0),
      total: s.total + 1,
    }));
    await addReviewRecord(currentWord.id, {
      date: Date.now(),
      success: isCorrect,
      interval: currentWord.interval || 1,
      easeFactor: currentWord.easeFactor || 2.5,
    });
  };

  const handleGradeRecall = async (success: boolean) => {
    if (!currentWord || recallGraded) return;
    setRecallGraded(true);
    setScore((s) => ({
      correct: s.correct + (success ? 1 : 0),
      total: s.total + 1,
    }));
    await addReviewRecord(currentWord.id, {
      date: Date.now(),
      success,
      interval: currentWord.interval || 1,
      easeFactor: currentWord.easeFactor || 2.5,
    });
  };

  const handleSaveSentence = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentWord || !sentenceText.trim()) return;
    await addPersonalSentence(currentWord.id, {
      sentence: sentenceText.trim(),
      selfEvaluation: {
        correctMeaning: evalMeaning,
        correctGrammar: evalGrammar,
        appropriateContext: evalContext,
        naturalUsage: evalMeaning && evalGrammar,
        correctCollocation: evalContext,
      },
    });
    const usesWord = sentenceText.toLowerCase().includes(currentWord.word.toLowerCase());
    setScore((s) => ({
      correct: s.correct + (usesWord && evalMeaning ? 1 : 0),
      total: s.total + 1,
    }));
    setSentenceSavedMsg(
      usesWord
        ? `Saved your sentence using "${currentWord.word}" to your vocabulary record.`
        : `Sentence saved. Note: "${currentWord.word}" was not detected verbatim — check word form.`
    );
  };

  const handleMatchDefinition = (defWordId: string) => {
    if (!selectedWordId || matchedIds.includes(defWordId)) return;
    if (selectedWordId === defWordId) {
      const nextMatched = [...matchedIds, defWordId];
      setMatchedIds(nextMatched);
      setSelectedWordId(null);
      setScore((s) => ({ correct: s.correct + 1, total: s.total + 1 }));
      setMatchFeedback("Correct match!");
    } else {
      setScore((s) => ({ ...s, total: s.total + 1 }));
      setMatchFeedback("Not a match — try a different pair.");
    }
  };

  return (
    <MainLayout>
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Practice</h1>
            <p className="text-muted-foreground mt-1">
              Shuffled exercises across your {usableWords.length} saved{" "}
              {usableWords.length === 1 ? "word" : "words"}.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {mode !== "matching" && sessionQueue.length > 0 && !roundComplete && (
              <Badge variant="secondary" size="lg">
                Word {queueIndex + 1} of {sessionQueue.length}
              </Badge>
            )}
            <Badge variant="outline" size="lg">
              Score: {score.correct}/{score.total}
            </Badge>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: "mcq", label: "Meaning Selection" },
              { id: "matching", label: "Word Matching" },
              { id: "fill-blank", label: "Fill in the Blank" },
              { id: "sentence", label: "Sentence Construction" },
              { id: "recall", label: "Recall Meaning" },
            ] as const
          ).map((item) => (
            <Button
              key={item.id}
              type="button"
              size="sm"
              variant={mode === item.id ? "primary" : "outline"}
              onClick={() => handleModeChange(item.id)}
            >
              {item.label}
            </Button>
          ))}
        </div>

        {loading ? (
          <Card>
            <CardContent className="p-8 text-center text-muted-foreground">
              Loading your vocabulary for practice...
            </CardContent>
          </Card>
        ) : usableWords.length === 0 ? (
          <Card>
            <CardContent className="p-10 text-center space-y-3">
              <p className="text-lg font-medium">No saved words to practice yet</p>
              <p className="text-sm text-muted-foreground max-w-md mx-auto">
                Save words from the Dictionary or My Vocabulary to unlock interactive exercises.
              </p>
              <div className="flex justify-center gap-2">
                <Button asChild>
                  <Link href="/dictionary">Search Dictionary</Link>
                </Button>
                <Button variant="outline" asChild>
                  <Link href="/vocabulary">My Vocabulary</Link>
                </Button>
              </div>
            </CardContent>
          </Card>
        ) : mode !== "matching" && roundComplete ? (
          <Card>
            <CardContent className="p-8 text-center space-y-4">
              <p className="text-xl font-semibold">Round Complete</p>
              {usableWords.length === 1 ? (
                <p className="text-sm text-muted-foreground max-w-md mx-auto">
                  You currently have only 1 word saved in your vocabulary (&ldquo;{usableWords[0].word}&rdquo;). Save more words from the Dictionary for varied practice sessions.
                </p>
              ) : (
                <p className="text-sm text-muted-foreground max-w-md mx-auto">
                  You practiced all {sessionQueue.length} words in this shuffled round without repetition.
                </p>
              )}
              <div className="flex flex-wrap justify-center gap-2">
                <Button onClick={startNextRound}>Start New Shuffled Round</Button>
                <Button variant="outline" asChild>
                  <Link href="/dictionary">Add More Words</Link>
                </Button>
              </div>
            </CardContent>
          </Card>
        ) : mode === "mcq" && currentWord ? (
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="text-lg">Choose the correct meaning</CardTitle>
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
                  Hear Word
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="p-4 bg-muted/50 rounded-lg">
                <p className="text-2xl font-bold">{capitalize(currentWord.word)}</p>
                {currentWord.definitions[0]?.partOfSpeech && (
                  <p className="text-xs text-muted-foreground mt-1">
                    {capitalize(currentWord.definitions[0].partOfSpeech)}
                  </p>
                )}
              </div>

              <div className="space-y-2">
                {mcqOptions.map((option) => {
                  const isCorrect = option === getPrimaryDefinition(currentWord);
                  const isChosen = selectedOption === option;
                  let variantClass = "border hover:bg-accent";
                  if (selectedOption) {
                    if (isCorrect) variantClass = "border-success bg-success/10 text-foreground";
                    else if (isChosen) variantClass = "border-destructive bg-destructive/10 text-foreground";
                  }

                  return (
                    <button
                      key={option}
                      type="button"
                      disabled={Boolean(selectedOption)}
                      onClick={() => handleSelectMCQ(option)}
                      className={`w-full text-left p-3.5 rounded-lg text-sm transition-colors ${variantClass}`}
                    >
                      {option}
                    </button>
                  );
                })}
              </div>

              {selectedOption && (
                <div className="p-4 rounded-lg border bg-muted/30 space-y-2">
                  <p className="font-medium text-sm">
                    {selectedOption === getPrimaryDefinition(currentWord)
                      ? "Correct!"
                      : `Incorrect — "${currentWord.word}" means: ${getPrimaryDefinition(currentWord)}`}
                  </p>
                  {currentWord.exampleSentences[0]?.sentence && (
                    <p className="text-xs text-muted-foreground italic">
                      Example: &ldquo;{currentWord.exampleSentences[0].sentence}&rdquo;
                    </p>
                  )}
                  <Button size="sm" onClick={nextQuestion}>
                    Next Word
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        ) : mode === "matching" ? (
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="text-lg">Match each word to its definition</CardTitle>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setMatchRound((r) => r + 1);
                    setMatchedIds([]);
                    setSelectedWordId(null);
                    setMatchFeedback(null);
                  }}
                >
                  New Set
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              {usableWords.length < 2 ? (
                <p className="text-sm text-muted-foreground">
                  Save at least 2 words in your vocabulary to play Word Matching.
                </p>
              ) : (
                <>
                  <p className="text-xs text-muted-foreground">
                    1. Click a word on the left. 2. Click its matching definition on the right.
                  </p>
                  <div className="grid gap-4 md:grid-cols-2">
                    <div className="space-y-2">
                      {matchingSet.left.map((w) => {
                        const isMatched = matchedIds.includes(w.id);
                        const isSelected = selectedWordId === w.id;
                        return (
                          <button
                            key={w.id}
                            type="button"
                            disabled={isMatched}
                            onClick={() => setSelectedWordId(w.id)}
                            className={`w-full text-left p-3 rounded-lg border text-sm font-medium ${
                              isMatched
                                ? "border-success bg-success/10 opacity-70"
                                : isSelected
                                ? "border-primary bg-primary/10"
                                : "hover:bg-accent"
                            }`}
                          >
                            {capitalize(w.word)}
                          </button>
                        );
                      })}
                    </div>

                    <div className="space-y-2">
                      {matchingSet.right.map((w) => {
                        const isMatched = matchedIds.includes(w.id);
                        return (
                          <button
                            key={w.id}
                            type="button"
                            disabled={isMatched || !selectedWordId}
                            onClick={() => handleMatchDefinition(w.id)}
                            className={`w-full text-left p-3 rounded-lg border text-sm ${
                              isMatched
                                ? "border-success bg-success/10 opacity-70"
                                : "hover:bg-accent"
                            }`}
                          >
                            {truncate(getPrimaryDefinition(w), 110)}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  {matchFeedback && <p className="text-sm text-muted-foreground">{matchFeedback}</p>}
                  {matchedIds.length === matchingSet.left.length && matchingSet.left.length > 0 && (
                    <div className="p-3 rounded-lg bg-success/10 border border-success/20 flex items-center justify-between">
                      <span className="text-sm font-medium text-success">Round complete!</span>
                      <Button
                        size="sm"
                        onClick={() => {
                          setMatchRound((r) => r + 1);
                          setMatchedIds([]);
                          setSelectedWordId(null);
                          setMatchFeedback(null);
                        }}
                      >
                        Next Round
                      </Button>
                    </div>
                  )}
                </>
              )}
            </CardContent>
          </Card>
        ) : mode === "fill-blank" && currentWord && fillBlankPrompt ? (
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Fill in the blank</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="p-4 bg-muted/50 rounded-lg space-y-2">
                <p className="text-base">{fillBlankPrompt.masked}</p>
                <p className="text-xs text-muted-foreground">Hint: {fillBlankPrompt.hint}</p>
              </div>

              <form onSubmit={handleCheckBlank} className="flex gap-2">
                <input
                  type="text"
                  value={blankInput}
                  onChange={(e) => setBlankInput(e.target.value)}
                  disabled={blankChecked}
                  placeholder="Type the matching word..."
                  className="h-10 flex-1 px-3 rounded-lg border bg-background text-sm"
                />
                <Button type="submit" disabled={blankChecked || !blankInput.trim()}>
                  Check
                </Button>
              </form>

              {blankChecked && (
                <div className="p-4 rounded-lg border bg-muted/30 space-y-2">
                  <p className={`text-sm font-medium ${blankCorrect ? "text-success" : "text-destructive"}`}>
                    {blankCorrect
                      ? `Correct! The word is "${currentWord.word}".`
                      : `Not quite. The expected word was "${currentWord.word}".`}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Definition: {getPrimaryDefinition(currentWord)}
                  </p>
                  <Button size="sm" onClick={nextQuestion}>
                    Next Prompt
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        ) : mode === "sentence" && currentWord ? (
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Sentence Construction</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="p-4 bg-muted/50 rounded-lg space-y-1">
                <p className="text-xl font-bold">{capitalize(currentWord.word)}</p>
                <p className="text-sm text-muted-foreground">{getPrimaryDefinition(currentWord)}</p>
              </div>

              <form onSubmit={handleSaveSentence} className="space-y-3">
                <textarea
                  value={sentenceText}
                  onChange={(e) => setSentenceText(e.target.value)}
                  placeholder={`Write a natural sentence using "${currentWord.word}"...`}
                  rows={3}
                  className="w-full p-3 rounded-lg border bg-background text-sm"
                />

                <div className="grid gap-2 sm:grid-cols-3 text-xs">
                  <label className="flex items-center gap-2 p-2 rounded border cursor-pointer">
                    <input
                      type="checkbox"
                      checked={evalMeaning}
                      onChange={(e) => setEvalMeaning(e.target.checked)}
                    />
                    <span>Accurate meaning</span>
                  </label>
                  <label className="flex items-center gap-2 p-2 rounded border cursor-pointer">
                    <input
                      type="checkbox"
                      checked={evalGrammar}
                      onChange={(e) => setEvalGrammar(e.target.checked)}
                    />
                    <span>Correct grammar</span>
                  </label>
                  <label className="flex items-center gap-2 p-2 rounded border cursor-pointer">
                    <input
                      type="checkbox"
                      checked={evalContext}
                      onChange={(e) => setEvalContext(e.target.checked)}
                    />
                    <span>Natural context</span>
                  </label>
                </div>

                <div className="flex items-center gap-2">
                  <Button type="submit" disabled={!sentenceText.trim()}>
                    Save Sentence
                  </Button>
                  <Button type="button" variant="outline" onClick={nextQuestion}>
                    Skip / Next Word
                  </Button>
                </div>
              </form>

              {sentenceSavedMsg && (
                <div className="p-3 rounded-lg bg-success/10 border border-success/20 text-sm">
                  {sentenceSavedMsg}
                </div>
              )}

              {currentWord.personalSentences.length > 0 && (
                <div className="pt-2 border-t space-y-1.5">
                  <p className="text-xs font-medium text-muted-foreground uppercase">
                    Your Previous Sentences for &ldquo;{currentWord.word}&rdquo;
                  </p>
                  {currentWord.personalSentences.slice(-3).map((ps) => (
                    <p key={ps.id} className="text-sm italic text-muted-foreground">
                      &ldquo;{ps.sentence}&rdquo;
                    </p>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        ) : mode === "recall" && currentWord ? (
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Recall the Meaning</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="p-6 bg-muted/40 rounded-lg text-center space-y-2">
                <p className="text-3xl font-bold">{capitalize(currentWord.word)}</p>
                {currentWord.phonetics[0]?.text && (
                  <p className="font-mono text-sm text-muted-foreground">
                    {currentWord.phonetics[0].text}
                  </p>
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
                  Play Audio
                </Button>
              </div>

              {!recallRevealed ? (
                <div className="text-center">
                  <Button onClick={() => setRecallRevealed(true)}>Reveal Meaning</Button>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="p-4 border rounded-lg space-y-2">
                    {currentWord.definitions.slice(0, 3).map((d, i) => (
                      <div key={i} className="text-sm">
                        <span className="font-medium text-muted-foreground">({d.partOfSpeech})</span>{" "}
                        {d.definition}
                      </div>
                    ))}
                  </div>

                  {!recallGraded ? (
                    <div className="flex flex-wrap justify-center gap-3">
                      <Button variant="destructive" onClick={() => handleGradeRecall(false)}>
                        Needs More Review
                      </Button>
                      <Button variant="success" onClick={() => handleGradeRecall(true)}>
                        I Recalled It
                      </Button>
                    </div>
                  ) : (
                    <div className="text-center">
                      <Button onClick={nextQuestion}>Next Word</Button>
                    </div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        ) : null}
      </div>
    </MainLayout>
  );
}
