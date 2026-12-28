"use client";

import Image from "next/image";
import { useState, useEffect, Suspense } from "react";
import { useSearchParams } from "next/navigation";

const STEPS = [
  { n: "01", title: "Upload Knowledge Base" },
  { n: "02", title: "Generate Test Cases" },
  { n: "03", title: "Run Live Calls" },
  { n: "04", title: "Score Transcripts" },
  { n: "05", title: "Share Your Feedback" },
];

const ACTIVE = "04";
const API = process.env.NEXT_PUBLIC_API_URL ?? "https://voice-bot-api-production.up.railway.app";
const PIPELINE_KEY = "pipeline_session";

function loadPipeline() {
  if (typeof window === "undefined") return {} as Record<string, string>;
  try { return JSON.parse(localStorage.getItem(PIPELINE_KEY) ?? "{}") as Record<string, string>; } catch { return {}; }
}

type Score = "correct" | "partial" | "wrong" | "pending";
type Filter = "all" | Score;

interface TestCase {
  id: string;
  testName: string;
  description: string;
  question: string;
  expectedAnswer: string;
  actualTranscript: string;
  score: Score;
  scoreReason: string;
  isEdgeCase: boolean;
  isOutOfScope: boolean;
  koreSessionId: string | null;
  callDurationSeconds: number | null;
}

const SCORE_CONFIG: Record<Score, { label: string; bg: string; text: string }> = {
  correct: { label: "Correct", bg: "bg-green-100", text: "text-green-700" },
  partial: { label: "Partial", bg: "bg-amber-100", text: "text-amber-700" },
  wrong:   { label: "Wrong",   bg: "bg-red-100",   text: "text-red-600"   },
  pending: { label: "Pending", bg: "bg-gray-100",  text: "text-gray-500"  },
};

function ScoreTranscriptsContent() {
  const params = useSearchParams();
  const saved = typeof window !== "undefined" ? loadPipeline() : {};
  const testRunId = params.get("testRunId") ?? saved.testRunId ?? "";
  const kbName    = params.get("kbName")    ?? saved.kbName    ?? "Knowledge Base";

  const [testCases, setTestCases] = useState<TestCase[]>([]);
  const [loading, setLoading]     = useState(true);
  const [error, setError]         = useState<string | null>(null);
  const [filter, setFilter]       = useState<Filter>("all");
  const [expanded, setExpanded]   = useState<Set<string>>(new Set());
  const [dlScored, setDlScored]   = useState(false);

  useEffect(() => {
    if (!testRunId) { setLoading(false); setError("No run ID provided."); return; }
    fetch(`${API}/api/pipeline/test-cases/${testRunId}`)
      .then(r => r.ok ? r.json() : Promise.reject(r.statusText))
      .then((data: TestCase[]) => setTestCases(data))
      .catch(() => setError("Failed to load test cases."))
      .finally(() => setLoading(false));
  }, [testRunId]);

  async function downloadFile(url: string, filename: string, setFlag: (v: boolean) => void) {
    if (!testRunId) return;
    setFlag(true);
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error();
      const blob = await res.blob();
      const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(blob), download: filename });
      document.body.appendChild(a); a.click(); document.body.removeChild(a);
    } catch { /* silent */ } finally { setFlag(false); }
  }

  function toggleExpand(id: string) {
    setExpanded(prev => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n; });
  }

  const counts = { correct: 0, partial: 0, wrong: 0, pending: 0 };
  for (const tc of testCases) counts[tc.score] = (counts[tc.score] ?? 0) + 1;
  const scored   = counts.correct + counts.partial + counts.wrong;
  const passRate = scored > 0 ? Math.round((counts.correct / scored) * 100) : null;
  const filtered = filter === "all" ? testCases : testCases.filter(tc => tc.score === filter);

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      {/* Header */}
      <header className="bg-white border-b border-gray-100 px-6 py-0 sticky top-0 z-10">
        <div className="max-w-6xl mx-auto flex items-center justify-between h-16">
          <a href="/"><Image src="/ist-logo.png" alt="IST Networks" width={56} height={40} priority /></a>
          <div className="text-right">
            <p className="text-sm font-semibold text-gray-800 leading-tight">Voice Bot Test Automation</p>
            <p className="text-xs text-gray-400 leading-tight">Quality Management</p>
          </div>
        </div>
      </header>

      {/* Breadcrumb */}
      <div className="px-6 py-4 border-b border-gray-100 bg-white">
        <div className="max-w-6xl mx-auto flex items-center gap-2 text-xs text-gray-400 flex-wrap">
          <a href="/" className="hover:text-gray-600">Home</a>
          {[
            { label: "Step 01 · Upload", href: "/step-1-upload-docs" },
            { label: "Step 02 · Generate", href: "#" },
            { label: "Step 03 · Run Live Calls", href: `/step-3-simulate-calls?testRunId=${testRunId}&kbName=${encodeURIComponent(kbName)}` },
          ].map(({ label, href }) => (
            <>
              <svg key={label + "chevron"} className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="m8.25 4.5 7.5 7.5-7.5 7.5" /></svg>
              <a key={label} href={href} className="hover:text-gray-600">{label}</a>
            </>
          ))}
          <svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="m8.25 4.5 7.5 7.5-7.5 7.5" /></svg>
          <span style={{ color: "#0075BE" }} className="font-semibold">Step 04 · Score Transcripts</span>
        </div>
      </div>

      <div className="flex-1 px-6 py-12 relative overflow-hidden">
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none select-none">
          <Image src="/ist-logo.png" alt="" width={600} height={424} className="opacity-[0.04]" aria-hidden="true" />
        </div>

        <div className="relative max-w-6xl mx-auto flex gap-12 items-start">

          {/* Sidebar */}
          <aside className="hidden md:block w-56 shrink-0 pt-2">
            <p className="text-xs font-semibold text-gray-400 uppercase tracking-widest mb-6">Pipeline Steps</p>
            <ol className="relative">
              {STEPS.map((s, i) => {
                const isActive = s.n === ACTIVE;
                const isDone   = i < STEPS.findIndex(x => x.n === ACTIVE);
                return (
                  <li key={s.n} className="relative flex gap-3 pb-6 last:pb-0">
                    {i < STEPS.length - 1 && <div className="absolute left-[14px] top-7 w-px h-full" style={{ background: isDone ? "#0075BE" : "#e5e7eb" }} />}
                    <div className="relative shrink-0 w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold"
                      style={isActive || isDone ? { background: "#0075BE", color: "#fff" } : { background: "#fff", color: "#9ca3af", border: "2px solid #e5e7eb" }}>
                      {isDone ? <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="m4.5 12.75 6 6 9-13.5" /></svg> : s.n}
                    </div>
                    <div className="pt-0.5">
                      <p className="text-sm font-semibold leading-snug" style={{ color: isActive ? "#0075BE" : isDone ? "#374151" : "#9ca3af" }}>{s.title}</p>
                    </div>
                  </li>
                );
              })}
            </ol>
          </aside>

          {/* Main */}
          <div className="flex-1 min-w-0 space-y-8">
            <div>
              <span className="text-xs font-bold" style={{ color: "#0075BE" }}>04</span>
              <h2 className="text-2xl font-bold text-gray-900 mt-1 mb-2">Score Transcripts</h2>
              <p className="text-sm text-gray-500">
                Review the scored results from your live call run. Each test case shows the bot&apos;s actual response scored against the expected answer.
              </p>
            </div>

            {/* Results */}
            {loading && (
              <div className="flex items-center gap-3 text-sm text-gray-500">
                <svg className="w-4 h-4 animate-spin" style={{ color: "#0075BE" }} fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" />
                </svg>
                Loading results...
              </div>
            )}

            {error && <p className="text-xs text-red-500 bg-red-50 border border-red-100 rounded-lg px-4 py-3">{error}</p>}

            {!loading && !error && testCases.length === 0 && (
              <div className="bg-white border border-gray-100 rounded-xl px-6 py-10 text-center">
                <p className="text-sm text-gray-400 mb-3">No results yet.</p>
                <a
                  href={`/step-3-simulate-calls?testRunId=${testRunId}&kbName=${encodeURIComponent(kbName)}`}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full text-sm font-semibold text-white transition-opacity hover:opacity-90"
                  style={{ backgroundColor: "#0075BE" }}
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="m15.75 19.5-7.5-7.5 7.5-7.5" /></svg>
                  Go to Step 3 — Run Live Calls
                </a>
              </div>
            )}

            {!loading && !error && testCases.length > 0 && (
              <>
                {/* Summary bar */}
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                  {[
                    { label: "Total",     value: testCases.length, color: "text-gray-800" },
                    { label: "Correct",   value: counts.correct,   color: "text-green-700" },
                    { label: "Partial",   value: counts.partial,   color: "text-amber-700" },
                    { label: "Wrong",     value: counts.wrong,     color: "text-red-600" },
                    { label: "Pass rate", value: passRate != null ? `${passRate}%` : "—", color: passRate != null && passRate >= 80 ? "text-green-700" : "text-red-600" },
                  ].map(({ label, value, color }) => (
                    <div key={label} className="bg-white border border-gray-100 rounded-xl px-4 py-3 text-center shadow-sm">
                      <p className={`text-2xl font-bold ${color}`}>{value}</p>
                      <p className="text-xs text-gray-400 mt-0.5">{label}</p>
                    </div>
                  ))}
                </div>

                {/* Action bar */}
                <div className="flex items-center justify-between flex-wrap gap-3">
                  <div className="flex gap-1 bg-white border border-gray-100 rounded-xl p-1">
                    {(["all", "correct", "partial", "wrong", "pending"] as Filter[]).map(f => (
                      <button
                        key={f}
                        onClick={() => setFilter(f)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${filter === f ? "text-white shadow-sm" : "text-gray-500 hover:text-gray-700"}`}
                        style={filter === f ? { backgroundColor: "#0075BE" } : {}}
                      >
                        {f === "all" ? `All (${testCases.length})` : `${f.charAt(0).toUpperCase() + f.slice(1)} (${counts[f as Score]})`}
                      </button>
                    ))}
                  </div>
                  <button
                    onClick={() => downloadFile(
                      `${API}/api/pipeline/test-cases/${testRunId}/scored-export`,
                      `scored-report-${testRunId.slice(0, 8)}.xlsx`,
                      setDlScored,
                    )}
                    disabled={dlScored}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-full text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-60"
                    style={{ backgroundColor: "#0075BE" }}
                  >
                    {dlScored
                      ? <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" /></svg>
                      : <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75V16.5M16.5 12 12 16.5m0 0L7.5 12m4.5 4.5V3" /></svg>}
                    {dlScored ? "Preparing..." : "Download Scored Report"}
                  </button>
                </div>

                {/* Results table */}
                <div className="rounded-xl border border-gray-200 overflow-hidden shadow-sm">
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs border-collapse" style={{ minWidth: 860 }}>
                      <thead>
                        <tr style={{ background: "#0075BE" }}>
                          <th className="w-8 px-2 py-2.5 text-center text-[10px] font-semibold text-blue-100 select-none border-r border-blue-400" style={{ background: "#005fa3" }}>#</th>
                          <th className="px-3 py-2.5 text-left text-[11px] font-semibold text-white border-r border-blue-400 w-16">TC-ID</th>
                          <th className="px-3 py-2.5 text-left text-[11px] font-semibold text-white border-r border-blue-400 w-20">Type</th>
                          <th className="px-3 py-2.5 text-left text-[11px] font-semibold text-white border-r border-blue-400 w-16">Score</th>
                          <th className="px-3 py-2.5 text-left text-[11px] font-semibold text-white border-r border-blue-400">Question</th>
                          <th className="px-3 py-2.5 text-left text-[11px] font-semibold text-white border-r border-blue-400">Score Reason</th>
                          <th className="px-3 py-2.5 text-left text-[11px] font-semibold text-white w-6"></th>
                        </tr>
                      </thead>
                      <tbody>
                        {filtered.map((tc, i) => {
                          const tcId    = `TC-${String(testCases.indexOf(tc) + 1).padStart(3, "0")}`;
                          const isEven  = i % 2 === 1;
                          const sc      = SCORE_CONFIG[tc.score] ?? SCORE_CONFIG.pending;
                          const isOpen  = expanded.has(tc.id);
                          const type    = tc.isOutOfScope ? "Out of scope" : tc.isEdgeCase ? "Edge case" : "In scope";
                          const typeCls = tc.isOutOfScope ? "bg-red-100 text-red-600" : tc.isEdgeCase ? "bg-amber-100 text-amber-700" : "bg-green-100 text-green-700";
                          const border  = "#d1d5db";
                          const bg      = isEven ? "#f0f7ff" : "#ffffff";

                          return (
                            <>
                              <tr key={tc.id} style={{ background: bg }} className="hover:brightness-[0.97] transition-all">
                                <td className="text-center text-[10px] text-gray-400 font-mono px-2 py-2.5 align-middle select-none" style={{ borderRight: `1px solid ${border}`, borderBottom: `1px solid ${border}`, background: "#f9fafb" }}>{i + 1}</td>
                                <td className="px-3 py-2.5 font-mono font-bold align-middle" style={{ color: "#0075BE", borderRight: `1px solid ${border}`, borderBottom: `1px solid ${border}` }}>{tcId}</td>
                                <td className="px-3 py-2.5 align-middle" style={{ borderRight: `1px solid ${border}`, borderBottom: `1px solid ${border}` }}>
                                  <span className={`inline-block px-1.5 py-0.5 rounded text-[10px] font-bold ${typeCls}`}>{type}</span>
                                </td>
                                <td className="px-3 py-2.5 align-middle" style={{ borderRight: `1px solid ${border}`, borderBottom: `1px solid ${border}` }}>
                                  <span className={`inline-block px-1.5 py-0.5 rounded text-[10px] font-bold ${sc.bg} ${sc.text}`}>{sc.label}</span>
                                </td>
                                <td className="px-3 py-2.5 text-gray-800 leading-relaxed align-middle" style={{ borderRight: `1px solid ${border}`, borderBottom: `1px solid ${border}` }}>{tc.question}</td>
                                <td className="px-3 py-2.5 text-gray-500 leading-relaxed align-middle" style={{ borderRight: `1px solid ${border}`, borderBottom: `1px solid ${border}` }}>{tc.scoreReason || "—"}</td>
                                <td className="px-2 py-2.5 align-middle text-center" style={{ borderBottom: `1px solid ${border}` }}>
                                  <button onClick={() => toggleExpand(tc.id)} className="text-gray-400 hover:text-gray-700 transition-colors">
                                    <svg className={`w-3.5 h-3.5 transition-transform ${isOpen ? "rotate-180" : ""}`} fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24">
                                      <path strokeLinecap="round" strokeLinejoin="round" d="m19.5 8.25-7.5 7.5-7.5-7.5" />
                                    </svg>
                                  </button>
                                </td>
                              </tr>
                              {isOpen && (
                                <tr key={tc.id + "-detail"} style={{ background: isEven ? "#e8f3fb" : "#f0f7ff" }}>
                                  <td colSpan={7} className="px-6 py-4" style={{ borderBottom: `1px solid ${border}` }}>
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                                      <div>
                                        <p className="font-semibold text-gray-700 mb-1">Expected Answer</p>
                                        <p className="text-gray-600 leading-relaxed bg-white rounded-lg border border-gray-100 px-3 py-2">{tc.expectedAnswer}</p>
                                      </div>
                                      <div>
                                        <p className="font-semibold text-gray-700 mb-1">Actual Bot Response</p>
                                        <p className="text-gray-600 leading-relaxed bg-white rounded-lg border border-gray-100 px-3 py-2 whitespace-pre-wrap">
                                          {tc.actualTranscript || <span className="text-gray-400 italic">No transcript captured</span>}
                                        </p>
                                      </div>
                                      {tc.koreSessionId && (
                                        <div className="md:col-span-2">
                                          <p className="font-semibold text-gray-700 mb-1">Session ID</p>
                                          <p className="font-mono text-gray-500 bg-white rounded-lg border border-gray-100 px-3 py-2">{tc.koreSessionId}</p>
                                        </div>
                                      )}
                                    </div>
                                  </td>
                                </tr>
                              )}
                            </>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                  <div className="flex items-center gap-6 px-4 py-2 bg-gray-50 border-t border-gray-200 text-[10px] text-gray-400">
                    <span>Showing: <strong className="text-gray-600">{filtered.length}</strong></span>
                    <span>Correct: <strong className="text-green-600">{counts.correct}</strong></span>
                    <span>Partial: <strong className="text-amber-600">{counts.partial}</strong></span>
                    <span>Wrong: <strong className="text-red-500">{counts.wrong}</strong></span>
                    <span>Pending: <strong className="text-gray-500">{counts.pending}</strong></span>
                  </div>
                </div>
              </>
            )}

            {/* Next */}
            <div className="flex justify-end pt-2">
              <a
                href={`/step-5-feedback?testRunId=${testRunId}&kbName=${encodeURIComponent(kbName)}&passRate=${passRate ?? ""}&total=${testCases.length}&passed=${counts.correct}`}
                className="px-6 py-2.5 rounded-full text-sm font-semibold text-white transition-opacity hover:opacity-90 flex items-center gap-1.5"
                style={{ backgroundColor: "#0075BE" }}
              >
                Next: Share Your Feedback
                <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="m8.25 4.5 7.5 7.5-7.5 7.5" /></svg>
              </a>
            </div>
          </div>
        </div>
      </div>

      {/* Step navigation */}
      <div className="bg-white border-t border-gray-100 px-6 py-4">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <a
            href={`/step-3-simulate-calls?testRunId=${testRunId}&kbName=${encodeURIComponent(kbName)}`}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full text-sm font-semibold border border-gray-200 text-gray-600 hover:border-gray-300 hover:bg-gray-50 transition-colors"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="m15.75 19.5-7.5-7.5 7.5-7.5" />
            </svg>
            Run Live Calls
          </a>
          <a
            href={`/step-5-feedback?testRunId=${testRunId}&kbName=${encodeURIComponent(kbName)}&passRate=${passRate ?? ""}&total=${testCases.length}&passed=${counts.correct}`}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full text-sm font-semibold text-white transition-opacity hover:opacity-90"
            style={{ backgroundColor: "#0075BE" }}
          >
            Share Feedback
            <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="m8.25 4.5 7.5 7.5-7.5 7.5" />
            </svg>
          </a>
        </div>
      </div>

      <footer className="py-6 px-6 text-center text-xs text-gray-300 border-t border-gray-100">
        IST Networks — a Teleperformance Company
      </footer>
    </div>
  );
}

export default function ScoreTranscripts() {
  return <Suspense><ScoreTranscriptsContent /></Suspense>;
}
