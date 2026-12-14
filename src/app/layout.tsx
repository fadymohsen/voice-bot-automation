import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Voice Bot Test Automation | IST Networks",
  description:
    "Upload your knowledge base and let IST Networks' automated pipeline generate test cases, simulate live calls, score transcripts, and produce pass/fail reports — end-to-end, no manual steps.",
  openGraph: {
    title: "Voice Bot Test Automation | IST Networks",
    description:
      "Upload your knowledge base and let IST Networks' automated pipeline generate test cases, simulate live calls, score transcripts, and produce pass/fail reports — end-to-end, no manual steps.",
    type: "website",
    siteName: "IST Networks — a Teleperformance Company",
  },
  twitter: {
    card: "summary_large_image",
    title: "Voice Bot Test Automation | IST Networks",
    description:
      "Upload your knowledge base and let IST Networks' automated pipeline generate test cases, simulate live calls, score transcripts, and produce pass/fail reports — end-to-end, no manual steps.",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
