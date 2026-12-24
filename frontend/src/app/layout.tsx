import type { Metadata } from "next";
import { Space_Grotesk, Bungee, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

const bungee = Bungee({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-display",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "Picksel — Atomic Age Photo Culling Lab",
    template: "%s · Picksel",
  },
  description:
    "Picksel adalah laboratorium seleksi foto bertenaga AI. Model machine learning menilai ketajaman, paparan, komposisi, dan kualitas teknis setiap foto — langsung di komputer Anda.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="id">
      <body
        className={`${spaceGrotesk.variable} ${bungee.variable} ${jetbrainsMono.variable} font-sans`}
      >
        {/* Without JS, scroll-reveal elements must still be visible. */}
        <noscript>
          <style>{`.reveal{opacity:1!important;transform:none!important}`}</style>
        </noscript>
        {children}
      </body>
    </html>
  );
}
