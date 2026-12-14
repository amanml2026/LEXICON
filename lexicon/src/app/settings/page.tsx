"use client";

import { useEffect, useState } from "react";
import { MainLayout } from "@/components/layout/MainLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Separator } from "@/components/ui/Separator";
import { AppSettings, clearAllData, getSettings, saveSettings } from "@/lib/indexeddb";

export default function SettingsPage() {
  const [settings, setSettings] = useState<AppSettings>({
    theme: "system",
    defaultAccent: "american",
    dailyGoal: 10,
    autoPlayAudio: false,
    showIPA: true,
    enableSpeechRecognition: true,
    offlineMode: false,
  });
  const [loading, setLoading] = useState(true);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);

  useEffect(() => {
    getSettings()
      .then((s) => setSettings(s))
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await saveSettings(settings);
    window.dispatchEvent(new CustomEvent("lexicon:vocab-updated"));
    setSavedNotice("Settings saved locally.");
    setTimeout(() => setSavedNotice(null), 2500);
  };

  const handleClearData = async () => {
    await clearAllData();
    setConfirmClear(false);
    setSavedNotice("All saved vocabulary, cache, and sessions cleared.");
    window.dispatchEvent(new CustomEvent("lexicon:vocab-updated"));
  };

  return (
    <MainLayout>
      <div className="max-w-3xl mx-auto space-y-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Settings</h1>
          <p className="text-muted-foreground mt-1">
            Customize pronunciation defaults, daily learning targets, and local IndexedDB storage.
          </p>
        </div>

        {loading ? (
          <Card>
            <CardContent className="p-8 text-center text-muted-foreground">Loading settings...</CardContent>
          </Card>
        ) : (
          <form onSubmit={handleSave} className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Learning Preferences</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <p className="font-medium text-sm">Preferred Accent</p>
                    <p className="text-xs text-muted-foreground">Default English pronunciation accent</p>
                  </div>
                  <select
                    value={settings.defaultAccent}
                    onChange={(e) =>
                      setSettings((s) => ({ ...s, defaultAccent: e.target.value as "american" | "british" }))
                    }
                    className="h-10 px-3 rounded-lg border bg-background text-sm"
                  >
                    <option value="american">American English (en-US)</option>
                    <option value="british">British English (en-GB)</option>
                  </select>
                </div>

                <Separator />

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <p className="font-medium text-sm">Daily Goal (words/day)</p>
                    <p className="text-xs text-muted-foreground">Target number of words added or reviewed daily</p>
                  </div>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={settings.dailyGoal}
                    onChange={(e) =>
                      setSettings((s) => ({ ...s, dailyGoal: Math.max(1, Number(e.target.value) || 10) }))
                    }
                    className="h-10 w-24 px-3 rounded-lg border bg-background text-sm"
                  />
                </div>

                <Separator />

                <label className="flex items-center justify-between gap-3 cursor-pointer">
                  <div>
                    <p className="font-medium text-sm">Show IPA Phonetics</p>
                    <p className="text-xs text-muted-foreground">Display IPA transcriptions across dictionary and word views</p>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.showIPA}
                    onChange={(e) => setSettings((s) => ({ ...s, showIPA: e.target.checked }))}
                    className="h-4 w-4"
                  />
                </label>

                <Separator />

                <label className="flex items-center justify-between gap-3 cursor-pointer">
                  <div>
                    <p className="font-medium text-sm">Offline-First Mode</p>
                    <p className="text-xs text-muted-foreground">Prefer cached entries and saved vocabulary</p>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.offlineMode}
                    onChange={(e) => setSettings((s) => ({ ...s, offlineMode: e.target.checked }))}
                    className="h-4 w-4"
                  />
                </label>

                <div className="pt-2 flex items-center justify-between gap-3">
                  {savedNotice ? (
                    <span className="text-sm text-success">{savedNotice}</span>
                  ) : (
                    <span />
                  )}
                  <Button type="submit">Save Settings</Button>
                </div>
              </CardContent>
            </Card>

            <Card className="border-destructive/30">
              <CardHeader>
                <CardTitle className="text-lg text-destructive">Local Storage Management</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <p className="text-sm text-muted-foreground">
                  All vocabulary, review history, and cached dictionary lookups live in your browser&apos;s IndexedDB.
                </p>
                {confirmClear ? (
                  <div className="flex items-center gap-2">
                    <Button type="button" variant="destructive" size="sm" onClick={handleClearData}>
                      Yes, Erase All Local Data
                    </Button>
                    <Button type="button" variant="ghost" size="sm" onClick={() => setConfirmClear(false)}>
                      Cancel
                    </Button>
                  </div>
                ) : (
                  <Button type="button" variant="outline" size="sm" onClick={() => setConfirmClear(true)}>
                    Clear Saved Vocabulary & Cache
                  </Button>
                )}
              </CardContent>
            </Card>
          </form>
        )}
      </div>
    </MainLayout>
  );
}
