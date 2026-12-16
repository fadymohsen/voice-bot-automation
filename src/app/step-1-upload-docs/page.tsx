"use client";

import Image from "next/image";
import { useState, useRef } from "react";

const STEPS = [
  { n: "01", title: "Upload Knowledge Base" },
  { n: "02", title: "Generate Test Cases" },
  { n: "03", title: "Simulate Live Calls" },
  { n: "04", title: "Score Transcripts" },
  { n: "05", title: "Share Your Feedback" },
];

const ACTIVE = "01";

export default function UploadDocs() {
  const [files, setFiles] = useState<File[]>([]);
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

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

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      {/* Header */}
      <header className="bg-white border-b border-gray-100 px-6 py-0 sticky top-0 z-10">
        <div className="max-w-6xl mx-auto flex items-center justify-between h-16">
          <a href="/">
            <Image
              src="/ist-logo.png"
              alt="IST Networks — a Teleperformance Company"
              width={56}
              height={40}
              priority
            />
          </a>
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

      {/* Breadcrumb */}
      <div className="px-6 py-4 border-b border-gray-100 bg-white">
        <div className="max-w-6xl mx-auto flex items-center gap-2 text-xs text-gray-400">
          <a href="/" className="hover:text-gray-600 transition-colors">Home</a>
          <svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="m8.25 4.5 7.5 7.5-7.5 7.5" />
          </svg>
          <span style={{ color: "#0075BE" }} className="font-semibold">Step 01 · Upload Knowledge Base</span>
        </div>
      </div>

      {/* Main layout */}
      <div className="flex-1 px-6 py-12 relative overflow-hidden">
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none select-none">
          <Image src="/ist-logo.png" alt="" width={600} height={424} className="opacity-[0.04]" aria-hidden="true" />
        </div>

        <div className="relative max-w-6xl mx-auto flex gap-12 items-start">

          {/* Steps sidebar */}
          <aside className="hidden md:block w-56 shrink-0 pt-2">
            <p className="text-xs font-semibold text-gray-400 uppercase tracking-widest mb-6">Pipeline Steps</p>
            <ol className="relative">
              {STEPS.map((s, i) => {
                const isActive = s.n === ACTIVE;
                const isDone = i < STEPS.findIndex((x) => x.n === ACTIVE);
                return (
                  <li key={s.n} className="relative flex gap-3 pb-6 last:pb-0">
                    {/* Connector line */}
                    {i < STEPS.length - 1 && (
                      <div
                        className="absolute left-[14px] top-7 w-px h-full"
                        style={{ background: isDone ? "#0075BE" : "#e5e7eb" }}
                      />
                    )}
                    {/* Circle */}
                    <div
                      className="relative shrink-0 w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold ring-2 transition-all"
                      style={
                        isActive
                          ? { background: "#0075BE", color: "#fff", ringColor: "#0075BE" }
                          : isDone
                          ? { background: "#0075BE", color: "#fff", ringColor: "#0075BE" }
                          : { background: "#fff", color: "#9ca3af", borderColor: "#e5e7eb" }
                      }
                    >
                      {isDone ? (
                        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" d="m4.5 12.75 6 6 9-13.5" />
                        </svg>
                      ) : (
                        s.n
                      )}
                    </div>
                    {/* Label */}
                    <div className="pt-0.5">
                      <p
                        className="text-sm font-semibold leading-snug"
                        style={{ color: isActive ? "#0075BE" : isDone ? "#374151" : "#9ca3af" }}
                      >
                        {s.title}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ol>
          </aside>

          {/* Upload form */}
          <div className="flex-1 min-w-0">
            <div className="mb-8">
              <span className="text-xs font-bold" style={{ color: "#0075BE" }}>01</span>
              <h2 className="text-2xl font-bold text-gray-900 mt-1 mb-2">
                Upload Knowledge Base
              </h2>
              <p className="text-sm text-gray-500">
                Upload your KB files to begin. The pipeline will parse them and generate structured test cases automatically. Accepted formats: PDF, DOCX, TXT, XLSX, CSV.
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
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 16.5V9.75m0 0 3 3m-3-3-3 3M6.75 19.5a4.5 4.5 0 0 1-1.41-8.775 5.25 5.25 0 0 1 10.233-2.33 3 3 0 0 1 3.758 3.848A3.752 3.752 0 0 1 18 19.5H6.75Z" />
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
      </div>

      {/* Footer */}
      <footer className="py-6 px-6 text-center text-xs text-gray-300 border-t border-gray-100">
        IST Networks — a Teleperformance Company
      </footer>
    </div>
  );
}
