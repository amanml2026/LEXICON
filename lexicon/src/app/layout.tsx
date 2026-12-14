import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Lexicon - Personal English Vocabulary & Fluency Learning",
  description: "A powerful personal English learning workspace for vocabulary building, pronunciation practice, and language mastery.",
  keywords: ["English learning", "vocabulary", "dictionary", "pronunciation", "spaced repetition", "language learning"],
  authors: [{ name: "Lexicon" }],
  openGraph: {
    title: "Lexicon - Personal English Vocabulary & Fluency Learning",
    description: "A powerful personal English learning workspace for vocabulary building, pronunciation practice, and language mastery.",
    type: "website",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col bg-background text-foreground font-sans">
        {children}
      </body>
    </html>
  );
}