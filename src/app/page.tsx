"use client";

import Image from "next/image";
import { useState } from "react";

const steps = [
  {
    n: "01",
    title: "Upload Knowledge Base",
    icon: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 16.5V9.75m0 0 3 3m-3-3-3 3M6.75 19.5a4.5 4.5 0 0 1-1.41-8.775 5.25 5.25 0 0 1 10.233-2.33 3 3 0 0 1 3.758 3.848A3.752 3.752 0 0 1 18 19.5H6.75Z" />
      </svg>
    ),
    desc: "Start by uploading your KB documents. The pipeline reads through them, pulls out Q&A pairs, and turns everything into structured test cases ready to run.",
  },
  {
    n: "02",
    title: "Generate Test Cases",
    icon: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h3.75M9 15h3.75M9 18h3.75m3 .75H18a2.25 2.25 0 0 0 2.25-2.25V6.108c0-1.135-.845-2.098-1.976-2.192a48.424 48.424 0 0 0-1.123-.08m-5.801 0c-.065.21-.1.433-.1.664 0 .414.336.75.75.75h4.5a.75.75 0 0 0 .75-.75 2.25 2.25 0 0 0-.1-.664m-5.8 0A2.251 2.251 0 0 1 13.5 2.25H15c1.012 0 1.867.668 2.15 1.586m-5.8 0c-.376.023-.75.05-1.124.08C9.095 4.01 8.25 4.973 8.25 6.108V8.25m0 0H4.875c-.621 0-1.125.504-1.125 1.125v11.25c0 .621.504 1.125 1.125 1.125h9.75c.621 0 1.125-.504 1.125-1.125V9.375c0-.621-.504-1.125-1.125-1.125H8.25Z" />
      </svg>
    ),
    desc: "The AI builds a full set of test cases from your KB, covering questions the bot should know, things outside its scope, different dialects, and tricky edge cases.",
  },
  {
    n: "03",
    title: "Simulate Live Calls",
    icon: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 6.75c0 8.284 6.716 15 15 15h2.25a2.25 2.25 0 0 0 2.25-2.25v-1.372c0-.516-.351-.966-.852-1.091l-4.423-1.106c-.44-.11-.902.055-1.173.417l-.97 1.293c-.282.376-.769.542-1.21.38a12.035 12.035 0 0 1-7.143-7.143c-.162-.441.004-.928.38-1.21l1.293-.97c.363-.271.527-.734.417-1.173L6.963 3.102a1.125 1.125 0 0 0-1.091-.852H4.5A2.25 2.25 0 0 0 2.25 4.5v2.25Z" />
      </svg>
    ),
    desc: "A voice agent calls the bot's number, asks each test question out loud, and captures the response. The whole thing runs in parallel with no one watching over it.",
  },
  {
    n: "04",
    title: "Score Transcripts",
    icon: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75 11.25 15 15 9.75M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" />
      </svg>
    ),
    desc: "An AI judge goes through each response and marks it as correct, partial, or wrong based on a fixed rubric. If something critical fails, the run stops right away.",
  },
  {
    n: "05",
    title: "Share Your Feedback",
    icon: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M21.75 6.75v10.5a2.25 2.25 0 0 1-2.25 2.25h-15a2.25 2.25 0 0 1-2.25-2.25V6.75m19.5 0A2.25 2.25 0 0 0 19.5 4.5h-15a2.25 2.25 0 0 0-2.25 2.25m19.5 0v.243a2.25 2.25 0 0 1-1.07 1.916l-7.5 4.615a2.25 2.25 0 0 1-2.36 0L3.32 8.91a2.25 2.25 0 0 1-1.07-1.916V6.75" />
      </svg>
    ),
    desc: "Once your run is complete, let us know how it went. Your feedback helps us improve the pipeline and make future tests even more reliable.",
  },
];

export default function Home() {
  const [feedback, setFeedback] = useState({ name: "", message: "" });
  const [sent, setSent] = useState(false);

  function handleFeedbackSubmit(e: React.FormEvent) {
    e.preventDefault();
    const subject = encodeURIComponent("Voice Bot Test Automation Feedback");
    const body = encodeURIComponent(`Name: ${feedback.name}\n\n${feedback.message}`);
    window.location.href = `mailto:fady.mohsen@istnetworks.com?subject=${subject}&body=${body}`;
    setSent(true);
  }

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      {/* Header */}
      <header className="bg-white border-b border-gray-100 px-6 py-0 sticky top-0 z-10">
        <div className="max-w-4xl mx-auto flex items-center justify-between h-16">
          <Image
            src="/ist-logo.png"
            alt="IST Networks — a Teleperformance Company"
            width={56}
            height={40}
            priority
          />
          <div className="text-right">
            <p className="text-sm font-semibold text-gray-800 leading-tight">
              Voice Bot Test Automation
            </p>
            <p className="text-xs text-gray-400 leading-tight">
              Quality Management
            </p>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden px-6 py-20" style={{ background: "linear-gradient(135deg, #0075BE 0%, #005691 100%)" }}>
        <div className="absolute inset-0 flex items-center justify-end pr-8 pointer-events-none select-none">
          <Image src="/ist-logo.png" alt="" width={420} height={297} className="opacity-[0.06]" aria-hidden="true" />
        </div>
        <div className="relative max-w-4xl mx-auto">
          <p className="text-xs font-semibold tracking-widest uppercase text-blue-200 mb-3">
            Quality Management · IST Networks
          </p>
          <h1 className="text-4xl sm:text-5xl font-bold text-white leading-tight mb-6 max-w-2xl">
            Voice Bot Test Automation
          </h1>
          <a
            href="/step-1-upload-docs"
            className="inline-flex items-center gap-2 bg-white text-sm font-semibold px-8 py-3.5 rounded-full transition-opacity hover:opacity-90"
            style={{ color: "#0075BE" }}
          >
            Start Test Automation
            <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5 21 12m0 0-7.5 7.5M21 12H3" />
            </svg>
          </a>
        </div>
      </section>

      {/* Pipeline steps */}
      <section className="px-6 py-16 bg-white border-b border-gray-100">
        <div className="max-w-4xl mx-auto grid grid-cols-1 gap-8">
          {steps.map((s) => (
            <div key={s.n} className="flex gap-4 items-start">
              <div
                className="shrink-0 w-10 h-10 rounded-full flex items-center justify-center"
                style={{ background: "#e8f3fb", color: "#0075BE" }}
              >
                {s.icon}
              </div>
              <div>
                <span className="text-sm font-bold" style={{ color: "#0075BE" }}>{s.n}</span>
                <h3 className="text-base font-semibold text-gray-900 mt-0.5 mb-1">{s.title}</h3>
                <p className="text-sm text-gray-500 leading-relaxed">{s.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Feedback form — Step 05 */}
      <div className="px-6 py-20 relative overflow-hidden flex-1 flex items-center justify-center">
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none select-none">
          <Image src="/ist-logo.png" alt="" width={600} height={424} className="opacity-[0.04]" aria-hidden="true" />
        </div>

        <div className="w-full max-w-2xl relative">
          <div className="mb-8">
            <h2 className="text-2xl font-bold text-gray-900 mb-2">Share Your Feedback</h2>
            <p className="text-sm text-gray-500">
              How did the test run go? Let us know what worked, what did not, and anything you would like to see improved.
            </p>
          </div>

          {sent ? (
            <div className="rounded-xl border border-gray-100 bg-white px-8 py-10 text-center">
              <div
                className="w-12 h-12 rounded-full flex items-center justify-center mx-auto mb-4"
                style={{ background: "#e8f3fb", color: "#0075BE" }}
              >
                <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75 11.25 15 15 9.75M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" />
                </svg>
              </div>
              <p className="text-sm font-semibold text-gray-900 mb-1">Your email client is opening</p>
              <p className="text-xs text-gray-400">Your feedback will be sent to fady.mohsen@istnetworks.com</p>
            </div>
          ) : (
            <form onSubmit={handleFeedbackSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1.5">
                  Your Name <span className="text-red-400">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={feedback.name}
                  onChange={(e) => setFeedback((p) => ({ ...p, name: e.target.value }))}
                  placeholder="Enter your name"
                  className="w-full border border-gray-200 rounded-lg px-4 py-2.5 text-sm text-gray-800 bg-white focus:outline-none focus:border-[#0075BE] transition-colors"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1.5">
                  Your Feedback <span className="text-red-400">*</span>
                </label>
                <textarea
                  required
                  rows={5}
                  value={feedback.message}
                  onChange={(e) => setFeedback((p) => ({ ...p, message: e.target.value }))}
                  placeholder="Tell us how the test run went, what worked well, and anything you'd like us to improve..."
                  className="w-full border border-gray-200 rounded-lg px-4 py-2.5 text-sm text-gray-800 bg-white focus:outline-none focus:border-[#0075BE] transition-colors resize-none"
                />
              </div>
              <button
                type="submit"
                className="w-full py-3 rounded-full text-sm font-semibold text-white transition-opacity hover:opacity-90"
                style={{ backgroundColor: "#0075BE" }}
              >
                Send Feedback
              </button>
            </form>
          )}
        </div>
      </div>

      {/* Footer */}
      <footer className="py-6 px-6 text-center text-xs text-gray-300 border-t border-gray-100">
        IST Networks — a Teleperformance Company
      </footer>
    </div>
  );
}
