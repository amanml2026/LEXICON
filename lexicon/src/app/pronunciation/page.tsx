"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { MainLayout } from "@/components/layout/MainLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { useVocabulary } from "@/hooks/useVocabulary";
import { getAudioUrl, getIPA, searchDictionaryWithStatus } from "@/features/dictionary/api";
import {
  AccentType,
  getVoiceAvailability,
  playPronunciation,
  speakWithBrowserTTS,
  VoiceAvailability,
} from "@/lib/pronunciation";
import { DictionaryEntry } from "@/types";
import { capitalize } from "@/lib/utils";

const CONTRAST_PAIRS = [
  { word: "schedule", usNote: "/ˈskɛdʒuːl/", ukNote: "/ˈʃɛdjuːl/" },
  { word: "laboratory", usNote: "/ˈlæbrəˌtɔri/", ukNote: "/ləˈbɒrətəri/" },
  { word: "advertisement", usNote: "/ˌædvərˈtaɪzmənt/", ukNote: "/ədˈvɜːtɪsmənt/" },
  { word: "vitamin", usNote: "/ˈvaɪtəmɪn/", ukNote: "/ˈvɪtəmɪn/" },
  { word: "water", usNote: "/ˈwɔtər/", ukNote: "/ˈwɔːtə/" },
];

export default function PronunciationPage() {
  const { words } = useVocabulary();
  const [customText, setCustomText] = useState("eloquent");
  const [rate, setRate] = useState<number>(1);
  const [entry, setEntry] = useState<DictionaryEntry | null>(null);
  const [loading, setLoading] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [voiceInfo, setVoiceInfo] = useState<VoiceAvailability | null>(null);

  useEffect(() => {
    const refreshVoices = () => {
      setVoiceInfo(getVoiceAvailability());
    };
    refreshVoices();
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.addEventListener("voiceschanged", refreshVoices);
      return () => window.speechSynthesis.removeEventListener("voiceschanged", refreshVoices);
    }
  }, []);

  const loadWordDetails = async (target: string) => {
    const cleaned = target.trim().toLowerCase();
    if (!cleaned || cleaned.includes(" ")) {
      setEntry(null);
      return;
    }
    setLoading(true);
    try {
      const outcome = await searchDictionaryWithStatus(cleaned);
      setEntry(outcome.entry);
    } finally {
      setLoading(false);
    }
  };

  const handleLookup = (e: React.FormEvent) => {
    e.preventDefault();
    loadWordDetails(customText);
  };

  const handleSpeak = async (text: string, accent: AccentType) => {
    setStatusMessage(null);
    const cleaned = text.trim();
    if (!cleaned) return;

    const audioUrl = entry && entry.word === cleaned.toLowerCase() ? getAudioUrl(entry, accent) : null;
    const result = audioUrl
      ? await playPronunciation(cleaned, accent, audioUrl, rate)
      : speakWithBrowserTTS(cleaned, accent, rate);

    if (result.message) {
      setStatusMessage(result.message);
    } else if (!result.played) {
      setStatusMessage("Unable to play pronunciation in this browser.");
    }
  };

  return (
    <MainLayout>
      <div className="max-w-5xl mx-auto space-y-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Pronunciation Studio</h1>
          <p className="text-muted-foreground mt-1">
            Compare American and British English pronunciation using browser speech synthesis and dictionary IPA.
          </p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Browser Voice Availability</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap items-center gap-3 text-sm">
            {!voiceInfo?.supported ? (
              <span className="text-destructive">
                Browser speech synthesis is unavailable in this environment.
              </span>
            ) : (
              <>
                <Badge variant={voiceInfo.hasUS ? "success" : "warning"}>
                  US Voice (en-US): {voiceInfo.hasUS ? voiceInfo.usVoice?.name : "Not installed"}
                </Badge>
                <Badge variant={voiceInfo.hasUK ? "success" : "warning"}>
                  UK Voice (en-GB): {voiceInfo.hasUK ? voiceInfo.ukVoice?.name : "Not installed"}
                </Badge>
                {(!voiceInfo.hasUS || !voiceInfo.hasUK) && (
                  <p className="text-xs text-muted-foreground w-full">
                    If a specific regional voice is not installed on your OS/browser, Lexicon uses dictionary audio when available or falls back to your browser&apos;s default English voice.
                  </p>
                )}
              </>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Practice a Word or Phrase</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <form onSubmit={handleLookup} className="flex flex-col sm:flex-row gap-3">
              <input
                type="text"
                value={customText}
                onChange={(e) => setCustomText(e.target.value)}
                placeholder="Type any English word or short sentence..."
                className="h-11 flex-1 px-4 bg-muted rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary focus:bg-background"
              />
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant={rate === 0.75 ? "primary" : "outline"}
                  size="sm"
                  onClick={() => setRate(0.75)}
                >
                  0.75x Slow
                </Button>
                <Button
                  type="button"
                  variant={rate === 1 ? "primary" : "outline"}
                  size="sm"
                  onClick={() => setRate(1)}
                >
                  1.0x Normal
                </Button>
                <Button type="submit" variant="secondary" disabled={loading}>
                  {loading ? "Loading..." : "Fetch IPA"}
                </Button>
              </div>
            </form>

            <div className="grid gap-4 md:grid-cols-2">
              <div className="p-4 border rounded-lg space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-medium">American English (US)</span>
                  <Badge variant="outline" size="sm">en-US</Badge>
                </div>
                <p className="font-mono text-base text-muted-foreground">
                  {entry ? getIPA(entry, "american") || "IPA unavailable" : "Click Fetch IPA for single words"}
                </p>
                <Button onClick={() => handleSpeak(customText, "american")} disabled={!customText.trim()}>
                  Play American
                </Button>
              </div>

              <div className="p-4 border rounded-lg space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-medium">British English (UK)</span>
                  <Badge variant="outline" size="sm">en-GB</Badge>
                </div>
                <p className="font-mono text-base text-muted-foreground">
                  {entry ? getIPA(entry, "british") || "IPA unavailable" : "Click Fetch IPA for single words"}
                </p>
                <Button onClick={() => handleSpeak(customText, "british")} disabled={!customText.trim()}>
                  Play British
                </Button>
              </div>
            </div>

            {statusMessage && (
              <p className="text-xs text-muted-foreground bg-muted/60 px-3 py-2 rounded-md">{statusMessage}</p>
            )}
          </CardContent>
        </Card>

        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Your Saved Vocabulary</CardTitle>
            </CardHeader>
            <CardContent>
              {words.length === 0 ? (
                <div className="text-sm text-muted-foreground space-y-2">
                  <p>No saved words yet. Save words from the dictionary to practice their pronunciation here.</p>
                  <Button variant="outline" size="sm" asChild>
                    <Link href="/dictionary">Open Dictionary</Link>
                  </Button>
                </div>
              ) : (
                <div className="space-y-2">
                  {words.slice(0, 12).map((w) => (
                    <div
                      key={w.id}
                      className="flex items-center justify-between gap-3 p-2.5 rounded-lg border"
                    >
                      <div className="min-w-0">
                        <button
                          type="button"
                          onClick={() => {
                            setCustomText(w.word);
                            loadWordDetails(w.word);
                          }}
                          className="font-medium hover:text-primary text-left"
                        >
                          {capitalize(w.word)}
                        </button>
                        {w.phonetics[0]?.text && (
                          <span className="ml-2 font-mono text-xs text-muted-foreground">
                            {w.phonetics[0].text}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Button size="sm" variant="outline" onClick={() => handleSpeak(w.word, "american")}>
                          US
                        </Button>
                        <Button size="sm" variant="outline" onClick={() => handleSpeak(w.word, "british")}>
                          UK
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg">US vs UK Reference Contrasts</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {CONTRAST_PAIRS.map((item) => (
                <div
                  key={item.word}
                  className="flex items-center justify-between gap-3 p-2.5 rounded-lg border"
                >
                  <div>
                    <p className="font-medium">{capitalize(item.word)}</p>
                    <p className="text-xs font-mono text-muted-foreground">
                      US {item.usNote} · UK {item.ukNote}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Button size="sm" variant="ghost" onClick={() => handleSpeak(item.word, "american")}>
                      US
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => handleSpeak(item.word, "british")}>
                      UK
                    </Button>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>
    </MainLayout>
  );
}
