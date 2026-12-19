import type { Metadata, Viewport } from "next";
import { Mona_Sans } from "next/font/google";
import "./globals.css";
import { setLocale, t } from "@/i18n/generated";

// GitHub's own open typeface: the year is told in the letters it was lived in
const mona = Mona_Sans({
  subsets: ["latin"],
  axes: ["wdth"],
  variable: "--font-mona",
});

export const viewport: Viewport = { viewportFit: "cover" };

export async function generateMetadata(): Promise<Metadata> {
  await setLocale();
  return { title: t.story.meta.title, description: t.story.meta.description };
}

export default async function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang={await setLocale()}
      className={`${mona.variable} font-sans antialiased`}
    >
      <body>{children}</body>
    </html>
  );
}
