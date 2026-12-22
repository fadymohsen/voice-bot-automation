"use client";

import Image from "next/image";
import { useState, useEffect, useRef, Suspense } from "react";
import { useSearchParams } from "next/navigation";

const STEPS = [
  { n: "01", title: "Upload Knowledge Base" },
  { n: "02", title: "Generate Test Cases" },
  { n: "03", title: "Simulate Live Calls" },
  { n: "04", title: "Score Transcripts" },
  { n: "05", title: "Share Your Feedback" },
];

const ACTIVE = "02";
const API = process.env.NEXT_PUBLIC_API_URL ?? "https://voice-bot-api-production.up.railway.app";
const PIPELINE_KEY = "pipeline_session";

function loadPipeline() {
  if (typeof window === "undefined") return {} as Record<string, string>;
  try { return JSON.parse(localStorage.getItem(PIPELINE_KEY) ?? "{}") as Record<string, string>; } catch { return {}; }
}

function savePipeline(patch: Record<string, unknown>) {
  if (typeof window === "undefined") return;
  try {
    const cur = JSON.parse(localStorage.getItem(PIPELINE_KEY) ?? "{}");
    localStorage.setItem(PIPELINE_KEY, JSON.stringify({ ...cur, ...patch }));
  } catch { /* ignore */ }
}

const DEFAULT_GUIDELINES = `- Generate at least 2 variations per question (direct and rephrased).
- Include edge cases for ambiguous or multi-part questions.
- For out-of-scope topics, the expected answer should indicate the bot redirects or declines.
- Keep questions concise and representative of real user utterances.`;

type Mode = "generate" | "upload";

interface TestCase {
  testName: string;
  description: string;
  question: string;
  expectedAnswer: string;
  isEdgeCase: boolean;
  isOutOfScope: boolean;
}

function GenerateTestCasesContent() {
  const params = useSearchParams();
  const saved = typeof window !== "undefined" ? loadPipeline() : {};
  const kbId   = params.get("kbId")   ?? saved.kbId   ?? "";
  const kbName = params.get("kbName") ?? saved.kbName ?? "Knowledge Base";
  const filesParam = params.get("files") ?? "";
  const savedFiles = saved.uploadedFiles ? String(saved.uploadedFiles).split(",").filter(Boolean) : [];
  const uploadedFiles = filesParam ? filesParam.split(",").filter(Boolean) : savedFiles;

  const [mode, setMode] = useState<Mode>("generate");
  const [guidelines, setGuidelines] = useState(DEFAULT_GUIDELINES);
  const [loading, setLoading] = useState(false);
  const [stopped, setStopped] = useState(false);
  const [progress, setProgress] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [testRunId, setTestRunId] = useState<string | null>(null);
  const [testCases, setTestCases] = useState<TestCase[]>([]);
  const [downloading, setDownloading] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  // Upload mode state
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploadDragging, setUploadDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // On mount: if a previous testRunId is saved, reload those test cases automatically
  useEffect(() => {
    const prevRunId = params.get("testRunId") ?? saved.testRunId ?? "";
    if (!prevRunId) return;
    setTestRunId(prevRunId);
    fetch(`${API}/api/pipeline/test-cases/${prevRunId}`)
      .then(r => r.ok ? r.json() : Promise.reject())
      .then((data: TestCase[]) => { if (data.length > 0) setTestCases(data); })
      .catch(() => { /* silent — user can regenerate */ });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!kbId) setError("No knowledge base selected. Please go back to Step 1.");
  }, [kbId]);

  async function handleGenerate(e: React.FormEvent) {
    e.preventDefault();
    if (!kbId || loading) return;
    setLoading(true);
    setStopped(false);
    setError(null);
    setTestCases([]);
    setTestRunId(null);

    const controller = new AbortController();
    abortRef.current = controller;

    const messages = [
      "Reading uploaded files...",
      "Extracting Q&A pairs from documents...",
      "Sending to Claude for test case generation...",
      "Applying your guidelines...",
      "Finalising test cases...",
    ];
    let msgIdx = 0;
    setProgress(messages[0]);
    const ticker = setInterval(() => {
      msgIdx = (msgIdx + 1) % messages.length;
      setProgress(messages[msgIdx]);
    }, 4000);

    try {
      const res = await fetch(`${API}/api/pipeline/generate-test-cases`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kbId, guidelines }),
        signal: controller.signal,
      });

      if (!res.ok) {
        const text = await res.text().catch(() => "Generation failed");
        let msg = text;
        try { msg = JSON.parse(text).message ?? text; } catch { /* not JSON */ }
        if (msg.toLowerCase().includes("could not extract")) {
          msg = "The uploaded files are no longer available on the server (this happens after a redeployment). Please go back to Step 01 and re-upload your files.";
        }
        throw new Error(msg);
      }

      const data = await res.json();
      setTestRunId(data.testRunId);
      setTestCases(data.testCases ?? []);
      savePipeline({ testRunId: data.testRunId, count: String((data.testCases ?? []).length) });
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") {
        setStopped(true);
      } else {
        setError(err instanceof Error ? err.message : "Generation failed. Please try again.");
      }
    } finally {
      clearInterval(ticker);
      setProgress("");
      setLoading(false);
      abortRef.current = null;
    }
  }

  function handleStop() {
    abortRef.current?.abort();
  }

  async function handleDownload() {
    if (!testRunId || downloading) return;
    setDownloading(true);
    try {
      const res = await fetch(`${API}/api/pipeline/test-cases/${testRunId}/export`);
      if (!res.ok) throw new Error("Export failed");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `test-cases-${testRunId.slice(0, 8)}.xlsx`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch {
      // silent — user will see nothing happened, can retry
    } finally {
      setDownloading(false);
    }
  }

  async function handleUpload() {
    if (!uploadFile || loading) return;
    setLoading(true);
    setError(null);
    setTestCases([]);
    setTestRunId(null);
    try {
      const form = new FormData();
      form.append("file", uploadFile);
      form.append("kbName", kbName);
      const res = await fetch(`${API}/api/pipeline/upload-test-cases`, {
        method: "POST",
        body: form,
      });
      if (!res.ok) {
        const text = await res.text().catch(() => "Upload failed");
        let msg = text;
        try { msg = JSON.parse(text).message ?? text; } catch { /* not JSON */ }
        throw new Error(msg);
      }
      const data = await res.json();
      setTestRunId(data.testRunId);
      setTestCases(data.testCases ?? []);
      savePipeline({ testRunId: data.testRunId, count: String((data.testCases ?? []).length) });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  const inScope = testCases.filter((t) => !t.isOutOfScope);
  const outOfScope = testCases.filter((t) => t.isOutOfScope);
  const edgeCases = testCases.filter((t) => t.isEdgeCase);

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
          <a href="/step-1-upload-docs" className="hover:text-gray-600 transition-colors">Step 01 · Upload</a>
          <svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="m8.25 4.5 7.5 7.5-7.5 7.5" />
          </svg>
          <span style={{ color: "#0075BE" }} className="font-semibold">Step 02 · Generate Test Cases</span>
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
                    {i < STEPS.length - 1 && (
                      <div
                        className="absolute left-[14px] top-7 w-px h-full"
                        style={{ background: isDone ? "#0075BE" : "#e5e7eb" }}
                      />
                    )}
                    <div
                      className="relative shrink-0 w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold transition-all"
                      style={
                        isActive || isDone
                          ? { background: "#0075BE", color: "#fff" }
                          : { background: "#fff", color: "#9ca3af", border: "2px solid #e5e7eb" }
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

          {/* Main content */}
          <div className="flex-1 min-w-0">
            <div className="mb-8">
              <span className="text-xs font-bold" style={{ color: "#0075BE" }}>02</span>
              <h2 className="text-2xl font-bold text-gray-900 mt-1 mb-2">
                Test Cases
              </h2>
              <p className="text-sm text-gray-500">
                Generate test cases automatically with Claude, or upload your own file.
              </p>

              {/* Tab switcher */}
              <div className="mt-5 flex gap-1 p-1 bg-gray-100 rounded-xl w-fit">
                <button
                  type="button"
                  onClick={() => { setMode("generate"); setError(null); }}
                  className="px-4 py-2 rounded-lg text-sm font-semibold transition-all"
                  style={mode === "generate"
                    ? { backgroundColor: "#0075BE", color: "#fff", boxShadow: "0 1px 4px rgba(0,117,190,0.25)" }
                    : { color: "#6b7280" }}
                >
                  Generate with Claude
                </button>
                <button
                  type="button"
                  onClick={() => { setMode("upload"); setError(null); }}
                  className="px-4 py-2 rounded-lg text-sm font-semibold transition-all"
                  style={mode === "upload"
                    ? { backgroundColor: "#0075BE", color: "#fff", boxShadow: "0 1px 4px rgba(0,117,190,0.25)" }
                    : { color: "#6b7280" }}
                >
                  Upload Test Cases
                </button>
              </div>
            </div>

            {/* KB info card */}
            {kbId && (
              <div className="mb-6 bg-white border border-gray-100 rounded-xl px-5 py-4 space-y-3">
                <div className="flex items-start gap-3">
                  <div className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0" style={{ background: "#e8f3fb", color: "#0075BE" }}>
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 0 0-3.375-3.375h-1.5A1.125 1.125 0 0 1 13.5 7.125v-1.5a3.375 3.375 0 0 0-3.375-3.375H8.25m0 12.75h7.5m-7.5 3H12M10.5 2.25H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 0 0-9-9Z" />
                    </svg>
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-gray-900 leading-snug">{kbName}</p>
                    <p className="text-xs text-gray-400 mt-0.5 font-mono">ID: {kbId.slice(0, 8)}</p>
                  </div>
                </div>
                {uploadedFiles.length > 0 && (
                  <div className="flex flex-wrap gap-2 pt-1 border-t border-gray-50">
                    {uploadedFiles.map(name => (
                      <span key={name} className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs text-gray-600 bg-gray-50 border border-gray-100">
                        <svg className="w-3 h-3 text-gray-400" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 0 0-3.375-3.375h-1.5A1.125 1.125 0 0 1 13.5 7.125v-1.5a3.375 3.375 0 0 0-3.375-3.375H8.25m2.25 0H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 0 0-9-9Z" />
                        </svg>
                        {name}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Error */}
            {error && (
              <div className="mb-6 bg-red-50 border border-red-100 rounded-lg px-4 py-3 flex items-start justify-between gap-4">
                <p className="text-xs text-red-500 leading-relaxed">{error}</p>
                {error.includes("re-upload") && (
                  <a
                    href="/step-1-upload-docs"
                    className="shrink-0 text-xs font-semibold text-white px-3 py-1.5 rounded-full transition-opacity hover:opacity-90"
                    style={{ backgroundColor: "#0075BE" }}
                  >
                    Go to Step 01
                  </a>
                )}
              </div>
            )}

            {/* Results */}
            {testCases.length > 0 ? (
              <div className="space-y-6">
                {/* Action bar */}
                <div className="flex items-center justify-between flex-wrap gap-3">
                  <p className="text-sm text-gray-500">
                    {testCases.length} test cases generated · run ID: <span className="font-mono text-gray-700">{testRunId?.slice(0, 8)}</span>
                  </p>
                  <div className="flex gap-3 flex-wrap">
                    <button
                      onClick={() => { setTestCases([]); setTestRunId(null); setUploadFile(null); savePipeline({ testRunId: "", count: "0" }); }}
                      className="px-4 py-2 rounded-full text-sm font-semibold border border-gray-200 text-gray-600 hover:border-gray-300 transition-colors"
                    >
                      {mode === "upload" ? "Re-upload" : "Regenerate"}
                    </button>
                    <button
                      onClick={handleDownload}
                      disabled={downloading}
                      className="px-4 py-2 rounded-full text-sm font-semibold border border-gray-200 text-gray-700 hover:border-gray-300 transition-opacity disabled:opacity-60 flex items-center gap-1.5"
                    >
                      {downloading ? (
                        <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" />
                        </svg>
                      ) : (
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75V16.5M16.5 12 12 16.5m0 0L7.5 12m4.5 4.5V3" />
                        </svg>
                      )}
                      {downloading ? "Preparing..." : "Download Excel"}
                    </button>
                    <a
                      href={`/step-3-simulate-calls?testRunId=${testRunId}&kbName=${encodeURIComponent(kbName)}&count=${testCases.length}`}
                      className="px-4 py-2 rounded-full text-sm font-semibold text-white transition-opacity hover:opacity-90 flex items-center gap-1.5"
                      style={{ backgroundColor: "#0075BE" }}
                    >
                      Next: Simulate Calls
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="m8.25 4.5 7.5 7.5-7.5 7.5" />
                      </svg>
                    </a>
                  </div>
                </div>

                {/* Nav CTAs above the table */}
                <div className="flex items-center justify-between gap-3">
                  <a
                    href="/step-1-upload-docs"
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full text-sm font-semibold border border-gray-200 text-gray-600 hover:border-gray-300 hover:bg-gray-50 transition-colors"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="m15.75 19.5-7.5-7.5 7.5-7.5" />
                    </svg>
                    Upload
                  </a>
                  <a
                    href={`/step-3-simulate-calls?testRunId=${testRunId}&kbName=${encodeURIComponent(kbName)}&count=${testCases.length}`}
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full text-sm font-semibold text-white transition-opacity hover:opacity-90"
                    style={{ backgroundColor: "#0075BE" }}
                  >
                    Simulate Calls
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="m8.25 4.5 7.5 7.5-7.5 7.5" />
                    </svg>
                  </a>
                </div>

                {/* Excel-style test cases table */}
                <div className="rounded-xl border border-gray-200 overflow-hidden shadow-sm">
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs border-collapse" style={{ minWidth: 900 }}>
                      <thead>
                        <tr style={{ background: "#0075BE" }}>
                          {/* row-number gutter */}
                          <th className="w-8 border-r border-blue-400 px-2 py-2.5 text-center text-[10px] font-semibold text-blue-100 select-none" style={{ background: "#005fa3" }}>#</th>
                          <th className="border-r border-blue-400 px-3 py-2.5 text-left text-[11px] font-semibold text-white whitespace-nowrap w-20">TC-ID</th>
                          <th className="border-r border-blue-400 px-3 py-2.5 text-left text-[11px] font-semibold text-white whitespace-nowrap w-40">Test Name</th>
                          <th className="border-r border-blue-400 px-3 py-2.5 text-left text-[11px] font-semibold text-white w-20 whitespace-nowrap">Type</th>
                          <th className="border-r border-blue-400 px-3 py-2.5 text-left text-[11px] font-semibold text-white w-52">Description</th>
                          <th className="border-r border-blue-400 px-3 py-2.5 text-left text-[11px] font-semibold text-white">Steps / Question</th>
                          <th className="px-3 py-2.5 text-left text-[11px] font-semibold text-white">Expected Result / Answer</th>
                        </tr>
                      </thead>
                      <tbody>
                        {testCases.map((tc, i) => {
                          const tcId = `TC-${String(i + 1).padStart(3, "0")}`;
                          const isEven = i % 2 === 1;
                          const rowBg = isEven ? "#f0f7ff" : "#ffffff";
                          const borderColor = "#d1d5db";

                          const typeBadge = tc.isOutOfScope ? (
                            <span className="inline-block px-1.5 py-0.5 rounded text-[10px] font-bold bg-red-100 text-red-600">Out of scope</span>
                          ) : tc.isEdgeCase ? (
                            <span className="inline-block px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-700">Edge case</span>
                          ) : (
                            <span className="inline-block px-1.5 py-0.5 rounded text-[10px] font-bold bg-green-100 text-green-700">In scope</span>
                          );

                          return (
                            <tr
                              key={i}
                              style={{ background: rowBg }}
                              className="hover:brightness-[0.97] transition-all"
                            >
                              {/* row number */}
                              <td className="text-center text-[10px] text-gray-400 select-none font-mono px-2 py-2 align-top" style={{ borderRight: `1px solid ${borderColor}`, borderBottom: `1px solid ${borderColor}`, background: "#f9fafb" }}>
                                {i + 1}
                              </td>
                              <td className="px-3 py-2 align-top font-mono font-bold" style={{ color: "#0075BE", borderRight: `1px solid ${borderColor}`, borderBottom: `1px solid ${borderColor}` }}>
                                {tcId}
                              </td>
                              <td className="px-3 py-2 align-top font-semibold text-gray-800 leading-snug" style={{ borderRight: `1px solid ${borderColor}`, borderBottom: `1px solid ${borderColor}` }}>
                                {tc.testName}
                              </td>
                              <td className="px-3 py-2 align-top" style={{ borderRight: `1px solid ${borderColor}`, borderBottom: `1px solid ${borderColor}` }}>
                                {typeBadge}
                              </td>
                              <td className="px-3 py-2 align-top text-gray-600 leading-relaxed" style={{ borderRight: `1px solid ${borderColor}`, borderBottom: `1px solid ${borderColor}` }}>
                                {tc.description}
                              </td>
                              <td className="px-3 py-2 align-top text-gray-800 leading-relaxed" style={{ borderRight: `1px solid ${borderColor}`, borderBottom: `1px solid ${borderColor}` }}>
                                {tc.question}
                              </td>
                              <td className="px-3 py-2 align-top text-gray-600 leading-relaxed" style={{ borderBottom: `1px solid ${borderColor}` }}>
                                {tc.expectedAnswer}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                  {/* Footer row like Excel status bar */}
                  <div className="flex items-center gap-6 px-4 py-2 bg-gray-50 border-t border-gray-200 text-[10px] text-gray-400">
                    <span>Total: <strong className="text-gray-600">{testCases.length}</strong></span>
                    <span>In scope: <strong className="text-green-600">{inScope.length}</strong></span>
                    <span>Edge cases: <strong className="text-amber-600">{edgeCases.length}</strong></span>
                    <span>Out of scope: <strong className="text-red-500">{outOfScope.length}</strong></span>
                  </div>
                </div>
              </div>
            ) : mode === "generate" ? (
              /* Generate with Claude form */
              <form onSubmit={handleGenerate} className="space-y-6">
                <div className="bg-white rounded-xl border border-gray-100 p-6 space-y-4">
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-1.5">
                      Guidelines for Claude
                    </label>
                    <p className="text-xs text-gray-400 mb-3">
                      Describe how you want test cases generated — coverage, style, edge case focus, language preferences, etc.
                    </p>
                    <textarea
                      value={guidelines}
                      onChange={(e) => setGuidelines(e.target.value)}
                      disabled={loading}
                      rows={8}
                      placeholder="e.g. Focus on Arabic dialect variations. Include at least 3 edge cases per topic..."
                      className="w-full text-sm text-gray-800 border border-gray-200 rounded-lg px-4 py-3 resize-none focus:outline-none focus:border-[#0075BE] transition-colors disabled:opacity-50 disabled:bg-gray-50"
                    />
                  </div>
                </div>

                {stopped && (
                  <div className="rounded-xl border border-amber-100 bg-amber-50 px-5 py-4 flex items-center gap-3">
                    <svg className="w-4 h-4 shrink-0 text-amber-500" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126ZM12 15.75h.007v.008H12v-.008Z" />
                    </svg>
                    <p className="text-xs text-amber-700 font-medium">Generation stopped. Edit your guidelines and generate again.</p>
                  </div>
                )}

                {loading && (
                  <div className="rounded-xl border border-blue-100 bg-blue-50 px-6 py-5 flex items-center justify-between gap-4">
                    <div className="flex items-center gap-4">
                      <svg className="w-5 h-5 animate-spin shrink-0" style={{ color: "#0075BE" }} fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" />
                      </svg>
                      <div>
                        <p className="text-sm font-semibold" style={{ color: "#0075BE" }}>Claude is working...</p>
                        <p className="text-xs text-blue-400 mt-0.5">{progress}</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={handleStop}
                      className="shrink-0 px-4 py-2 rounded-full text-xs font-semibold border border-red-200 text-red-500 hover:bg-red-50 transition-colors"
                    >
                      Stop
                    </button>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={!kbId || loading}
                  className="w-full py-3 rounded-full text-sm font-semibold text-white transition-opacity disabled:opacity-40 flex items-center justify-center gap-2"
                  style={{ backgroundColor: "#0075BE" }}
                >
                  {loading ? (
                    <>
                      <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" />
                      </svg>
                      Generating...
                    </>
                  ) : stopped ? (
                    "Generate Again"
                  ) : (
                    "Generate Test Cases with Claude"
                  )}
                </button>
              </form>
            ) : (
              /* Upload Test Cases form */
              <div className="space-y-6">
                <div className="bg-white rounded-xl border border-gray-100 p-6 space-y-4">
                  <div>
                    <p className="text-sm font-semibold text-gray-700 mb-1">Accepted formats</p>
                    <p className="text-xs text-gray-400 mb-4">
                      Upload an <strong>.xlsx</strong>, <strong>.csv</strong>, or <strong>.json</strong> file.
                      Required column: <code className="bg-gray-100 px-1 rounded text-[11px]">question</code>.
                      Optional: <code className="bg-gray-100 px-1 rounded text-[11px]">testName</code>, <code className="bg-gray-100 px-1 rounded text-[11px]">description</code>, <code className="bg-gray-100 px-1 rounded text-[11px]">expectedAnswer</code>, <code className="bg-gray-100 px-1 rounded text-[11px]">type</code> (In scope / Edge case / Out of scope).
                    </p>

                    {/* Drop zone */}
                    <div
                      onDragOver={(e) => { e.preventDefault(); setUploadDragging(true); }}
                      onDragLeave={() => setUploadDragging(false)}
                      onDrop={(e) => {
                        e.preventDefault();
                        setUploadDragging(false);
                        const f = e.dataTransfer.files[0];
                        if (f) setUploadFile(f);
                      }}
                      onClick={() => fileInputRef.current?.click()}
                      className="cursor-pointer border-2 border-dashed rounded-xl px-6 py-10 flex flex-col items-center gap-3 transition-colors"
                      style={{ borderColor: uploadDragging ? "#0075BE" : "#d1d5db", background: uploadDragging ? "#e8f3fb" : "#fafafa" }}
                    >
                      <svg className="w-8 h-8" style={{ color: uploadDragging ? "#0075BE" : "#9ca3af" }} fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75V16.5m-13.5-9L12 3m0 0 4.5 4.5M12 3v13.5" />
                      </svg>
                      {uploadFile ? (
                        <div className="text-center">
                          <p className="text-sm font-semibold text-gray-800">{uploadFile.name}</p>
                          <p className="text-xs text-gray-400 mt-0.5">{(uploadFile.size / 1024).toFixed(1)} KB · click to change</p>
                        </div>
                      ) : (
                        <div className="text-center">
                          <p className="text-sm font-semibold text-gray-600">Drop file here or click to browse</p>
                          <p className="text-xs text-gray-400 mt-0.5">.xlsx · .csv · .json — max 10 MB</p>
                        </div>
                      )}
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept=".xlsx,.xls,.csv,.json"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) setUploadFile(f);
                        }}
                      />
                    </div>
                  </div>
                </div>

                {loading && (
                  <div className="rounded-xl border border-blue-100 bg-blue-50 px-6 py-5 flex items-center gap-4">
                    <svg className="w-5 h-5 animate-spin shrink-0" style={{ color: "#0075BE" }} fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" />
                    </svg>
                    <p className="text-sm font-semibold" style={{ color: "#0075BE" }}>Uploading and parsing file...</p>
                  </div>
                )}

                <button
                  type="button"
                  onClick={handleUpload}
                  disabled={!uploadFile || loading}
                  className="w-full py-3 rounded-full text-sm font-semibold text-white transition-opacity disabled:opacity-40 flex items-center justify-center gap-2"
                  style={{ backgroundColor: "#0075BE" }}
                >
                  {loading ? (
                    <>
                      <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" />
                      </svg>
                      Uploading...
                    </>
                  ) : (
                    <>
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75V16.5m-13.5-9L12 3m0 0 4.5 4.5M12 3v13.5" />
                      </svg>
                      Upload Test Cases
                    </>
                  )}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Step navigation */}
      <div className="bg-white border-t border-gray-100 px-6 py-4">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <a
            href="/step-1-upload-docs"
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full text-sm font-semibold border border-gray-200 text-gray-600 hover:border-gray-300 hover:bg-gray-50 transition-colors"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="m15.75 19.5-7.5-7.5 7.5-7.5" />
            </svg>
            Upload
          </a>
          <a
            href={testRunId && testCases.length > 0
              ? `/step-3-simulate-calls?testRunId=${testRunId}&kbName=${encodeURIComponent(kbName)}&count=${testCases.length}`
              : "#"}
            aria-disabled={!testRunId || testCases.length === 0}
            className={`inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full text-sm font-semibold text-white transition-opacity ${testRunId && testCases.length > 0 ? "hover:opacity-90" : "opacity-40 pointer-events-none cursor-not-allowed"}`}
            style={{ backgroundColor: "#0075BE" }}
          >
            Simulate Calls
            <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="m8.25 4.5 7.5 7.5-7.5 7.5" />
            </svg>
          </a>
        </div>
      </div>

      {/* Footer */}
      <footer className="py-6 px-6 text-center text-xs text-gray-300 border-t border-gray-100">
        IST Networks — a Teleperformance Company
      </footer>
    </div>
  );
}

export default function GenerateTestCases() {
  return (
    <Suspense>
      <GenerateTestCasesContent />
    </Suspense>
  );
}
