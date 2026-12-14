"use client";

import { useState } from "react";
import { MainLayout } from "@/components/layout/MainLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Badge } from "@/components/ui/Badge";
import { Separator } from "@/components/ui/Separator";
import { ScrollArea } from "@/components/ui/ScrollArea";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/Tabs";
import { useDictionary } from "@/hooks/useDictionary";
import { DictionaryEntry, Meaning, Definition } from "@/types";
import { getAudioUrl, getIPA } from "@/features/dictionary/api";
import { capitalize, truncate } from "@/lib/utils";
import Link from "next/link";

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

export default function DictionaryPage() {
  const { query, setQuery, result, loading, error, suggestions, recentSearches, cached, search, clearSearch, selectSuggestion } = useDictionary();
  const [activeTab, setActiveTab] = useState("definitions");
  const [audioPlaying, setAudioPlaying] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (query.trim()) {
      search(query.trim());
    }
  };

  const playAudio = (url: string) => {
    if (audioPlaying === url) {
      setAudioPlaying(null);
      return;
    }
    const audio = new Audio(url);
    audio.play().catch(console.error);
    setAudioPlaying(url);
    audio.onended = () => setAudioPlaying(null);
  };

  if (!result && !loading && !error && !query) {
    return (
      <MainLayout>
        <div className="max-w-3xl mx-auto space-y-8 py-12">
          <div className="text-center">
            <h1 className="text-4xl font-bold tracking-tight mb-4">Dictionary</h1>
            <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
              Search for any English word to get detailed definitions, pronunciations, examples, and more.
              Powered by free dictionary APIs with offline caching.
            </p>
          </div>

          <Card>
            <CardContent className="p-8">
              <form onSubmit={handleSubmit} className="flex gap-3 max-w-xl mx-auto">
                <div className="relative flex-1">
                  <svg className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <circle cx="11" cy="11" r="8" />
                    <path d="M21 21l-4.35-4.35" />
                  </svg>
                  <input
                    type="search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search for a word..."
                    className="h-12 w-full pl-12 pr-4 py-2 bg-muted border-0 rounded-lg text-lg text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary focus:bg-background"
                    autoFocus
                    autoComplete="off"
                  />
                </div>
                <Button type="submit" size="lg" className="h-12 px-8">
                  Search
                </Button>
              </form>

              {recentSearches.length > 0 && (
                <div className="mt-6">
                  <p className="text-sm text-muted-foreground mb-3">Recent searches</p>
                  <div className="flex flex-wrap gap-2">
                    {recentSearches.slice(0, 8).map((word) => (
                      <Button
                        key={word}
                        variant="ghost"
                        size="sm"
                        onClick={() => selectSuggestion(word)}
                        className="h-8"
                      >
                        {word}
                      </Button>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          <div className="grid gap-4 md:grid-cols-3 text-center">
            <Card>
              <CardContent className="p-6">
                <svg className="h-10 w-10 mx-auto text-primary mb-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                  <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
                  <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
                  <path d="M9 13l2 2 4-4" />
                </svg>
                <h3 className="font-semibold mb-1">Detailed Definitions</h3>
                <p className="text-sm text-muted-foreground">Multiple meanings with examples</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-6">
                <svg className="h-10 w-10 mx-auto text-info mb-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                  <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                  <path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07" />
                </svg>
                <h3 className="font-semibold mb-1">Pronunciation</h3>
                <p className="text-sm text-muted-foreground">IPA & audio for US/UK English</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-6">
                <svg className="h-10 w-10 mx-auto text-success mb-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                  <path d="M9 11l3 3L22 4" />
                  <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
                </svg>
                <h3 className="font-semibold mb-1">Learning Tools</h3>
                <p className="text-sm text-muted-foreground">Quizzes, spaced repetition & more</p>
              </CardContent>
            </Card>
          </div>
        </div>
      </MainLayout>
    );
  }

  return (
    <MainLayout>
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Dictionary</h1>
            <p className="text-muted-foreground">Search and explore English words</p>
          </div>
        </div>

        <Card>
          <CardContent className="p-6">
            <form onSubmit={handleSubmit} className="flex gap-3">
              <div className="relative flex-1">
                <svg className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="11" cy="11" r="8" />
                  <path d="M21 21l-4.35-4.35" />
                </svg>
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && search(query.trim())}
                  placeholder="Search for a word..."
                  className="h-12 w-full pl-12 pr-4 py-2 bg-muted border-0 rounded-lg text-lg text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary focus:bg-background"
                  autoComplete="off"
                  disabled={loading}
                />
              </div>
              <Button type="submit" size="lg" disabled={loading || !query.trim()}>
                {loading ? "Searching..." : "Search"}
              </Button>
              {query && (
                <Button type="button" variant="ghost" size="lg" onClick={clearSearch}>
                  <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M18 6L6 18M6 6l12 12" />
                  </svg>
                </Button>
              )}
            </form>

            {suggestions.length > 0 && (
              <div className="mt-3 p-3 bg-info/10 border border-info/20 rounded-lg">
                <p className="text-sm font-medium text-info mb-2">Did you mean?</p>
                <div className="flex flex-wrap gap-2">
                  {suggestions.map((suggestion) => (
                    <Button
                      key={suggestion}
                      variant="outline"
                      size="sm"
                      onClick={() => selectSuggestion(suggestion)}
                    >
                      {suggestion}
                    </Button>
                  ))}
                </div>
              </div>
            )}

            {error && (
              <div className="mt-3 p-3 bg-destructive/10 border border-destructive/20 rounded-lg text-destructive">
                {error}
              </div>
            )}
          </CardContent>
        </Card>

        {result && (
          <div className="space-y-6">
            <div className="flex items-start justify-between gap-4">
              <div className="flex-1">
                <div className="flex items-baseline gap-3 flex-wrap mb-2">
                  <h2 className="text-3xl font-bold">{capitalize(result.word)}</h2>
                  {cached && (
                    <Badge variant="secondary" size="sm">Cached</Badge>
                  )}
                </div>
                <div className="flex items-center gap-4 text-muted-foreground flex-wrap">
                  {result.phonetics.map((phonetic, index) => (
                    <span key={index} className="font-mono text-sm">
                      {phonetic.text}
                    </span>
                  ))}
                </div>
              </div>
              <div className="flex items-center gap-2">
                {result.phonetics.map((phonetic, index) => 
                  phonetic.audio && (
                    <Button
                      key={index}
                      variant="ghost"
                      size="icon"
                      onClick={() => playAudio(phonetic.audio!)}
                      aria-label={`Play pronunciation ${index + 1}`}
                    >
                      <svg className={`h-5 w-5 ${audioPlaying === phonetic.audio ? "animate-spin text-primary" : ""}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                      </svg>
                    </Button>
                  )
                )}
                <Button 
                  variant="outline" 
                  size="sm" 
                  asChild
                >
                  <Link href={`/word-explorer?word=${encodeURIComponent(result.word)}`}>
                    Explore
                  </Link>
                </Button>
              </div>
            </div>

            <Tabs value={activeTab} onValueChange={setActiveTab}>
              <TabsList className="w-full">
                <TabsTrigger value="definitions">Definitions</TabsTrigger>
                <TabsTrigger value="phonetics">Pronunciation</TabsTrigger>
                <TabsTrigger value="examples">Examples</TabsTrigger>
                <TabsTrigger value="relations">Synonyms/Antonyms</TabsTrigger>
              </TabsList>

              <TabsContent value="definitions">
                <div className="space-y-6 mt-4">
                  {result.meanings.map((meaning, meaningIndex) => (
                    <div key={meaningIndex} className="space-y-3">
                      <div className="flex items-center gap-2">
                        <Badge variant="outline" size="sm">
                          {partOfSpeechLabels[meaning.partOfSpeech] || capitalize(meaning.partOfSpeech)}
                        </Badge>
                      </div>
                      
                      <ol className="space-y-2 pl-6 list-decimal">
                        {meaning.definitions.map((def, defIndex) => (
                          <li key={defIndex} className="space-y-2">
                            <p className="text-foreground">{def.definition}</p>
                            {def.example && (
                              <p className="text-sm text-muted-foreground italic pl-2 border-l-2 border-muted">
                                "{def.example}"
                              </p>
                            )}
                            {(def.synonyms.length > 0 || def.antonyms.length > 0) && (
                              <div className="flex flex-wrap gap-2 text-sm">
                                {def.synonyms.slice(0, 5).map((syn, i) => (
                                  <Badge key={i} variant="secondary" size="sm">
                                    ≈ {syn}
                                  </Badge>
                                ))}
                                {def.antonyms.slice(0, 5).map((ant, i) => (
                                  <Badge key={i} variant="destructive" size="sm">
                                    ≠ {ant}
                                  </Badge>
                                ))}
                              </div>
                            )}
                          </li>
                        ))}
                      </ol>
                    </div>
                  ))}
                </div>
              </TabsContent>

              <TabsContent value="phonetics">
                <div className="space-y-4 mt-4">
                  <div className="grid gap-4 md:grid-cols-2">
                    <Card>
                      <CardHeader>
                        <CardTitle>American English</CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-3">
                        <div>
                          <label className="text-sm text-muted-foreground">IPA</label>
                          <p className="font-mono text-lg">{getIPA(result, "american") || "Not available"}</p>
                        </div>
                        <div>
                          <label className="text-sm text-muted-foreground">Audio</label>
                          <div className="flex items-center gap-2">
                            {result.phonetics
                              .filter(p => p.audio && (p.audio.includes("us") || p.audio.includes("american") || !p.audio.includes("uk")))
                              .slice(0, 2)
                              .map((phonetic, index) => (
                                <Button
                                  key={index}
                                  variant="outline"
                                  size="sm"
                                  onClick={() => playAudio(phonetic.audio!)}
                                >
                                  <svg className="h-4 w-4 mr-1" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                    <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                                  </svg>
                                  Play
                                </Button>
                              ))}
                          </div>
                        </div>
                      </CardContent>
                    </Card>

                    <Card>
                      <CardHeader>
                        <CardTitle>British English</CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-3">
                        <div>
                          <label className="text-sm text-muted-foreground">IPA</label>
                          <p className="font-mono text-lg">{getIPA(result, "british") || "Not available"}</p>
                        </div>
                        <div>
                          <label className="text-sm text-muted-foreground">Audio</label>
                          <div className="flex items-center gap-2">
                            {result.phonetics
                              .filter(p => p.audio && (p.audio.includes("uk") || p.audio.includes("british")))
                              .slice(0, 2)
                              .map((phonetic, index) => (
                                <Button
                                  key={index}
                                  variant="outline"
                                  size="sm"
                                  onClick={() => playAudio(phonetic.audio!)}
                                >
                                  <svg className="h-4 w-4 mr-1" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                    <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                                  </svg>
                                  Play
                                </Button>
                              ))}
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  </div>

                  <Card>
                    <CardHeader>
                      <CardTitle>All Phonetic Entries</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <ScrollArea className="max-h-64">
                        <table className="w-full text-sm">
                          <thead>
                            <tr className="border-b text-left text-muted-foreground">
                              <th className="pb-2 pr-4">IPA</th>
                              <th className="pb-2 pr-4">Audio</th>
                              <th className="pb-2">Source</th>
                            </tr>
                          </thead>
                          <tbody>
                            {result.phonetics.map((phonetic, index) => (
                              <tr key={index} className="border-b last:border-0">
                                <td className="py-2 pr-4 font-mono">{phonetic.text || "—"}</td>
                                <td className="py-2 pr-4">
                                  {phonetic.audio ? (
                                    <Button variant="ghost" size="icon" onClick={() => playAudio(phonetic.audio)}>
                                      <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                        <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                                      </svg>
                                    </Button>
                                  ) : (
                                    <span className="text-muted-foreground">—</span>
                                  )}
                                </td>
                                <td className="py-2 text-muted-foreground">{phonetic.sourceUrl ? new URL(phonetic.sourceUrl).hostname : "—"}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </ScrollArea>
                    </CardContent>
                  </Card>
                </div>
              </TabsContent>

              <TabsContent value="examples">
                <div className="space-y-4 mt-4">
                  {result.meanings.flatMap((meaning, meaningIndex) => 
                    meaning.definitions
                      .filter(def => def.example)
                      .map((def, defIndex) => (
                        <Card key={`${meaningIndex}-${defIndex}`}>
                          <CardContent className="pt-4 pb-4">
                            <div className="flex items-start gap-3">
                              <Badge variant="outline" size="sm" className="mt-0.5">
                                {partOfSpeechLabels[meaning.partOfSpeech] || capitalize(meaning.partOfSpeech)}
                              </Badge>
                              <p className="flex-1 italic">"{def.example}"</p>
                            </div>
                            {(def.synonyms.length > 0 || def.antonyms.length > 0) && (
                              <div className="mt-2 flex flex-wrap gap-1.5 ml-8">
                                {def.synonyms.slice(0, 3).map((syn, i) => (
                                  <Badge key={i} variant="secondary" size="sm">≈ {syn}</Badge>
                                ))}
                                {def.antonyms.slice(0, 3).map((ant, i) => (
                                  <Badge key={i} variant="destructive" size="sm">≠ {ant}</Badge>
                                ))}
                              </div>
                            )}
                          </CardContent>
                        </Card>
                      )
                  ))}
                  
                  {result.meanings.every(m => m.definitions.every(d => !d.example)) && (
                    <div className="text-center py-8 text-muted-foreground">
                      <svg className="h-12 w-12 mx-auto mb-4 opacity-50" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                        <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
                        <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
                        <path d="M8 7h8" />
                        <path d="M8 11h6" />
                        <path d="M8 15h4" />
                      </svg>
                      <p>No example sentences available for this word.</p>
                    </div>
                  )}
                </div>
              </TabsContent>

              <TabsContent value="relations">
                <div className="space-y-6 mt-4">
                  <div>
                    <h3 className="font-medium mb-3">Synonyms</h3>
                    <div className="flex flex-wrap gap-2">
                      {result.meanings.flatMap(m => m.synonyms).slice(0, 20).map((syn, i) => (
                        <Badge key={i} variant="secondary" size="sm" asChild>
                          <Link href={`/dictionary?q=${encodeURIComponent(syn)}`}>{syn}</Link>
                        </Badge>
                      ))}
                    </div>
                    {result.meanings.flatMap(m => m.synonyms).length === 0 && (
                      <p className="text-muted-foreground">No synonyms available.</p>
                    )}
                  </div>

                  <div>
                    <h3 className="font-medium mb-3">Antonyms</h3>
                    <div className="flex flex-wrap gap-2">
                      {result.meanings.flatMap(m => m.antonyms).slice(0, 20).map((ant, i) => (
                        <Badge key={i} variant="destructive" size="sm" asChild>
                          <Link href={`/dictionary?q=${encodeURIComponent(ant)}`}>{ant}</Link>
                        </Badge>
                      ))}
                    </div>
                    {result.meanings.flatMap(m => m.antonyms).length === 0 && (
                      <p className="text-muted-foreground">No antonyms available.</p>
                    )}
                  </div>
                </div>
              </TabsContent>
            </Tabs>

            <Card className="border-primary/20">
              <CardContent className="pt-4">
                <div className="flex items-center gap-3">
                  <svg className="h-5 w-5 text-primary" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                  </svg>
                  <div>
                    <p className="font-medium">Want to learn this word?</p>
                    <p className="text-sm text-muted-foreground">Add to vocabulary and start interactive exercises</p>
                  </div>
                  <Button size="sm" asChild className="ml-auto">
                    <Link href={`/word-explorer?word=${encodeURIComponent(result.word)}&learn=true`}>
                      Learn This Word
                    </Link>
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </MainLayout>
  );
}