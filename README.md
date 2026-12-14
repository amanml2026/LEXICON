# Lexicon

**Build Your Command of Language.**

Lexicon is a personal English vocabulary and fluency learning workspace built with Next.js, TypeScript, Tailwind CSS, and browser-native IndexedDB storage. Instead of functioning as a generic lookup-only dictionary, it connects word discovery, pronunciation practice, contextual usage, active exercises, and SM-2 spaced repetition in a single local-first workspace—without requiring user accounts, paid subscriptions, or AI API keys.

---

## Table of Contents

- [What Lexicon Solves](#what-lexicon-solves)
- [Main Features](#main-features)
- [Screenshots](#screenshots)
- [Technology Stack](#technology-stack)
- [Architecture & Project Structure](#architecture--project-structure)
- [Getting Started](#getting-started)
- [Free External Data Sources & APIs](#free-external-data-sources--apis)
- [Privacy & Local Data Storage](#privacy--local-data-storage)
- [Offline Functionality & Limitations](#offline-functionality--limitations)
- [Deployment (Vercel)](#deployment-vercel)
- [Known Limitations](#known-limitations)
- [Contributing](#contributing)
- [License](#license)

---

## What Lexicon Solves

Traditional dictionary websites help you check a definition once, then forget the word a few days later. Flashcard apps help you memorize isolated translations without real-world context or pronunciation nuances.

Lexicon bridges that gap by turning every word lookup into a structured learning loop:
1. **Discover** meanings, IPA, synonyms, antonyms, and examples.
2. **Explore** plain-language explanations, collocations, and contextual usage.
3. **Save** words into a persistent personal vocabulary library.
4. **Practice** recall through five interactive exercise modes.
5. **Retain** long-term mastery using SM-2 spaced repetition scheduling.

---

## Main Features

- **Dictionary & Word Exploration**: Search English words for definitions grouped by part of speech, IPA transcriptions, synonyms, antonyms, collocations, and plain-language summaries.
- **Contextual Examples**: Collects dictionary-sourced examples (Free Dictionary API + Wiktionary fallback) categorized into everyday conversation, professional communication, academic writing, research papers, and technical blogs. Clearly distinguishes dictionary-sourced quotations from app-generated illustrative patterns when no dictionary examples exist.
- **American & British Pronunciation**: Plays dictionary audio URLs when available and automatically falls back to the browser's `SpeechSynthesis` API (`en-US` and `en-GB`), with transparent voice-availability detection and playback speed control (`0.75x` / `1.0x`) in the Pronunciation Studio.
- **YouTube-Style Search Autocomplete & Spelling Suggestions**: Debounced live suggestions combining Datamuse prefix/near-match lookups with local fuzzy matching (Levenshtein + prefix scoring) over saved, recent, and cached words, complete with keyboard navigation (`ArrowUp`, `ArrowDown`, `Enter`, `Escape`).
- **Personal Vocabulary Library**: Search, filter (by mastery status, due status, or favorites), sort, mark words as learned, add custom words manually, and delete entries with confirmation.
- **Five Practice Modes**:
  - Meaning Selection (Multiple Choice)
  - Word-to-Definition Matching
  - Fill in the Blank
  - Sentence Construction (saved with self-evaluation)
  - Active Recall Flashcards
- **SM-2 Spaced Repetition**: Review due words and rate recall as **Again**, **Hard**, **Good**, or **Easy** to update intervals, ease factors, mastery levels, and next review dates.
- **Progress Tracking & Dashboard**: Tracks total vocabulary, learned vs. in-progress words, due revisions, retention rate, daily goal progress, streaks, and a 7-day review activity chart using real local data.
- **Offline-First Mode**: Previously saved vocabulary and cached dictionary lookups remain accessible offline; an explicit **Offline-First Mode** toggle in Settings restricts dictionary searches to local storage.

---

## Screenshots

> **Note:** Add screenshots to `docs/screenshots/` and update the image paths below once captured.

| Workspace View | Preview |
| :--- | :--- |
| **Dashboard** | `![Lexicon Dashboard](docs/screenshots/dashboard.png)` *(Placeholder)* |
| **Dictionary & Autocomplete** | `![Lexicon Dictionary](docs/screenshots/dictionary.png)` *(Placeholder)* |
| **Word Explorer** | `![Lexicon Word Explorer](docs/screenshots/word-explorer.png)` *(Placeholder)* |
| **Practice & Spaced Repetition** | `![Lexicon Revision](docs/screenshots/revision.png)` *(Placeholder)* |

---

## Technology Stack

- **Framework**: [Next.js 16.5.1](https://nextjs.org/) (App Router, Turbopack, Cache Components)
- **UI Library**: [React 19.3.1](https://react.dev/)
- **Language**: [TypeScript 5](https://www.typescriptlang.org/)
- **Styling**: [Tailwind CSS 4.3.3](https://tailwindcss.com/) with `@tailwindcss/turbopack`
- **Local Persistence**: [idb 8.0.4](https://github.com/jakearchibald/idb) (IndexedDB wrapper) + `localStorage` (recent searches)
- **Utilities**: `clsx`, `tailwind-merge`
- **Linting**: ESLint 10 (`eslint-config-next`)

---

## Architecture & Project Structure

The Next.js application lives inside the `lexicon/` directory:

```text
LEXICON/
├── README.md
└── lexicon/
    ├── next.config.ts                # Next.js configuration (Turbopack, cacheComponents)
    ├── package.json                  # Dependencies and npm scripts
    ├── tsconfig.json                 # TypeScript configuration (@/* path alias)
    └── src/
        ├── app/                      # Next.js App Router pages
        │   ├── page.tsx              # Redirects to /dashboard
        │   ├── dashboard/            # Overview metrics, quick search, recent words
        │   ├── dictionary/           # Autocomplete search, definitions, examples, audio
        │   ├── word-explorer/        # Deep word analysis & contextual usage
        │   ├── pronunciation/        # US vs UK pronunciation practice studio
        │   ├── vocabulary/           # Personal vocabulary library & custom word entry
        │   ├── practice/             # 5 interactive exercise modes
        │   ├── revision/             # SM-2 spaced repetition review queue
        │   ├── progress/             # Retention, mastery breakdown, 7-day activity
        │   └── settings/             # Accent, daily goal, offline mode, data reset
        ├── components/
        │   ├── dictionary/           # YouTube-style DictionarySearchInput
        │   ├── layout/               # Header, Sidebar, MainLayout
        │   └── ui/                   # Reusable UI primitives (Button, Card, Tabs, etc.)
        ├── features/
        │   ├── dictionary/           # Free Dictionary + Wiktionary API & Datamuse autocomplete
        │   └── revision/             # SM-2 spaced repetition algorithm & retention helpers
        ├── hooks/                    # useDictionary, useWordExplorer, useVocabulary
        ├── lib/                      # IndexedDB schema/CRUD, pronunciation, word helpers, utils
        └── types/                    # Shared TypeScript interfaces
```

---

## Getting Started

### Prerequisites

- **Node.js** `20+` (tested on Node `24.x`)
- **npm** (included with Node.js)

### Installation

```bash
git clone https://github.com/amanml2026/LEXICON.git
cd LEXICON/lexicon
npm install
```

### Local Development

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### Production Build & Local Preview

```bash
npx tsc --noEmit
npm run build
npm run start
```

No `.env` file or API keys are required.

---

## Free External Data Sources & APIs

Lexicon uses only free, public, unauthenticated web APIs and browser-native capabilities:

| Capability | Source | Notes |
| :--- | :--- | :--- |
| Primary definitions, IPA, audio | [Free Dictionary API](https://dictionaryapi.dev/) | No API key required |
| Fallback definitions, examples, pronunciation | [Wiktionary REST API](https://en.wiktionary.org/api/rest_v1/) | Queried automatically if Free Dictionary lacks a word, examples, or audio |
| Autocomplete & spelling suggestions | [Datamuse API](https://www.datamuse.com/api/) | Free prefix/near-match suggestions combined with local fuzzy matching |
| Speech synthesis fallback | Browser `window.speechSynthesis` | Uses locally installed OS/browser `en-US` and `en-GB` voices when available |

Lexicon does **not** use any paid dictionary APIs, paid TTS services, or LLM/AI APIs.

---

## Privacy & Local Data Storage

- **100% Client-Side Storage**: Your saved vocabulary, personal sentences, review history, cached lookups, progress stats, and settings are stored locally in your browser's IndexedDB (`lexicon-db`), and recent search queries are stored in `localStorage`.
- **No Accounts or Tracking**: Lexicon has no backend database, user login, or analytics telemetry.
- **Data Control**: You can clear all locally stored vocabulary and cache at any time from **Settings → Clear Saved Vocabulary & Cache**.

---

## Offline Functionality & Limitations

- **Works Offline**:
  - Viewing, searching, filtering, adding, and deleting words in **My Vocabulary**.
  - Opening previously saved or previously cached words in **Dictionary** and **Word Explorer**.
  - Running **Practice** exercises and **Spaced Repetition** reviews on saved words.
  - Viewing **Dashboard** and **Progress** statistics.
  - Autocomplete against locally saved, recent, and cached words.
- **Requires Internet Connection**:
  - Looking up new, uncached words from Free Dictionary API or Wiktionary.
  - Remote Datamuse autocomplete suggestions.
  - Playing remote dictionary `.mp3` audio URLs not cached by the browser (SpeechSynthesis remains available offline using local OS voices).

---

## Deployment (Vercel)

Because the Next.js project is located inside the `lexicon/` subdirectory, configure Vercel with:

1. **Root Directory**: `lexicon`
2. **Framework Preset**: Next.js
3. **Build Command**: `npm run build` (default)
4. **Install Command**: `npm install` (default)
5. **Environment Variables**: None required.

Or deploy via the Vercel CLI from the `lexicon/` directory:

```bash
cd lexicon
npx vercel --prod
```

---

## Known Limitations

- **Voice Availability Depends on OS/Browser**: `en-US` and `en-GB` speech synthesis depends on which voices are installed in the user's browser and operating system. Lexicon falls back to the default English voice and surfaces a notice if a specific regional voice is missing.
- **External Dictionary Coverage**: Some less common words (e.g., *"ephemeral"*) have no example quotations in Free Dictionary API or Wiktionary. In those cases, Lexicon displays an explicit empty state alongside clearly labeled app-generated illustrative patterns.
- **Single-Browser Storage**: Because data is stored in IndexedDB without cloud sync, saved vocabulary stays on the specific browser profile where it was created.
- **Deferred Features**: Reading Mode, Writing Lab, and cloud sync are intentionally out of scope for this MVP.

---

## Contributing

Contributions are welcome:

1. Fork the repository.
2. Create a feature branch (`git checkout -b feat/your-improvement`).
3. Keep changes focused, preserve existing TypeScript types, and avoid adding paid/keyed API dependencies.
4. Verify with `npx tsc --noEmit` and `npm run build` inside `lexicon/`.
5. Open a Pull Request describing the change and how it was tested.

---

## License

No license file has been added to this repository yet. If you plan to distribute Lexicon as open-source software, adding an **MIT License** (`LICENSE` at the repository root) is recommended.
