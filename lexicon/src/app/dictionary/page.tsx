"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams, useRouter } from "next/navigation";
import { MainLayout } from "@/components/layout/MainLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/Tabs";
import { DictionarySearchInput } from "@/components/dictionary/DictionarySearchInput";
import { useDictionary } from "@/hooks/useDictionary";
import { useVocabulary } from "@/hooks/useVocabulary";
import { getAudioUrl, getIPA } from "@/features/dictionary/api";
import { getSettings } from "@/lib/indexeddb";
import {
  playPronunciation,
  waitForVoices,
  AccentType,
  VoiceAvailability,
} from "@/lib/pronunciation";
import {
  buildIllustrativePatterns,
  classifySentenceContext,
  CONTEXT_CATEGORY_LABELS,
  getDefinitionExamples,
  PriorityContextCategory,
} from "@/lib/word-helpers";
import { capitalize } from "@/lib/utils";

const partOfSpeechLabels: Record<string, string> = {
  noun: "Noun",
  verb: "Verb",
  adjective: "Adjective",
  adverb: "Adverb",
  pronoun: "Pronoun",
  preposition: "Preposition",
  conjunction: "Conjunction",
  interjection: "Interjection",
  article: "Article",
  numeral: "Numeral",
  determiner: "Determiner",
};

function DictionaryContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const urlQuery = searchParams.get("q") || "";

  const {
    query,
    setQuery,
    result,
    loading,
    error,
    suggestions,
    recentSearches,
    cached,
    search,
    clearSearch,
    selectSuggestion,
  } = useDictionary();

  const { words, isWordSaved, getSavedWord, saveFromDictionaryEntry, removeWord } = useVocabulary();

  const [activeTab, setActiveTab] = useState("definitions");
  const [preferredAccent, setPreferredAccent] = useState<AccentType>("american");
  const [speechNotice, setSpeechNotice] = useState<string | null>(null);
  const [playingAccent, setPlayingAccent] = useState<AccentType | null>(null);
  const [saving, setSaving] = useState(false);
  const [voiceInfo, setVoiceInfo] = useState<VoiceAvailability | null>(null);

  useEffect(() => {
    getSettings()
      .then((s) => setPreferredAccent(s.defaultAccent))
      .catch(() => {});
    waitForVoices().then(setVoiceInfo).catch(() => {});
  }, []);

  useEffect(() => {
    if (urlQuery && urlQuery.trim().toLowerCase() !== result?.word?.toLowerCase()) {
      setQuery(urlQuery);
      search(urlQuery);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [urlQuery]);

  const handleSearchTrigger = (word: string) => {
    const trimmed = word.trim();
    if (!trimmed) {
      search("");
      return;
    }
    setSpeechNotice(null);
    router.replace(`/dictionary?q=${encodeURIComponent(trimmed)}`);
    search(trimmed);
  };

  const handlePlayAccent = async (accent: AccentType) => {
    if (!result) return;
    setPlayingAccent(accent);
    setSpeechNotice(null);
    const audioUrl = getAudioUrl(result, accent);
    const outcome = await playPronunciation(result.word, accent, audioUrl);
    if (outcome.message) {
      setSpeechNotice(outcome.message);
    }
    setPlayingAccent(null);
  };

  const handleToggleSave = async () => {
    if (!result) return;
    setSaving(true);
    try {
      const existing = getSavedWord(result.word);
      if (existing) {
        await removeWord(existing.id);
      } else {
        await saveFromDictionaryEntry(result);
      }
    } finally {
      setSaving(false);
    }
  };

  const savedWordStrings = useMemo(() => words.map((w) => w.word), [words]);
  const saved = result ? isWordSaved(result.word) : false;

  const uniqueSynonyms = result
    ? Array.from(
        new Set(
          result.meanings.flatMap((m) => [
            ...m.synonyms,
            ...m.definitions.flatMap((d) => d.synonyms),
          ])
        )
      ).slice(0, 24)
    : [];

  const uniqueAntonyms = result
    ? Array.from(
        new Set(
          result.meanings.flatMap((m) => [
            ...m.antonyms,
            ...m.definitions.flatMap((d) => d.antonyms),
          ])
        )
      ).slice(0, 24)
    : [];

  const allExamples = useMemo(() => {
    if (!result) return [];
    const seen = new Set<string>();
    const list: Array<{
      partOfSpeech: string;
      example: string;
      definition: string;
      contextType: PriorityContextCategory;
    }> = [];

    for (const meaning of result.meanings) {
      for (const def of meaning.definitions) {
        for (const ex of getDefinitionExamples(def)) {
          if (!seen.has(ex)) {
            seen.add(ex);
            list.push({
              partOfSpeech: meaning.partOfSpeech,
              example: ex,
              definition: def.definition,
              contextType: classifySentenceContext(ex).type as PriorityContextCategory,
            });
          }
        }
      }
    }
    return list;
  }, [result]);

  const illustrativePatterns = useMemo(() => {
    if (!result || allExamples.length > 0) return [];
    const pos = result.meanings[0]?.partOfSpeech || "noun";
    return buildIllustrativePatterns(result.word, pos);
  }, [result, allExamples.length]);

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Dictionary</h1>
        <p className="text-muted-foreground mt-1">
          Search with live autocomplete, spelling suggestions, examples, and US/UK pronunciation.
        </p>
      </div>

      <Card>
        <CardContent className="p-5">
          <DictionarySearchInput
            value={query}
            onChange={setQuery}
            onSearch={handleSearchTrigger}
            onClear={() => {
              clearSearch();
              router.replace("/dictionary");
            }}
            loading={loading}
            savedWords={savedWordStrings}
            recentSearches={recentSearches}
          />

          {recentSearches.length > 0 && (
            <div className="mt-4 flex items-center flex-wrap gap-2">
              <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider mr-1">
                Recent:
              </span>
              {recentSearches.slice(0, 8).map((word) => (
                <Button
                  key={word}
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    router.replace(`/dictionary?q=${encodeURIComponent(word)}`);
                    selectSuggestion(word);
                  }}
                  className="h-7 text-xs"
                >
                  {word}
                </Button>
              ))}
            </div>
          )}

          {suggestions.length > 0 && (
            <div className="mt-4 p-3 bg-info/10 border border-info/20 rounded-lg">
              <p className="text-sm font-medium text-info mb-2">Did you mean?</p>
              <div className="flex flex-wrap gap-2">
                {suggestions.map((suggestion) => (
                  <Button
                    key={suggestion}
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      router.replace(`/dictionary?q=${encodeURIComponent(suggestion)}`);
                      selectSuggestion(suggestion);
                    }}
                  >
                    {suggestion}
                  </Button>
                ))}
              </div>
            </div>
          )}

          {error && (
            <div className="mt-4 p-3 bg-destructive/10 border border-destructive/20 rounded-lg text-sm text-destructive">
              {error}
            </div>
          )}
        </CardContent>
      </Card>

      {!result && !loading && !error && (
        <div className="grid gap-4 md:grid-cols-3">
          <Card>
            <CardContent className="p-5">
              <h3 className="font-semibold mb-1">Smart Autocomplete</h3>
              <p className="text-sm text-muted-foreground">
                Type partial words or near-spellings like &ldquo;eloqent&rdquo; to see instant suggestions.
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-5">
              <h3 className="font-semibold mb-1">US & UK Pronunciation</h3>
              <p className="text-sm text-muted-foreground">
                Plays dictionary audio when available and automatically falls back to browser speech synthesis.
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-5">
              <h3 className="font-semibold mb-1">Offline Vocabulary Cache</h3>
              <p className="text-sm text-muted-foreground">
                Looked-up and saved words are stored locally in IndexedDB for offline access.
              </p>
            </CardContent>
          </Card>
        </div>
      )}

      {loading && (
        <Card>
          <CardContent className="p-8 text-center text-muted-foreground">
            Looking up &ldquo;{query}&rdquo;...
          </CardContent>
        </Card>
      )}

      {result && !loading && (
        <div className="space-y-6">
          <Card>
            <CardContent className="p-6">
              <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                <div className="space-y-2.5">
                  <div className="flex items-center gap-3 flex-wrap">
                    <h2 className="text-3xl font-bold tracking-tight">{capitalize(result.word)}</h2>
                    {cached && <Badge variant="secondary" size="sm">Cached / Offline</Badge>}
                    {saved && <Badge variant="success" size="sm">In My Vocabulary</Badge>}
                  </div>

                  <div className="flex items-center gap-3 flex-wrap text-sm text-muted-foreground">
                    <span>
                      US IPA:{" "}
                      <span className="font-mono text-foreground">
                        {getIPA(result, "american") || "Unavailable"}
                      </span>
                    </span>
                    <span>·</span>
                    <span>
                      UK IPA:{" "}
                      <span className="font-mono text-foreground">
                        {getIPA(result, "british") || "Unavailable"}
                      </span>
                    </span>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap pt-1">
                    <select
                      value={preferredAccent}
                      onChange={(e) => setPreferredAccent(e.target.value as AccentType)}
                      aria-label="Preferred accent"
                      className="h-8 px-2.5 rounded-md border bg-background text-xs font-medium"
                    >
                      <option value="american">Preferred: American (US)</option>
                      <option value="british">Preferred: British (UK)</option>
                    </select>
                    <Button
                      type="button"
                      variant="primary"
                      size="sm"
                      onClick={() => handlePlayAccent(preferredAccent)}
                    >
                      {playingAccent === preferredAccent
                        ? "Playing..."
                        : `Pronounce (${preferredAccent === "american" ? "US" : "UK"})`}
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => handlePlayAccent("american")}
                    >
                      US
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => handlePlayAccent("british")}
                    >
                      UK
                    </Button>
                  </div>

                  {speechNotice && (
                    <p className="text-xs text-muted-foreground pt-1">{speechNotice}</p>
                  )}
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  <Button
                    type="button"
                    variant={saved ? "secondary" : "primary"}
                    onClick={handleToggleSave}
                    disabled={saving}
                  >
                    {saved ? "Saved (Remove)" : "Save to Vocabulary"}
                  </Button>
                  <Button variant="outline" asChild>
                    <Link href={`/word-explorer?word=${encodeURIComponent(result.word)}`}>
                      Word Explorer
                    </Link>
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>

          <Tabs value={activeTab} onValueChange={setActiveTab}>
            <TabsList className="w-full justify-start overflow-x-auto">
              <TabsTrigger value="definitions">Definitions ({result.meanings.length})</TabsTrigger>
              <TabsTrigger value="phonetics">Pronunciation</TabsTrigger>
              <TabsTrigger value="examples">Examples ({allExamples.length})</TabsTrigger>
              <TabsTrigger value="relations">
                Synonyms & Antonyms ({uniqueSynonyms.length + uniqueAntonyms.length})
              </TabsTrigger>
            </TabsList>

            <TabsContent value="definitions">
              <div className="space-y-4 mt-4">
                {result.meanings.length === 0 ? (
                  <Card>
                    <CardContent className="p-6 text-muted-foreground">
                      No definitions were returned for this word.
                    </CardContent>
                  </Card>
                ) : (
                  result.meanings.map((meaning, meaningIndex) => (
                    <Card key={meaningIndex}>
                      <CardHeader className="pb-3">
                        <CardTitle className="text-base flex items-center gap-2">
                          <Badge variant="outline" size="sm">
                            {partOfSpeechLabels[meaning.partOfSpeech] || capitalize(meaning.partOfSpeech)}
                          </Badge>
                        </CardTitle>
                      </CardHeader>
                      <CardContent>
                        <ol className="space-y-3 pl-5 list-decimal">
                          {meaning.definitions.map((def, defIndex) => {
                            const examples = getDefinitionExamples(def);
                            return (
                              <li key={defIndex} className="space-y-1.5">
                                <p className="text-foreground">{def.definition}</p>
                                {examples.slice(0, 2).map((ex, eIdx) => (
                                  <p
                                    key={eIdx}
                                    className="text-sm text-muted-foreground italic pl-3 border-l-2 border-border"
                                  >
                                    &ldquo;{ex}&rdquo;
                                  </p>
                                ))}
                              </li>
                            );
                          })}
                        </ol>
                      </CardContent>
                    </Card>
                  ))
                )}
              </div>
            </TabsContent>

            <TabsContent value="phonetics">
              <div className="space-y-4 mt-4">
                <div className="grid gap-4 md:grid-cols-2">
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-base">American English (en-US)</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      <div>
                        <p className="text-xs text-muted-foreground">IPA Transcription</p>
                        <p className="font-mono text-lg">{getIPA(result, "american") || "Not available"}</p>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        Source:{" "}
                        {getAudioUrl(result, "american")
                          ? "Dictionary audio available"
                          : voiceInfo?.hasUS
                          ? `Browser speech synthesis (${voiceInfo.usVoice?.name})`
                          : "Browser speech synthesis (default English fallback)"}
                      </p>
                      <Button variant="outline" size="sm" onClick={() => handlePlayAccent("american")}>
                        Play American Pronunciation
                      </Button>
                    </CardContent>
                  </Card>

                  <Card>
                    <CardHeader>
                      <CardTitle className="text-base">British English (en-GB)</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      <div>
                        <p className="text-xs text-muted-foreground">IPA Transcription</p>
                        <p className="font-mono text-lg">{getIPA(result, "british") || "Not available"}</p>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        Source:{" "}
                        {getAudioUrl(result, "british")
                          ? "Dictionary audio available"
                          : voiceInfo?.hasUK
                          ? `Browser speech synthesis (${voiceInfo.ukVoice?.name})`
                          : "Browser speech synthesis (default English fallback)"}
                      </p>
                      <Button variant="outline" size="sm" onClick={() => handlePlayAccent("british")}>
                        Play British Pronunciation
                      </Button>
                    </CardContent>
                  </Card>
                </div>
              </div>
            </TabsContent>

            <TabsContent value="examples">
              <div className="space-y-4 mt-4">
                {allExamples.length > 0 ? (
                  allExamples.map((item, idx) => (
                    <Card key={idx}>
                      <CardContent className="p-4 space-y-2">
                        <div className="flex items-center gap-2 flex-wrap">
                          <Badge variant="outline" size="sm">
                            {partOfSpeechLabels[item.partOfSpeech] || capitalize(item.partOfSpeech)}
                          </Badge>
                          <Badge variant="secondary" size="sm">
                            Dictionary
                          </Badge>
                          <Badge variant="info" size="sm">
                            {CONTEXT_CATEGORY_LABELS[item.contextType].title}
                          </Badge>
                        </div>
                        <p className="italic text-foreground">&ldquo;{item.example}&rdquo;</p>
                        <p className="text-xs text-muted-foreground">Meaning: {item.definition}</p>
                      </CardContent>
                    </Card>
                  ))
                ) : (
                  <>
                    <Card>
                      <CardContent className="p-6 space-y-2">
                        <p className="font-medium text-sm">No dictionary-sourced example sentences found</p>
                        <p className="text-sm text-muted-foreground">
                          Neither Free Dictionary API nor Wiktionary returned example quotations for &ldquo;{result.word}&rdquo;. You can add your own contextual examples in{" "}
                          <Link
                            href={`/word-explorer?word=${encodeURIComponent(result.word)}`}
                            className="text-primary underline"
                          >
                            Word Explorer
                          </Link>
                          .
                        </p>
                      </CardContent>
                    </Card>

                    {illustrativePatterns.length > 0 && (
                      <Card className="border-dashed">
                        <CardHeader className="pb-2">
                          <CardTitle className="text-sm flex items-center gap-2">
                            <span>Illustrative Usage Patterns</span>
                            <Badge variant="outline" size="sm">
                              App-generated (not a dictionary quotation)
                            </Badge>
                          </CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-2">
                          {illustrativePatterns.map((pat, i) => (
                            <div key={i} className="text-sm">
                              <span className="text-xs text-muted-foreground mr-2">
                                [{CONTEXT_CATEGORY_LABELS[pat.context].title}]
                              </span>
                              <span className="italic">&ldquo;{pat.sentence}&rdquo;</span>
                            </div>
                          ))}
                        </CardContent>
                      </Card>
                    )}
                  </>
                )}
              </div>
            </TabsContent>

            <TabsContent value="relations">
              <div className="space-y-6 mt-4">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Synonyms</CardTitle>
                  </CardHeader>
                  <CardContent>
                    {uniqueSynonyms.length === 0 ? (
                      <p className="text-sm text-muted-foreground">No synonyms available for this word.</p>
                    ) : (
                      <div className="flex flex-wrap gap-2">
                        {uniqueSynonyms.map((syn) => (
                          <Badge key={syn} variant="secondary" size="sm" asChild>
                            <Link href={`/dictionary?q=${encodeURIComponent(syn)}`}>{syn}</Link>
                          </Badge>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Antonyms</CardTitle>
                  </CardHeader>
                  <CardContent>
                    {uniqueAntonyms.length === 0 ? (
                      <p className="text-sm text-muted-foreground">No antonyms available for this word.</p>
                    ) : (
                      <div className="flex flex-wrap gap-2">
                        {uniqueAntonyms.map((ant) => (
                          <Badge key={ant} variant="destructive" size="sm" asChild>
                            <Link href={`/dictionary?q=${encodeURIComponent(ant)}`}>{ant}</Link>
                          </Badge>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>
            </TabsContent>
          </Tabs>
        </div>
      )}
    </div>
  );
}

export default function DictionaryPage() {
  return (
    <MainLayout>
      <Suspense fallback={<div className="p-8 text-center text-muted-foreground">Loading dictionary...</div>}>
        <DictionaryContent />
      </Suspense>
    </MainLayout>
  );
}
