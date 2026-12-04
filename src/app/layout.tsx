import type { Metadata, Viewport } from "next";
import { IBM_Plex_Mono, Inter, Inter_Tight } from "next/font/google";
import "./globals.css";

const body = Inter({ subsets: ["latin"], variable: "--font-body", display: "swap" });
const display = Inter_Tight({ subsets: ["latin"], weight: ["600", "800", "900"], variable: "--font-display", display: "swap" });
const mono = IBM_Plex_Mono({ subsets: ["latin"], weight: ["400", "500"], variable: "--font-mono", display: "swap" });

export const metadata: Metadata = {
  title: { default: "Realify: Real or AI?", template: "%s · Realify" },
  description: "One image. Ten seconds. Is it a real photo or made by AI? One wrong answer and it's game over.",
  openGraph: {
    title: "Realify: Real or AI?",
    description: "Can you tell a real photo from an AI image? How long can you keep your streak alive?",
    type: "website",
  },
};

export const viewport: Viewport = { themeColor: "#15133B", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${body.variable} ${display.variable} ${mono.variable}`}>
      <body>{children}</body>
    </html>
  );
}
