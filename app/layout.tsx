import type { Metadata } from "next";
import { Space_Grotesk } from "next/font/google";
import "./globals.css";

const spaceGrotesk = Space_Grotesk({
  variable: "--font-space-grotesk",
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "EraseMark — SOTA AI Watermark Remover",
  description:
    "Remove watermarks from images instantly using AI. Powered by LaMa inpainting and OWLv2 detection. Auto + Manual modes. Free SOTA tool.",
  keywords: ["watermark remover", "AI image cleaner", "remove watermark online", "LaMa inpainting"],
  openGraph: {
    title: "EraseMark — SOTA AI Watermark Remover",
    description: "Remove watermarks from images instantly using State-of-the-Art AI.",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={`${spaceGrotesk.variable} antialiased`}>
        {children}
      </body>
    </html>
  );
}
