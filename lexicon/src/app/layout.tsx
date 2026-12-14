import type { Metadata } from "next";
import { Inter, Merriweather, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

const merriweather = Merriweather({
  variable: "--font-merriweather",
  subsets: ["latin"],
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
  display: "swap",
});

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
    <html lang="en" className={`${inter.variable} ${merriweather.variable} ${jetbrainsMono.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col bg-background text-foreground">
        {children}
      </body>
    </html>
  );
}