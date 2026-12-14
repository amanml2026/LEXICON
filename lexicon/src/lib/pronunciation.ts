"use client";

export type AccentType = "american" | "british";

export interface VoiceAvailability {
  supported: boolean;
  hasUS: boolean;
  hasUK: boolean;
  usVoice: SpeechSynthesisVoice | null;
  ukVoice: SpeechSynthesisVoice | null;
  fallbackEnglishVoice: SpeechSynthesisVoice | null;
}

function pickVoice(
  voices: SpeechSynthesisVoice[],
  langTag: string,
  countryHints: string[]
): SpeechSynthesisVoice | null {
  const exact = voices.filter((v) => v.lang.toLowerCase().replace("_", "-") === langTag.toLowerCase());
  if (exact.length > 0) {
    return exact.find((v) => !v.localService) || exact[0];
  }
  const hinted = voices.find((v) => {
    const lang = v.lang.toLowerCase();
    const name = v.name.toLowerCase();
    return lang.startsWith("en") && countryHints.some((h) => lang.includes(h) || name.includes(h));
  });
  return hinted || null;
}

export function getVoiceAvailability(): VoiceAvailability {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    return {
      supported: false,
      hasUS: false,
      hasUK: false,
      usVoice: null,
      ukVoice: null,
      fallbackEnglishVoice: null,
    };
  }

  const voices = window.speechSynthesis.getVoices();
  const usVoice = pickVoice(voices, "en-US", ["united states", "us", "american"]);
  const ukVoice = pickVoice(voices, "en-GB", ["united kingdom", "uk", "gb", "british"]);
  const fallbackEnglishVoice = voices.find((v) => v.lang.toLowerCase().startsWith("en")) || null;

  return {
    supported: true,
    hasUS: Boolean(usVoice),
    hasUK: Boolean(ukVoice),
    usVoice,
    ukVoice,
    fallbackEnglishVoice,
  };
}

export async function waitForVoices(timeoutMs = 500): Promise<VoiceAvailability> {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    return getVoiceAvailability();
  }
  if (window.speechSynthesis.getVoices().length > 0) {
    return getVoiceAvailability();
  }

  await new Promise<void>((resolve) => {
    const timer = setTimeout(() => {
      window.speechSynthesis.removeEventListener("voiceschanged", onChanged);
      resolve();
    }, timeoutMs);
    const onChanged = () => {
      clearTimeout(timer);
      window.speechSynthesis.removeEventListener("voiceschanged", onChanged);
      resolve();
    };
    window.speechSynthesis.addEventListener("voiceschanged", onChanged);
  });

  return getVoiceAvailability();
}

export interface SpeakResult {
  played: boolean;
  method: "audio" | "speech-synthesis" | "none";
  usedFallbackVoice?: boolean;
  message?: string;
}

export function speakWithBrowserTTS(
  text: string,
  accent: AccentType = "american",
  rate = 0.95
): SpeakResult {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    return {
      played: false,
      method: "none",
      message: "Browser speech synthesis is not supported in this browser.",
    };
  }

  const availability = getVoiceAvailability();
  const targetVoice = accent === "american" ? availability.usVoice : availability.ukVoice;
  const voiceToUse = targetVoice || availability.fallbackEnglishVoice;

  try {
    window.speechSynthesis.cancel();
    if (window.speechSynthesis.paused) {
      window.speechSynthesis.resume();
    }

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = accent === "american" ? "en-US" : "en-GB";
    utterance.rate = rate;
    if (voiceToUse) {
      utterance.voice = voiceToUse;
    }

    window.speechSynthesis.speak(utterance);

    const usedFallbackVoice = !targetVoice;
    const accentLabel = accent === "american" ? "American English (en-US)" : "British English (en-GB)";

    return {
      played: true,
      method: "speech-synthesis",
      usedFallbackVoice,
      message: usedFallbackVoice
        ? `No dedicated ${accentLabel} voice detected in this browser; playing via ${
            voiceToUse ? voiceToUse.name : "default browser speech synthesis"
          }.`
        : `Playing via browser ${accentLabel} voice (${targetVoice.name}).`,
    };
  } catch {
    return {
      played: false,
      method: "none",
      message: "Speech synthesis playback failed in this browser.",
    };
  }
}

function tryPlayAudioUrl(audioUrl: string, rate = 1): Promise<boolean> {
  return new Promise((resolve) => {
    try {
      const normalizedUrl = audioUrl.startsWith("//") ? `https:${audioUrl}` : audioUrl;
      const audio = new Audio(normalizedUrl);
      audio.playbackRate = rate;
      let settled = false;

      const finish = (ok: boolean) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve(ok);
      };

      const timer = setTimeout(() => finish(false), 3500);
      audio.addEventListener("playing", () => finish(true), { once: true });
      audio.addEventListener("error", () => finish(false), { once: true });

      const playPromise = audio.play();
      if (playPromise && typeof playPromise.then === "function") {
        playPromise.then(() => finish(true)).catch(() => finish(false));
      }
    } catch {
      resolve(false);
    }
  });
}

export async function playPronunciation(
  text: string,
  accent: AccentType = "american",
  audioUrl?: string | null,
  rate = 1
): Promise<SpeakResult> {
  if (audioUrl) {
    const ok = await tryPlayAudioUrl(audioUrl, rate);
    if (ok) {
      return {
        played: true,
        method: "audio",
        message: `Playing ${accent === "american" ? "American" : "British"} dictionary audio.`,
      };
    }
  }

  await waitForVoices();
  return speakWithBrowserTTS(text, accent, rate === 1 ? 0.95 : rate);
}
