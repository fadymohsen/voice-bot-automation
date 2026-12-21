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

const ACTIVE = "03";
const API = process.env.NEXT_PUBLIC_API_URL ?? "https://voice-bot-api-production.up.railway.app";

const VOICES = [
  { label: "Arabic — Female (Fatima)", value: "ar-AE-FatimaNeural" },
  { label: "Arabic — Male (Hamdan)", value: "ar-AE-HamdanNeural" },
  { label: "Arabic SA — Female (Zariyah)", value: "ar-SA-ZariyahNeural" },
  { label: "Arabic SA — Male (Hamed)", value: "ar-SA-HamedNeural" },
  { label: "English UK — Male (Ryan)", value: "en-GB-RyanNeural" },
  { label: "English US — Female (Jenny)", value: "en-US-JennyNeural" },
];

type RunStatus = "pending" | "running" | "passed" | "failed";

interface StatusData {
  status: RunStatus;
  totalCases: number;
  passedCases: number;
  failedCases: number;
  passRate: number | null;
  avgCallDurationSeconds: number | null;
}

function SimulateCallsContent() {
  const params = useSearchParams();
  const testRunId = params.get("testRunId") ?? "";
  const kbName = params.get("kbName") ?? "Knowledge Base";
  const count = parseInt(params.get("count") ?? "0", 10);

  const [voice, setVoice] = useState("ar-AE-FatimaNeural");
  const [flow, setFlow] = useState("");
  const [downloading, setDownloading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [status, setStatus] = useState<StatusData | null>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Poll run status every 5 seconds
  useEffect(() => {
    if (!testRunId) return;

    async function poll() {
      try {
        const res = await fetch(`${API}/api/pipeline/run-status/${testRunId}`);
        if (!res.ok) return;
        const data: StatusData = await res.json();
        setStatus(data);
        if (data.status === "passed" || data.status === "failed") {
          if (pollRef.current) clearInterval(pollRef.current);
        }
      } catch { /* ignore network errors */ }
    }

    poll();
    pollRef.current = setInterval(poll, 5000);
    return () => { if (pollRef.current) clearInterval(pollRef.current); };
  }, [testRunId]);

  async function handleDownloadScenarios() {
    if (!testRunId || downloading) return;
    setDownloading(true);
    try {
      const res = await fetch(`${API}/api/pipeline/kore-scenarios/${testRunId}?voice=${encodeURIComponent(voice)}`);
      if (!res.ok) throw new Error("Failed to download");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `kore-scenarios-${testRunId.slice(0, 8)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch { /* silent */ }
    finally { setDownloading(false); }
  }

  function getCommand() {
    const flowPart = flow.trim() ? `--flow "${flow.trim()}"` : `--flow "Main Voice Flow"`;
    return `node scripts/run-kore-calls.mjs --testRunId ${testRunId} ${flowPart} --run smoke_${testRunId.slice(0, 6)}`;
  }

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(getCommand());
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch { /* ignore */ }
  }

  const isDone = status?.status === "passed" || status?.status === "failed";
  const isRunning = status?.status === "running";

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      {/* Header */}
      <header className="bg-white border-b border-gray-100 px-6 py-0 sticky top-0 z-10">
        <div className="max-w-6xl mx-auto flex items-center justify-between h-16">
          <a href="/">
            <Image src="/ist-logo.png" alt="IST Networks — a Teleperformance Company" width={56} height={40} priority />
          </a>
          <div className="text-right">
            <p className="text-sm font-semibold text-gray-800 leading-tight">Voice Bot Test Automation</p>
            <p className="text-xs text-gray-400 leading-tight">Quality Management</p>
          </div>
        </div>
      </header>

      {/* Breadcrumb */}
      <div className="px-6 py-4 border-b border-gray-100 bg-white">
        <div className="max-w-6xl mx-auto flex items-center gap-2 text-xs text-gray-400">
          <a href="/" className="hover:text-gray-600 transition-colors">Home</a>
          <svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="m8.25 4.5 7.5 7.5-7.5 7.5" /></svg>
          <a href="/step-1-upload-docs" className="hover:text-gray-600 transition-colors">Step 01 · Upload</a>
          <svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="m8.25 4.5 7.5 7.5-7.5 7.5" /></svg>
          <span className="hover:text-gray-600 transition-colors cursor-pointer" onClick={() => history.back()}>Step 02 · Generate</span>
          <svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="m8.25 4.5 7.5 7.5-7.5 7.5" /></svg>
          <span style={{ color: "#0075BE" }} className="font-semibold">Step 03 · Simulate Live Calls</span>
        </div>
      </div>

      {/* Main */}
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
                const isDoneStep = i < STEPS.findIndex((x) => x.n === ACTIVE);
                return (
                  <li key={s.n} className="relative flex gap-3 pb-6 last:pb-0">
                    {i < STEPS.length - 1 && (
                      <div className="absolute left-[14px] top-7 w-px h-full" style={{ background: isDoneStep ? "#0075BE" : "#e5e7eb" }} />
                    )}
                    <div
                      className="relative shrink-0 w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold"
                      style={isActive || isDoneStep ? { background: "#0075BE", color: "#fff" } : { background: "#fff", color: "#9ca3af", border: "2px solid #e5e7eb" }}
                    >
                      {isDoneStep ? (
                        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="m4.5 12.75 6 6 9-13.5" /></svg>
                      ) : s.n}
                    </div>
                    <div className="pt-0.5">
                      <p className="text-sm font-semibold leading-snug" style={{ color: isActive ? "#0075BE" : isDoneStep ? "#374151" : "#9ca3af" }}>{s.title}</p>
                    </div>
                  </li>
                );
              })}
            </ol>
          </aside>

          {/* Content */}
          <div className="flex-1 min-w-0 space-y-6">
            <div>
              <span className="text-xs font-bold" style={{ color: "#0075BE" }}>03</span>
              <h2 className="text-2xl font-bold text-gray-900 mt-1 mb-2">Simulate Live Calls</h2>
              <p className="text-sm text-gray-500">
                Run real voice calls against your Kore XO bot through the builder&apos;s test panel. The local runner places each call, records the bot&apos;s response, and submits results back for scoring.
              </p>
            </div>

            {/* Run info card */}
            <div className="bg-white border border-gray-100 rounded-xl px-5 py-4 flex items-center gap-4">
              <div className="w-9 h-9 rounded-full shrink-0 flex items-center justify-center" style={{ background: "#e8f3fb", color: "#0075BE" }}>
                <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h3.75M9 15h3.75M9 18h3.75m3 .75H18a2.25 2.25 0 0 0 2.25-2.25V6.108c0-1.135-.845-2.098-1.976-2.192a48.424 48.424 0 0 0-1.123-.08m-5.801 0c-.065.21-.1.433-.1.664 0 .414.336.75.75.75h4.5a.75.75 0 0 0 .75-.75 2.25 2.25 0 0 0-.1-.664m-5.8 0A2.251 2.251 0 0 1 13.5 2.25H15c1.012 0 1.867.668 2.15 1.586m-5.8 0c-.376.023-.75.05-1.124.08C9.095 4.01 8.25 4.973 8.25 6.108V8.25m0 0H4.875c-.621 0-1.125.504-1.125 1.125v11.25c0 .621.504 1.125 1.125 1.125h9.75c.621 0 1.125-.504 1.125-1.125V9.375c0-.621-.504-1.125-1.125-1.125H8.25ZM6.75 12h.008v.008H6.75V12Zm0 3h.008v.008H6.75V15Zm0 3h.008v.008H6.75V18Z" />
                </svg>
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-gray-900 truncate">{kbName}</p>
                <p className="text-xs text-gray-400 mt-0.5 font-mono">Run ID: {testRunId.slice(0, 8)} · {count} test case{count !== 1 ? "s" : ""}</p>
              </div>
              {/* Live status pill */}
              {status && (
                <span className={`shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold ${
                  status.status === "passed" ? "bg-green-100 text-green-700" :
                  status.status === "failed" ? "bg-red-100 text-red-600" :
                  status.status === "running" ? "bg-blue-100 text-blue-700" :
                  "bg-gray-100 text-gray-500"
                }`}>
                  {(status.status === "pending" || status.status === "running") && (
                    <span className={`w-1.5 h-1.5 rounded-full ${status.status === "running" ? "bg-blue-500 animate-pulse" : "bg-gray-400"}`} />
                  )}
                  {status.status === "passed" && <svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="m4.5 12.75 6 6 9-13.5" /></svg>}
                  {status.status === "failed" && <svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" /></svg>}
                  {status.status.charAt(0).toUpperCase() + status.status.slice(1)}
                </span>
              )}
            </div>

            {/* Results panel — shown once done */}
            {isDone && status && (
              <div className={`rounded-xl border px-6 py-5 ${status.status === "passed" ? "border-green-100 bg-green-50" : "border-red-100 bg-red-50"}`}>
                <p className={`text-sm font-bold mb-3 ${status.status === "passed" ? "text-green-700" : "text-red-600"}`}>
                  {status.status === "passed" ? "All calls scored — run passed" : "Run complete — some calls failed"}
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                  {[
                    { label: "Total", value: status.totalCases },
                    { label: "Passed", value: status.passedCases, color: "text-green-700" },
                    { label: "Failed", value: status.failedCases, color: "text-red-600" },
                    { label: "Pass rate", value: status.passRate != null ? `${Math.round(status.passRate)}%` : "—" },
                  ].map(({ label, value, color }) => (
                    <div key={label} className="bg-white rounded-lg border border-gray-100 px-4 py-3 text-center">
                      <p className={`text-xl font-bold ${color ?? "text-gray-800"}`}>{value}</p>
                      <p className="text-xs text-gray-400 mt-0.5">{label}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Running indicator */}
            {isRunning && (
              <div className="rounded-xl border border-blue-100 bg-blue-50 px-6 py-4 flex items-center gap-3">
                <svg className="w-5 h-5 animate-spin shrink-0" style={{ color: "#0075BE" }} fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" />
                </svg>
                <div>
                  <p className="text-sm font-semibold" style={{ color: "#0075BE" }}>Results are being scored...</p>
                  <p className="text-xs text-blue-400 mt-0.5">The page will update automatically when done.</p>
                </div>
              </div>
            )}

            {/* Setup section — always visible until done */}
            {!isDone && (
              <>
                {/* Step 1: prereqs */}
                <div className="bg-white border border-gray-100 rounded-xl overflow-hidden">
                  <div className="px-5 py-3 border-b border-gray-100 flex items-center gap-2">
                    <span className="w-5 h-5 rounded-full text-[10px] font-bold flex items-center justify-center text-white shrink-0" style={{ background: "#0075BE" }}>1</span>
                    <p className="text-sm font-semibold text-gray-800">Start the browser bridge</p>
                  </div>
                  <div className="px-5 py-4 space-y-2">
                    <p className="text-xs text-gray-500">Open the bot in Kore Builder (Chrome, signed in, window visible), then run:</p>
                    <div className="bg-gray-900 rounded-lg px-4 py-3 font-mono text-xs text-green-400 select-all">
                      node ~/.claude/skills/kore-xo-testing/scripts/bridge/cdpd.mjs
                    </div>
                    <p className="text-xs text-gray-400">Chrome will ask you to click <strong>Allow</strong> once.</p>
                  </div>
                </div>

                {/* Step 2: configure + run */}
                <div className="bg-white border border-gray-100 rounded-xl overflow-hidden">
                  <div className="px-5 py-3 border-b border-gray-100 flex items-center gap-2">
                    <span className="w-5 h-5 rounded-full text-[10px] font-bold flex items-center justify-center text-white shrink-0" style={{ background: "#0075BE" }}>2</span>
                    <p className="text-sm font-semibold text-gray-800">Configure &amp; run the calls</p>
                  </div>
                  <div className="px-5 py-5 space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {/* Voice selector */}
                      <div>
                        <label className="block text-xs font-semibold text-gray-700 mb-1.5">Caller voice (TTS)</label>
                        <select
                          value={voice}
                          onChange={e => setVoice(e.target.value)}
                          className="w-full px-3 py-2.5 border border-gray-200 rounded-lg text-sm text-gray-800 focus:outline-none focus:border-[#0075BE] bg-white"
                        >
                          {VOICES.map(v => (
                            <option key={v.value} value={v.value}>{v.label}</option>
                          ))}
                        </select>
                      </div>
                      {/* Flow name */}
                      <div>
                        <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                          Voice flow name <span className="text-gray-400 font-normal">(in Kore builder)</span>
                        </label>
                        <input
                          type="text"
                          value={flow}
                          onChange={e => setFlow(e.target.value)}
                          placeholder="e.g. Main Voice Flow"
                          className="w-full px-3 py-2.5 border border-gray-200 rounded-lg text-sm text-gray-800 focus:outline-none focus:border-[#0075BE]"
                        />
                      </div>
                    </div>

                    {/* Download scenarios */}
                    <div className="flex items-center gap-3 flex-wrap">
                      <button
                        onClick={handleDownloadScenarios}
                        disabled={downloading}
                        className="inline-flex items-center gap-2 px-4 py-2 rounded-full text-sm font-semibold border border-gray-200 text-gray-700 hover:border-[#0075BE] hover:text-[#0075BE] transition-colors disabled:opacity-50"
                      >
                        {downloading ? (
                          <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" /></svg>
                        ) : (
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75V16.5M16.5 12 12 16.5m0 0L7.5 12m4.5 4.5V3" /></svg>
                        )}
                        Download scenarios.json
                      </button>
                      <p className="text-xs text-gray-400">Optional — the runner fetches it automatically</p>
                    </div>

                    {/* Command */}
                    <div>
                      <p className="text-xs font-semibold text-gray-700 mb-1.5">Run from your project root:</p>
                      <div className="relative bg-gray-900 rounded-lg px-4 py-3 font-mono text-xs text-green-400 select-all pr-24 break-all">
                        {getCommand()}
                        <button
                          onClick={handleCopy}
                          className="absolute right-3 top-1/2 -translate-y-1/2 px-2.5 py-1 rounded text-[10px] font-semibold transition-colors"
                          style={{ background: copied ? "#0075BE" : "#374151", color: "#fff" }}
                        >
                          {copied ? "Copied!" : "Copy"}
                        </button>
                      </div>
                    </div>

                    <p className="text-xs text-gray-400 leading-relaxed">
                      The runner will place {count} call{count !== 1 ? "s" : ""} through the Kore builder, then post results back here automatically. This page polls every 5 seconds and will update when scoring is complete.
                    </p>
                  </div>
                </div>
              </>
            )}

            {/* Next button */}
            {isDone && (
              <div className="flex justify-end pt-2">
                <a
                  href={`/step-4-score-transcripts?testRunId=${testRunId}&kbName=${encodeURIComponent(kbName)}`}
                  className="px-6 py-2.5 rounded-full text-sm font-semibold text-white transition-opacity hover:opacity-90 flex items-center gap-1.5"
                  style={{ backgroundColor: "#0075BE" }}
                >
                  Next: Score Transcripts
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="m8.25 4.5 7.5 7.5-7.5 7.5" /></svg>
                </a>
              </div>
            )}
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

export default function SimulateCalls() {
  return (
    <Suspense>
      <SimulateCallsContent />
    </Suspense>
  );
}
