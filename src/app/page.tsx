"use client";

import Image from "next/image";
import { useState, useRef } from "react";

const steps = [
  {
    n: "01",
    title: "Upload Knowledge Base",
    desc: "Upload your KB documents. The pipeline parses them and extracts Q&A pairs to build structured test cases automatically.",
  },
  {
    n: "02",
    title: "Generate Test Cases",
    desc: "AI generates test cases from the KB — including in-KB questions, out-of-KB checks, dialect variations, and edge cases.",
  },
  {
    n: "03",
    title: "Simulate Live Calls",
    desc: "A voice agent dials the bot's number, speaks each test question, and records the response — fully unattended, in parallel.",
  },
  {
    n: "04",
    title: "Score Transcripts",
    desc: "An AI judge scores each answer as correct, partial, or wrong using a fixed rubric. Critical failures halt the run immediately.",
  },
  {
    n: "05",
    title: "Report & Retest",
    desc: "A pass/fail report is generated automatically. Failed cases are queued for retest. Human review is limited to flagged items only.",
  },
];

export default function Home() {
  const [files, setFiles] = useState<File[]>([]);
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const formRef = useRef<HTMLDivElement>(null);

  const accepted = [".pdf", ".docx", ".doc", ".txt", ".xlsx", ".csv"];

  function addFiles(incoming: FileList | null) {
    if (!incoming) return;
    const next = Array.from(incoming).filter((f) => !files.find((e) => e.name === f.name));
    setFiles((prev) => [...prev, ...next]);
  }

  function removeFile(name: string) {
    setFiles((prev) => prev.filter((f) => f.name !== name));
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    setDragging(false);
    addFiles(e.dataTransfer.files);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (files.length === 0) return;
    alert(`${files.length} file(s) queued for processing.`);
  }

  function scrollToForm() {
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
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

      {/* Hero / Steps section */}
      <section className="relative overflow-hidden px-6 py-20" style={{ background: "linear-gradient(135deg, #0075BE 0%, #005691 100%)" }}>
        {/* Watermark */}
        <div className="absolute inset-0 flex items-center justify-end pr-8 pointer-events-none select-none">
          <Image src="/ist-logo.png" alt="" width={420} height={297} className="opacity-[0.06]" aria-hidden="true" />
        </div>

        <div className="relative max-w-4xl mx-auto">
          <p className="text-xs font-semibold tracking-widest uppercase text-blue-200 mb-3">
            Quality Management · IST Networks
          </p>
          <h1 className="text-4xl sm:text-5xl font-bold text-white leading-tight mb-4 max-w-2xl">
            Voice Bot Test Automation
          </h1>
          <p className="text-blue-100 text-lg max-w-xl mb-12 leading-relaxed">
            From knowledge base to pass/fail report — fully automated, end-to-end IVR testing.
          </p>

          {/* Steps */}
          <div className="grid sm:grid-cols-5 gap-3 mb-12">
            {steps.map((s, i) => (
              <div key={s.n} className="relative">
                {/* Connector line */}
                {i < steps.length - 1 && (
                  <div className="hidden sm:block absolute top-5 left-full w-3 h-px bg-white/20 z-10" />
                )}
                <div className="bg-white/10 hover:bg-white/15 transition-colors rounded-xl p-4 h-full border border-white/10">
                  <span className="text-xs font-black text-blue-200 mb-2 block">{s.n}</span>
                  <p className="text-sm font-semibold text-white leading-snug">{s.title}</p>
                </div>
              </div>
            ))}
          </div>

          {/* CTA */}
          <button
            onClick={scrollToForm}
            className="inline-flex items-center gap-2 bg-white text-sm font-semibold px-8 py-3.5 rounded-full transition-opacity hover:opacity-90"
            style={{ color: "#0075BE" }}
          >
            Start Test Automation
            <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 13.5 12 21m0 0-7.5-7.5M12 21V3" />
            </svg>
          </button>
        </div>
      </section>

      {/* Step details */}
      <section className="px-6 py-16 bg-white border-b border-gray-100">
        <div className="max-w-4xl mx-auto grid sm:grid-cols-5 gap-6">
          {steps.map((s) => (
            <div key={s.n}>
              <span className="text-2xl font-black" style={{ color: "#0075BE" }}>{s.n}</span>
              <h3 className="text-sm font-semibold text-gray-900 mt-1 mb-2">{s.title}</h3>
              <p className="text-xs text-gray-500 leading-relaxed">{s.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Upload form */}
      <div ref={formRef} className="px-6 py-20 relative overflow-hidden flex-1 flex items-center justify-center">
        {/* Watermark */}
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none select-none">
          <Image src="/ist-logo.png" alt="" width={600} height={424} className="opacity-[0.04]" aria-hidden="true" />
        </div>

        <div className="w-full max-w-2xl relative">
          <div className="mb-8">
            <h2 className="text-2xl font-bold text-gray-900 mb-2">
              Upload Knowledge Base
            </h2>
            <p className="text-sm text-gray-500">
              Upload your KB files to begin. Accepted formats: PDF, DOCX, TXT, XLSX, CSV.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Drop zone */}
            <div
              onClick={() => inputRef.current?.click()}
              onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
              onDragLeave={() => setDragging(false)}
              onDrop={handleDrop}
              className={`relative cursor-pointer rounded-xl border-2 border-dashed transition-colors px-8 py-14 text-center ${
                dragging
                  ? "border-[#0075BE] bg-blue-50"
                  : "border-gray-200 bg-white hover:border-[#0075BE] hover:bg-blue-50/40"
              }`}
            >
              <input
                ref={inputRef}
                type="file"
                multiple
                accept={accepted.join(",")}
                className="sr-only"
                onChange={(e) => addFiles(e.target.files)}
              />
              <div className="flex flex-col items-center gap-3 pointer-events-none">
                <svg className="w-10 h-10 text-gray-300" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 16v-8m0 0-3 3m3-3 3 3M4.5 19.5h15a1.5 1.5 0 0 0 0-3h-15a1.5 1.5 0 0 0 0 3Z" />
                </svg>
                <div>
                  <p className="text-sm font-medium text-gray-700">
                    Drop files here or{" "}
                    <span style={{ color: "#0075BE" }}>browse</span>
                  </p>
                  <p className="text-xs text-gray-400 mt-1">PDF, DOCX, TXT, XLSX, CSV</p>
                </div>
              </div>
            </div>

            {/* File list */}
            {files.length > 0 && (
              <ul className="space-y-2">
                {files.map((f) => (
                  <li key={f.name} className="flex items-center justify-between bg-white rounded-lg border border-gray-100 px-4 py-3 text-sm">
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="shrink-0 text-xs font-bold uppercase px-2 py-0.5 rounded" style={{ background: "#e8f3fb", color: "#0075BE" }}>
                        {f.name.split(".").pop()}
                      </span>
                      <span className="truncate text-gray-700">{f.name}</span>
                    </div>
                    <div className="flex items-center gap-3 shrink-0 ml-4">
                      <span className="text-xs text-gray-400">{(f.size / 1024).toFixed(0)} KB</span>
                      <button type="button" onClick={() => removeFile(f.name)} className="text-gray-300 hover:text-red-400 transition-colors" aria-label="Remove file">
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" />
                        </svg>
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}

            {/* Submit */}
            <button
              type="submit"
              disabled={files.length === 0}
              className="w-full py-3 rounded-full text-sm font-semibold text-white transition-opacity disabled:opacity-40"
              style={{ backgroundColor: "#0075BE" }}
            >
              {files.length === 0 ? "Add files to continue" : `Process ${files.length} file${files.length > 1 ? "s" : ""}`}
            </button>
          </form>
        </div>
      </div>

      {/* Footer */}
      <footer className="py-6 px-6 text-center text-xs text-gray-300 border-t border-gray-100">
        IST Networks — a Teleperformance Company
      </footer>
    </div>
  );
}
