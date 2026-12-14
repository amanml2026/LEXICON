"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams, useRouter } from "next/navigation";
import { MainLayout } from "@/components/layout/MainLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Separator } from "@/components/ui/Separator";
import { useWordExplorer } from "@/hooks/useDictionary";
import { useVocabulary } from "@/hooks/useVocabulary";
import { getAudioUrl, getIPA } from "@/features/dictionary/api";
import { playPronunciation, AccentType } from "@/lib/pronunciation";
import {
  buildIllustrativePatterns,
  buildSimpleExplanation,
  classifySentenceContext,
  CONTEXT_CATEGORY_LABELS,
  extractCollocationsFromEntry,
  getDefinitionExamples,
  PriorityContextCategory,
} from "@/lib/word-helpers";
import { capitalize } from "@/lib/utils";

const SAMPLE_EXPLORE_WORDS = ["eloquent", "pragmatic", "ubiquitous", "resilient", "concise", "paradigm"];
const CONTEXT_CATEGORIES: PriorityContextCategory[] = [
  "everyday",
  "professional",
  "academic",
  "research",
  "technical",
];

function WordExplorerContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const wordParam = searchParams.get("word")?.trim() || "";

  const [lookupInput, setLookupInput] = useState(wordParam);
  const [speechNotice, setSpeechNotice] = useState<string | null>(null);
  const [newSentence, setNewSentence] = useState("");
  const [newSentenceContext, setNewSentenceContext] = useState<PriorityContextCategory>("everyday");
  const [saving, setSaving] = useState(false);

  const { entry, loading, error, fromCache } = useWordExplorer(wordParam || null);
  const { words, getSavedWord, saveFromDictionaryEntry, addExampleSentence, setMasteryStatus, removeWord } =
    useVocabulary();

  const savedWord = wordParam ? getSavedWord(wordParam) : undefined;

  const handleExploreSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = lookupInput.trim();
    if (!cleaned) return;
    router.push(`/word-explorer?word=${encodeURIComponent(cleaned)}`);
  };

  const handlePlay = async (accent: AccentType) => {
    if (!entry && !savedWord) return;
    const targetWord = entry?.word || savedWord?.word || wordParam;
    const audioUrl = entry ? getAudioUrl(entry, accent) : null;
    const outcome = await playPronunciation(targetWord, accent, audioUrl);
    setSpeechNotice(outcome.message || null);
  };

  const handleSaveWord = async () => {
    if (!entry) return;
    setSaving(true);
    try {
      await saveFromDictionaryEntry(entry);
    } finally {
      setSaving(false);
    }
  };

  const handleAddContextualSentence = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSentence.trim()) return;
    let target = savedWord;
    if (!target && entry) {
      target = await saveFromDictionaryEntry(entry);
    }
    if (!target) return;

    await addExampleSentence(target.id, {
      sentence: newSentence.trim(),
      source: "Personal Context Note",
      context: { type: newSentenceContext, confidence: 1 },
      highlightedWord: target.word,
    });
    setNewSentence("");
  };

  if (!wordParam) {
    return (
      <div className="max-w-4xl mx-auto space-y-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Word Explorer</h1>
          <p className="text-muted-foreground mt-1">
            Study a word in depth: pronunciation, plain-language meaning, collocations, and contextual usage.
          </p>
        </div>

        <Card>
          <CardContent className="p-6 space-y-5">
            <form onSubmit={handleExploreSubmit} className="flex flex-col sm:flex-row gap-3">
              <input
                type="search"
                value={lookupInput}
                onChange={(e) => setLookupInput(e.target.value)}
                placeholder="Enter a word to explore deeply..."
                className="h-11 flex-1 px-4 bg-muted rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary focus:bg-background"
              />
              <Button type="submit">Explore Word</Button>
            </form>

            {words.length > 0 && (
              <div>
                <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground mb-2">
                  From Your Vocabulary
                </p>
                <div className="flex flex-wrap gap-2">
                  {words.slice(0, 12).map((w) => (
                    <Button key={w.id} variant="outline" size="sm" asChild>
                      <Link href={`/word-explorer?word=${encodeURIComponent(w.word)}`}>{w.word}</Link>
                    </Button>
                  ))}
                </div>
              </div>
            )}

            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground mb-2">
                Suggested Words
              </p>
              <div className="flex flex-wrap gap-2">
                {SAMPLE_EXPLORE_WORDS.map((w) => (
                  <Button key={w} variant="secondary" size="sm" asChild>
                    <Link href={`/word-explorer?word=${encodeURIComponent(w)}`}>{w}</Link>
                  </Button>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  const displayWord = entry?.word || savedWord?.word || wordParam;
  const meanings = entry?.meanings || [];
  const partsOfSpeech = Array.from(
    new Set([
      ...meanings.map((m) => m.partOfSpeech),
      ...(savedWord?.definitions.map((d) => d.partOfSpeech) || []),
    ])
  );

  const synonyms = Array.from(
    new Set([
      ...meanings.flatMap((m) => [...m.synonyms, ...m.definitions.flatMap((d) => d.synonyms)]),
      ...(savedWord?.synonyms || []),
    ])
  ).slice(0, 18);

  const antonyms = Array.from(
    new Set([
      ...meanings.flatMap((m) => [...m.antonyms, ...m.definitions.flatMap((d) => d.antonyms)]),
      ...(savedWord?.antonyms || []),
    ])
  ).slice(0, 18);

  const collocations = Array.from(
    new Set([
      ...(entry ? extractCollocationsFromEntry(entry) : []),
      ...(savedWord?.collocations || []),
    ])
  );

  const dictionaryExamples = meanings.flatMap((m) =>
    m.definitions.flatMap((d) =>
      getDefinitionExamples(d).map((ex) => ({
        sentence: ex,
        category: classifySentenceContext(ex).type as PriorityContextCategory,
        source: "Dictionary",
      }))
    )
  );

  const savedExamples = (savedWord?.exampleSentences || []).map((ex) => ({
    sentence: ex.sentence,
    category: (CONTEXT_CATEGORIES.includes(ex.context?.type as PriorityContextCategory)
      ? ex.context?.type
      : classifySentenceContext(ex.sentence).type) as PriorityContextCategory,
    source: ex.source,
  }));

  const allExamples = [...savedExamples, ...dictionaryExamples].filter(
    (item, index, arr) => arr.findIndex((x) => x.sentence === item.sentence) === index
  );

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <form onSubmit={handleExploreSubmit} className="flex gap-2 flex-1 max-w-md">
          <input
            type="search"
            value={lookupInput}
            onChange={(e) => setLookupInput(e.target.value)}
            placeholder="Explore another word..."
            className="h-10 flex-1 px-3 bg-muted rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary focus:bg-background"
          />
          <Button type="submit" size="sm">
            Go
          </Button>
        </form>
        <Button variant="ghost" size="sm" asChild>
          <Link href="/vocabulary">Back to My Vocabulary</Link>
        </Button>
      </div>

      {loading && (
        <Card>
          <CardContent className="p-8 text-center text-muted-foreground">
            Loading word details for &ldquo;{wordParam}&rdquo;...
          </CardContent>
        </Card>
      )}

      {error && !savedWord && !loading && (
        <Card>
          <CardContent className="p-6 space-y-3">
            <p className="text-destructive font-medium">{error}</p>
            <Button variant="outline" size="sm" asChild>
              <Link href={`/dictionary?q=${encodeURIComponent(wordParam)}`}>Try Dictionary Search</Link>
            </Button>
          </CardContent>
        </Card>
      )}

      {(entry || savedWord) && !loading && (
        <>
          <Card>
            <CardContent className="p-6 space-y-4">
              <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                <div className="space-y-2">
                  <div className="flex items-center gap-3 flex-wrap">
                    <h1 className="text-3xl font-bold tracking-tight">{capitalize(displayWord)}</h1>
                    {partsOfSpeech.map((pos) => (
                      <Badge key={pos} variant="outline" size="sm">
                        {capitalize(pos)}
                      </Badge>
                    ))}
                    {fromCache && <Badge variant="secondary" size="sm">Offline Cache</Badge>}
                    {savedWord && (
                      <Badge variant="success" size="sm">
                        Mastery: {capitalize(savedWord.masteryStatus)}
                      </Badge>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-4 text-sm">
                    <div>
                      <span className="text-muted-foreground">US: </span>
                      <span className="font-mono">
                        {(entry && getIPA(entry, "american")) ||
                          savedWord?.phonetics.find((p) => p.text)?.text ||
                          "IPA unavailable"}
                      </span>
                    </div>
                    <div>
                      <span className="text-muted-foreground">UK: </span>
                      <span className="font-mono">
                        {(entry && getIPA(entry, "british")) ||
                          savedWord?.phonetics.find((p) => p.text)?.text ||
                          "IPA unavailable"}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <Button type="button" variant="outline" size="sm" onClick={() => handlePlay("american")}>
                      Play American (US)
                    </Button>
                    <Button type="button" variant="outline" size="sm" onClick={() => handlePlay("british")}>
                      Play British (UK)
                    </Button>
                  </div>
                  {speechNotice && <p className="text-xs text-muted-foreground">{speechNotice}</p>}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {!savedWord ? (
                    <Button onClick={handleSaveWord} disabled={saving}>
                      {saving ? "Saving..." : "Save to Vocabulary"}
                    </Button>
                  ) : (
                    <>
                      {savedWord.masteryStatus !== "active" && (
                        <Button
                          variant="success"
                          size="sm"
                          onClick={() => setMasteryStatus(savedWord.id, "active")}
                        >
                          Mark as Learned
                        </Button>
                      )}
                      <Button variant="outline" size="sm" asChild>
                        <Link href="/revision">Review in SRS</Link>
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => removeWord(savedWord.id)}
                        className="text-destructive"
                      >
                        Remove
                      </Button>
                    </>
                  )}
                </div>
              </div>

              {allExamples.length === 0 && (
                <div className="p-4 rounded-lg border border-dashed space-y-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-medium">Illustrative Usage Patterns</span>
                    <Badge variant="outline" size="sm">
                      App-generated (not a dictionary quotation)
                    </Badge>
                  </div>
                  {buildIllustrativePatterns(displayWord, partsOfSpeech[0] || "noun").map((pat, idx) => (
                    <p key={idx} className="text-sm text-muted-foreground">
                      <span className="font-medium text-foreground">
                        [{CONTEXT_CATEGORY_LABELS[pat.context].title}]
                      </span>{" "}
                      <span className="italic">&ldquo;{pat.sentence}&rdquo;</span>
                    </p>
                  ))}
                </div>
              )}

              <Separator />

              <div>
                <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                  Simple Explanation
                </h2>
                <p className="text-base text-foreground">
                  {entry
                    ? buildSimpleExplanation(entry)
                    : savedWord?.definitions[0]
                    ? `Used as a ${savedWord.definitions[0].partOfSpeech}, "${savedWord.word}" means ${savedWord.definitions[0].definition}`
                    : "No plain-language summary available."}
                </p>
              </div>
            </CardContent>
          </Card>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Definitions</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {meanings.length > 0 ? (
                  meanings.map((meaning, idx) => (
                    <div key={idx} className="space-y-2">
                      <Badge variant="outline" size="sm">
                        {capitalize(meaning.partOfSpeech)}
                      </Badge>
                      <ol className="list-decimal pl-5 space-y-2 text-sm">
                        {meaning.definitions.map((d, dIdx) => (
                          <li key={dIdx}>
                            <p>{d.definition}</p>
                            {d.example && (
                              <p className="text-muted-foreground italic mt-0.5">&ldquo;{d.example}&rdquo;</p>
                            )}
                          </li>
                        ))}
                      </ol>
                    </div>
                  ))
                ) : savedWord && savedWord.definitions.length > 0 ? (
                  <ol className="list-decimal pl-5 space-y-2 text-sm">
                    {savedWord.definitions.map((d, idx) => (
                      <li key={idx}>
                        <span className="font-medium">({d.partOfSpeech})</span> {d.definition}
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p className="text-sm text-muted-foreground">No definitions available.</p>
                )}
              </CardContent>
            </Card>

            <div className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Synonyms & Antonyms</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div>
                    <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground mb-2">
                      Synonyms
                    </p>
                    {synonyms.length > 0 ? (
                      <div className="flex flex-wrap gap-1.5">
                        {synonyms.map((s) => (
                          <Badge key={s} variant="secondary" size="sm" asChild>
                            <Link href={`/word-explorer?word=${encodeURIComponent(s)}`}>{s}</Link>
                          </Badge>
                        ))}
                      </div>
                    ) : (
                      <p className="text-sm text-muted-foreground">No synonyms listed in dictionary data.</p>
                    )}
                  </div>
                  {allExamples.length === 0 && (
                <div className="p-4 rounded-lg border border-dashed space-y-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-medium">Illustrative Usage Patterns</span>
                    <Badge variant="outline" size="sm">
                      App-generated (not a dictionary quotation)
                    </Badge>
                  </div>
                  {buildIllustrativePatterns(displayWord, partsOfSpeech[0] || "noun").map((pat, idx) => (
                    <p key={idx} className="text-sm text-muted-foreground">
                      <span className="font-medium text-foreground">
                        [{CONTEXT_CATEGORY_LABELS[pat.context].title}]
                      </span>{" "}
                      <span className="italic">&ldquo;{pat.sentence}&rdquo;</span>
                    </p>
                  ))}
                </div>
              )}

              <Separator />
                  <div>
                    <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground mb-2">
                      Antonyms
                    </p>
                    {antonyms.length > 0 ? (
                      <div className="flex flex-wrap gap-1.5">
                        {antonyms.map((a) => (
                          <Badge key={a} variant="destructive" size="sm" asChild>
                            <Link href={`/word-explorer?word=${encodeURIComponent(a)}`}>{a}</Link>
                          </Badge>
                        ))}
                      </div>
                    ) : (
                      <p className="text-sm text-muted-foreground">No antonyms listed in dictionary data.</p>
                    )}
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Common Phrases & Collocations</CardTitle>
                </CardHeader>
                <CardContent>
                  {collocations.length > 0 ? (
                    <div className="flex flex-wrap gap-2">
                      {collocations.map((col) => (
                        <Badge key={col} variant="outline" size="md">
                          {col}
                        </Badge>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-muted-foreground">
                      No collocations could be extracted from the available dictionary examples for this word.
                    </p>
                  )}
                </CardContent>
              </Card>
            </div>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Contextual Usage</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid gap-4 md:grid-cols-2">
                {CONTEXT_CATEGORIES.map((category) => {
                  const meta = CONTEXT_CATEGORY_LABELS[category];
                  const matching = allExamples.filter((ex) => ex.category === category);
                  return (
                    <div key={category} className="p-4 rounded-lg border bg-muted/20 space-y-2">
                      <div>
                        <h3 className="font-medium text-sm">{meta.title}</h3>
                        <p className="text-xs text-muted-foreground">{meta.description}</p>
                      </div>
                      {matching.length > 0 ? (
                        <ul className="space-y-1.5 text-sm">
                          {matching.map((ex, i) => (
                            <li key={i} className="border-l-2 border-primary/40 pl-2.5 space-y-0.5">
                              <p className="italic">&ldquo;{ex.sentence}&rdquo;</p>
                              <span className="text-[11px] text-muted-foreground">{ex.source}</span>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="text-xs text-muted-foreground italic">
                          No {meta.title.toLowerCase()} example available yet.
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>

              {allExamples.length === 0 && (
                <div className="p-4 rounded-lg border border-dashed space-y-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-medium">Illustrative Usage Patterns</span>
                    <Badge variant="outline" size="sm">
                      App-generated (not a dictionary quotation)
                    </Badge>
                  </div>
                  {buildIllustrativePatterns(displayWord, partsOfSpeech[0] || "noun").map((pat, idx) => (
                    <p key={idx} className="text-sm text-muted-foreground">
                      <span className="font-medium text-foreground">
                        [{CONTEXT_CATEGORY_LABELS[pat.context].title}]
                      </span>{" "}
                      <span className="italic">&ldquo;{pat.sentence}&rdquo;</span>
                    </p>
                  ))}
                </div>
              )}

              <Separator />

              <form onSubmit={handleAddContextualSentence} className="space-y-3">
                <h3 className="text-sm font-semibold">Add Your Own Contextual Sentence</h3>
                <div className="flex flex-col sm:flex-row gap-2">
                  <select
                    value={newSentenceContext}
                    onChange={(e) => setNewSentenceContext(e.target.value as PriorityContextCategory)}
                    className="h-10 px-3 rounded-lg border bg-background text-sm"
                  >
                    {CONTEXT_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {CONTEXT_CATEGORY_LABELS[cat].title}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={newSentence}
                    onChange={(e) => setNewSentence(e.target.value)}
                    placeholder={`Write a sentence using "${displayWord}"...`}
                    className="h-10 flex-1 px-3 rounded-lg border bg-background text-sm"
                  />
                  <Button type="submit" disabled={!newSentence.trim()}>
                    Save Example
                  </Button>
                </div>
                {!savedWord && (
                  <p className="text-xs text-muted-foreground">
                    Saving a sentence will also add &ldquo;{displayWord}&rdquo; to your vocabulary library.
                  </p>
                )}
              </form>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}

export default function WordExplorerPage() {
  return (
    <MainLayout>
      <Suspense fallback={<div className="p-8 text-center text-muted-foreground">Loading Word Explorer...</div>}>
        <WordExplorerContent />
      </Suspense>
    </MainLayout>
  );
}
