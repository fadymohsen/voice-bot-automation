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

const VOICES = [
  { label: "Arabic — Female (Fatima)", value: "ar-AE-FatimaNeural" },
  { label: "Arabic — Male (Hamdan)",   value: "ar-AE-HamdanNeural" },
  { label: "Arabic SA — Female (Zariyah)", value: "ar-SA-ZariyahNeural" },
  { label: "Arabic SA — Male (Hamed)", value: "ar-SA-HamedNeural" },
  { label: "English UK — Male (Ryan)", value: "en-GB-RyanNeural" },
  { label: "English US — Female (Jenny)", value: "en-US-JennyNeural" },
];

const LANGUAGES = [
  { label: "English (US)", value: "en-US" },
  { label: "English (UK)", value: "en-GB" },
  { label: "English (Australian)", value: "en-AU" },
  { label: "Arabic (Gulf)", value: "ar-AE" },
  { label: "Arabic (Egypt)", value: "ar-EG" },
  { label: "Arabic (Saudi)", value: "ar-SA" },
  { label: "French", value: "fr-FR" },
  { label: "Spanish (Spain)", value: "es-ES" },
  { label: "Spanish (Latin America)", value: "es-419" },
  { label: "German", value: "de-DE" },
  { label: "Portuguese (Brazil)", value: "pt-BR" },
  { label: "Italian", value: "it-IT" },
  { label: "Turkish", value: "tr-TR" },
  { label: "Hindi", value: "hi-IN" },
  { label: "Japanese", value: "ja-JP" },
  { label: "Mandarin Chinese", value: "zh-CN" },
];

const ACCENTS = [
  { label: "American Neutral", value: "american-neutral" },
  { label: "British RP", value: "british-rp" },
  { label: "Australian", value: "australian" },
  { label: "Indian English", value: "indian-english" },
  { label: "Gulf Arabic", value: "gulf-arabic" },
  { label: "Egyptian Arabic", value: "egyptian-arabic" },
  { label: "French-accented English", value: "french-accented" },
  { label: "Spanish-accented English", value: "spanish-accented" },
  { label: "German-accented English", value: "german-accented" },
  { label: "South African", value: "south-african" },
];

const SYSTEMS = [
  { label: "Genesys Cloud CX", value: "genesys", icon: "G" },
  { label: "Sprinklr Care", value: "sprinklr", icon: "S" },
  { label: "xCAI", value: "xcai", icon: "X" },
  { label: "Kore XO", value: "kore", icon: "K" },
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
  const saved = typeof window !== "undefined" ? loadPipeline() : {};
  const testRunId = params.get("testRunId") ?? saved.testRunId ?? "";
  const kbName    = params.get("kbName")   ?? saved.kbName    ?? "Knowledge Base";
  const count     = parseInt(params.get("count") ?? saved.count ?? "0", 10);

  const [voice, setVoice]           = useState("ar-AE-FatimaNeural");
  const [flow, setFlow]             = useState("");
  const [downloading, setDownloading] = useState(false);
  const [copied, setCopied]         = useState(false);
  const [koreOpen, setKoreOpen]     = useState(false);
  const [status, setStatus]         = useState<StatusData | null>(null);
  const [simulating, setSimulating] = useState(false);
  const [simError, setSimError]     = useState<string | null>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Pre-simulation config
  const [simLang,   setSimLang]   = useState(() => loadPipeline().simLang   ?? "");
  const [simAccent, setSimAccent] = useState(() => loadPipeline().simAccent ?? "");
  const [simSystem, setSimSystem] = useState(() => loadPipeline().simSystem ?? "");
  const [configDone, setConfigDone] = useState(() => !!(loadPipeline().simSystem));

  function handleConfirmConfig() {
    if (!simLang || !simAccent || !simSystem) return;
    savePipeline({ simLang, simAccent, simSystem });
    setConfigDone(true);
  }

  function handleRetry() {
    setStatus(null);
    setSimulating(false);
    setSimError(null);
    if (pollRef.current) clearInterval(pollRef.current);
  }

  // Poll run status every 5 s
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
          setSimulating(false);
          savePipeline({
            passRate: String(data.passRate ?? ""),
            passed: String(data.passedCases),
            total: String(data.totalCases),
          });
        }
      } catch { /* ignore */ }
    }
    poll();
    pollRef.current = setInterval(poll, 5000);
    return () => { if (pollRef.current) clearInterval(pollRef.current); };
  }, [testRunId]);

  async function handleClaudeSimulate() {
    if (simulating || !testRunId) return;
    setSimulating(true);
    setSimError(null);
    try {
      const res = await fetch(`${API}/api/pipeline/simulate-claude/${testRunId}`, { method: "POST" });
      if (!res.ok) throw new Error(await res.text().catch(() => "Failed to start simulation"));
    } catch (err) {
      setSimError(err instanceof Error ? err.message : "Failed to start simulation");
      setSimulating(false);
    }
  }

  async function handleDownloadScenarios() {
    if (downloading) return;
    setDownloading(true);
    try {
      const res = await fetch(`${API}/api/pipeline/kore-scenarios/${testRunId}?voice=${encodeURIComponent(voice)}`);
      if (!res.ok) throw new Error();
      const blob = await res.blob();
      const url  = URL.createObjectURL(blob);
      const a    = document.createElement("a");
      a.href = url; a.download = `kore-scenarios-${testRunId.slice(0, 8)}.json`;
      document.body.appendChild(a); a.click();
      document.body.removeChild(a); URL.revokeObjectURL(url);
    } catch { /* silent */ } finally { setDownloading(false); }
  }

  async function handleCopy() {
    const cmd = `node scripts/run-kore-calls.mjs --testRunId ${testRunId} --flow "${flow.trim() || "Main Voice Flow"}" --run smoke_${testRunId.slice(0, 6)}`;
    try { await navigator.clipboard.writeText(cmd); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* ignore */ }
  }

  const isDone    = status?.status === "passed" || status?.status === "failed";
  const isRunning = status?.status === "running";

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
          <svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="m8.25 4.5 7.5 7.5-7.5 7.5" /></svg>
          <a href="/step-1-upload-docs" className="hover:text-gray-600">Step 01 · Upload</a>
          <svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="m8.25 4.5 7.5 7.5-7.5 7.5" /></svg>
          <span className="cursor-pointer hover:text-gray-600" onClick={() => history.back()}>Step 02 · Generate</span>
          <svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="m8.25 4.5 7.5 7.5-7.5 7.5" /></svg>
          <span style={{ color: "#0075BE" }} className="font-semibold">Step 03 · Simulate Live Calls</span>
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
                const isActive  = s.n === ACTIVE;
                const isDoneStep = i < STEPS.findIndex(x => x.n === ACTIVE);
                return (
                  <li key={s.n} className="relative flex gap-3 pb-6 last:pb-0">
                    {i < STEPS.length - 1 && <div className="absolute left-[14px] top-7 w-px h-full" style={{ background: isDoneStep ? "#0075BE" : "#e5e7eb" }} />}
                    <div className="relative shrink-0 w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold"
                      style={isActive || isDoneStep ? { background: "#0075BE", color: "#fff" } : { background: "#fff", color: "#9ca3af", border: "2px solid #e5e7eb" }}>
                      {isDoneStep ? <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="m4.5 12.75 6 6 9-13.5" /></svg> : s.n}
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
          <div className="flex-1 min-w-0 space-y-5">
            <div>
              <span className="text-xs font-bold" style={{ color: "#0075BE" }}>03</span>
              <h2 className="text-2xl font-bold text-gray-900 mt-1 mb-2">Simulate Live Calls</h2>
              <p className="text-sm text-gray-500">
                Choose how to simulate the bot&apos;s responses — instantly with Claude or via a live Kore XO connection.
              </p>
            </div>

            {/* Run info */}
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
              {status && (
                <span className={`shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold ${
                  status.status === "passed" ? "bg-green-100 text-green-700" :
                  status.status === "failed" ? "bg-red-100 text-red-600" :
                  status.status === "running" ? "bg-blue-100 text-blue-700" :
                  "bg-gray-100 text-gray-500"
                }`}>
                  {(status.status === "pending" || status.status === "running") && <span className={`w-1.5 h-1.5 rounded-full ${status.status === "running" ? "bg-blue-500 animate-pulse" : "bg-gray-400"}`} />}
                  {status.status === "passed" && <svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="m4.5 12.75 6 6 9-13.5" /></svg>}
                  {status.status === "failed" && <svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" /></svg>}
                  {status.status.charAt(0).toUpperCase() + status.status.slice(1)}
                </span>
              )}
            </div>

            {/* Results */}
            {isDone && status && (
              <div className={`rounded-xl border px-6 py-5 ${status.status === "passed" ? "border-green-100 bg-green-50" : "border-red-100 bg-red-50"}`}>
                <p className={`text-sm font-bold mb-3 ${status.status === "passed" ? "text-green-700" : "text-red-600"}`}>
                  {status.status === "passed" ? "Simulation complete — run passed" : "Simulation complete — some calls failed"}
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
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
                {status.status === "failed" && (
                  <div className="mt-4 pt-4 border-t border-red-100 flex items-center justify-between gap-3 flex-wrap">
                    <p className="text-xs text-red-400">{status.failedCases} call{status.failedCases !== 1 ? "s" : ""} did not pass. You can retry to re-run the full simulation.</p>
                    <button
                      onClick={handleRetry}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold border border-red-200 text-red-600 hover:bg-red-50 transition-colors"
                    >
                      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0 3.181 3.183a8.25 8.25 0 0 0 13.803-3.7M4.031 9.865a8.25 8.25 0 0 1 13.803-3.7l3.181 3.182m0-4.991v4.99" /></svg>
                      Retry Simulation
                    </button>
                  </div>
                )}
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
                  <p className="text-sm font-semibold" style={{ color: "#0075BE" }}>Claude is simulating {count} call{count !== 1 ? "s" : ""}...</p>
                  <p className="text-xs text-blue-400 mt-0.5">Running {count} calls in batches of 5. This page updates automatically.</p>
                </div>
              </div>
            )}

            {/* ── Pre-simulation config ── */}
            {!configDone ? (
              <div className="bg-white border border-gray-100 rounded-xl overflow-hidden">
                <div className="px-5 py-4 border-b border-gray-100" style={{ background: "#f7fbff" }}>
                  <p className="text-sm font-bold text-gray-800">Configure Simulation</p>
                  <p className="text-xs text-gray-400 mt-0.5">Set the caller language, accent, and target system before running.</p>
                </div>
                <div className="px-5 py-5 space-y-5">
                  {/* Language + Accent row */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold mb-1.5" style={{ color: simLang ? "#0075BE" : "#374151" }}>Caller Language</label>
                      <select
                        value={simLang}
                        onChange={e => setSimLang(e.target.value)}
                        className="w-full px-3 py-2.5 rounded-lg text-sm focus:outline-none transition-all"
                        style={simLang
                          ? { border: "2px solid #0075BE", background: "#f0f7fd", color: "#0075BE", fontWeight: 600 }
                          : { border: "1.5px solid #d1d5db", background: "#fff", color: "#9ca3af" }}
                      >
                        <option value="" disabled style={{ color: "#9ca3af" }}>Select language…</option>
                        {LANGUAGES.map(l => <option key={l.value} value={l.value} style={{ color: "#111827", fontWeight: 400 }}>{l.label}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1.5" style={{ color: simAccent ? "#0075BE" : "#374151" }}>Caller Accent</label>
                      <select
                        value={simAccent}
                        onChange={e => setSimAccent(e.target.value)}
                        className="w-full px-3 py-2.5 rounded-lg text-sm focus:outline-none transition-all"
                        style={simAccent
                          ? { border: "2px solid #0075BE", background: "#f0f7fd", color: "#0075BE", fontWeight: 600 }
                          : { border: "1.5px solid #d1d5db", background: "#fff", color: "#9ca3af" }}
                      >
                        <option value="" disabled style={{ color: "#9ca3af" }}>Select accent…</option>
                        {ACCENTS.map(a => <option key={a.value} value={a.value} style={{ color: "#111827", fontWeight: 400 }}>{a.label}</option>)}
                      </select>
                    </div>
                  </div>

                  {/* System selector */}
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-2">Target System</label>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      {SYSTEMS.map(sys => (
                        <button
                          key={sys.value}
                          type="button"
                          onClick={() => setSimSystem(sys.value)}
                          className="flex flex-col items-center gap-2 px-3 py-4 rounded-xl border-2 text-sm font-semibold transition-all"
                          style={simSystem === sys.value
                            ? { borderColor: "#0075BE", background: "#e8f3fb", color: "#0075BE" }
                            : { borderColor: "#e5e7eb", background: "#fff", color: "#6b7280" }}
                        >
                          <span className={`w-9 h-9 rounded-full flex items-center justify-center text-sm font-bold ${
                            simSystem === sys.value ? "bg-[#0075BE] text-white" : "bg-gray-100 text-gray-500"
                          }`}>{sys.icon}</span>
                          {sys.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <button
                    onClick={handleConfirmConfig}
                    disabled={!simLang || !simAccent || !simSystem}
                    className="w-full py-3 rounded-xl text-sm font-bold text-white transition-opacity hover:opacity-90 disabled:opacity-40"
                    style={{ backgroundColor: "#0075BE" }}
                  >
                    Confirm &amp; Choose Simulation Method
                  </button>
                </div>
              </div>
            ) : (
              <>
                {/* Config summary chip */}
                {!isDone && (
                  <div className="flex items-center gap-3 flex-wrap">
                    <div className="flex items-center gap-2 px-3 py-1.5 bg-[#e8f3fb] rounded-full text-xs text-[#0075BE] font-semibold">
                      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="m4.5 12.75 6 6 9-13.5" /></svg>
                      {LANGUAGES.find(l => l.value === simLang)?.label ?? simLang}
                    </div>
                    <div className="flex items-center gap-2 px-3 py-1.5 bg-[#e8f3fb] rounded-full text-xs text-[#0075BE] font-semibold">
                      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="m4.5 12.75 6 6 9-13.5" /></svg>
                      {ACCENTS.find(a => a.value === simAccent)?.label ?? simAccent}
                    </div>
                    <div className="flex items-center gap-2 px-3 py-1.5 bg-[#e8f3fb] rounded-full text-xs text-[#0075BE] font-semibold">
                      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="m4.5 12.75 6 6 9-13.5" /></svg>
                      {SYSTEMS.find(s => s.value === simSystem)?.label ?? simSystem}
                    </div>
                    <button
                      onClick={() => setConfigDone(false)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors ml-1"
                      style={{ borderColor: "#0075BE", color: "#0075BE", background: "#fff" }}
                      onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.background = "#e8f3fb"; }}
                      onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.background = "#fff"; }}
                    >
                      <svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="m16.862 4.487 1.687-1.688a1.875 1.875 0 1 1 2.652 2.652L6.832 19.82a4.5 4.5 0 0 1-1.897 1.13l-2.685.8.8-2.685a4.5 4.5 0 0 1 1.13-1.897L16.863 4.487Zm0 0L19.5 7.125" />
                      </svg>
                      Edit
                    </button>
                  </div>
                )}

            {/* Options — hidden once done */}
            {!isDone && (
              <>
                {/* ── Option A: Simulate with Claude ── */}
                <div className="bg-white border-2 rounded-xl overflow-hidden" style={{ borderColor: "#0075BE" }}>
                  <div className="px-5 py-3 flex items-center gap-3" style={{ background: "#e8f3fb" }}>
                    <svg className="w-5 h-5 shrink-0" style={{ color: "#0075BE" }} fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M9.813 15.904 9 18.75l-.813-2.846a4.5 4.5 0 0 0-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 0 0 3.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 0 0 3.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 0 0-3.09 3.09Z" />
                    </svg>
                    <div className="flex-1">
                      <p className="text-sm font-bold" style={{ color: "#0075BE" }}>Simulate with Claude</p>
                      <p className="text-xs" style={{ color: "#0075be99" }}>Recommended · No Kore access needed · Runs entirely on the server</p>
                    </div>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full text-white" style={{ background: "#0075BE" }}>Instant</span>
                  </div>
                  <div className="px-5 py-5 space-y-3">
                    <p className="text-sm text-gray-600 leading-relaxed">
                      Claude acts as the bot — it reads your KB, answers each test question, and immediately scores every response. No Chrome, no bridge, no Kore login required.
                    </p>
                    <div className="flex items-center gap-3 text-xs text-gray-400 flex-wrap">
                      {["No setup required", "Runs in ~1 min", "Full scoring included"].map(tag => (
                        <span key={tag} className="inline-flex items-center gap-1">
                          <svg className="w-3 h-3 text-green-500" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="m4.5 12.75 6 6 9-13.5" /></svg>
                          {tag}
                        </span>
                      ))}
                    </div>
                    {simError && <p className="text-xs text-red-500 bg-red-50 border border-red-100 rounded-lg px-3 py-2">{simError}</p>}
                    <button
                      onClick={handleClaudeSimulate}
                      disabled={simulating || isRunning}
                      className="w-full py-3 rounded-xl text-sm font-bold text-white transition-opacity hover:opacity-90 disabled:opacity-50 flex items-center justify-center gap-2"
                      style={{ backgroundColor: "#0075BE" }}
                    >
                      {simulating || isRunning ? (
                        <>
                          <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" /></svg>
                          Simulating...
                        </>
                      ) : (
                        <>
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M5.25 5.653c0-.856.917-1.398 1.667-.986l11.54 6.347a1.125 1.125 0 0 1 0 1.972l-11.54 6.347a1.125 1.125 0 0 1-1.667-.986V5.653Z" /></svg>
                          Run {count} Simulation{count !== 1 ? "s" : ""} with Claude
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {/* ── Option B: Kore XO (collapsible) ── */}
                <div className="bg-white border border-gray-100 rounded-xl overflow-hidden">
                  <button
                    onClick={() => setKoreOpen(o => !o)}
                    className="w-full px-5 py-4 flex items-center justify-between gap-3 hover:bg-gray-50 transition-colors text-left"
                  >
                    <div className="flex items-center gap-3">
                      <svg className="w-5 h-5 text-gray-400 shrink-0" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 6.75c0 8.284 6.716 15 15 15h2.25a2.25 2.25 0 0 0 2.25-2.25v-1.372c0-.516-.351-.966-.852-1.091l-4.423-1.106c-.44-.11-.902.055-1.173.417l-.97 1.293c-.282.376-.769.542-1.21.38a12.035 12.035 0 0 1-7.143-7.143c-.162-.441.004-.928.38-1.21l1.293-.97c.363-.271.527-.734.417-1.173L6.963 3.102a1.125 1.125 0 0 0-1.091-.852H4.5A2.25 2.25 0 0 0 2.25 4.5v2.25Z" />
                      </svg>
                      <div>
                        <p className="text-sm font-semibold text-gray-700">Use Kore XO instead</p>
                        <p className="text-xs text-gray-400">Place real WebRTC calls via the Kore builder · Requires Chrome + bot access</p>
                      </div>
                    </div>
                    <svg className={`w-4 h-4 text-gray-400 shrink-0 transition-transform ${koreOpen ? "rotate-180" : ""}`} fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="m19.5 8.25-7.5 7.5-7.5-7.5" /></svg>
                  </button>

                  {koreOpen && (
                    <div className="border-t border-gray-100 px-5 py-5 space-y-5">
                      {/* Step 1 */}
                      <div className="space-y-2">
                        <div className="flex items-center gap-2">
                          <span className="w-5 h-5 rounded-full text-[10px] font-bold flex items-center justify-center text-white shrink-0" style={{ background: "#0075BE" }}>1</span>
                          <p className="text-sm font-semibold text-gray-800">Start the browser bridge</p>
                        </div>
                        <p className="text-xs text-gray-500 ml-7">Open the bot in Kore Builder (Chrome, signed in, window visible), then run:</p>
                        <div className="ml-7 bg-gray-900 rounded-lg px-4 py-3 font-mono text-xs text-green-400 select-all">
                          node ~/.claude/skills/kore-xo-testing/scripts/bridge/cdpd.mjs
                        </div>
                        <p className="text-xs text-gray-400 ml-7">Chrome will ask you to click <strong>Allow</strong> once.</p>
                      </div>

                      {/* Step 2 */}
                      <div className="space-y-3">
                        <div className="flex items-center gap-2">
                          <span className="w-5 h-5 rounded-full text-[10px] font-bold flex items-center justify-center text-white shrink-0" style={{ background: "#0075BE" }}>2</span>
                          <p className="text-sm font-semibold text-gray-800">Configure &amp; run</p>
                        </div>
                        <div className="ml-7 grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-xs font-semibold text-gray-700 mb-1.5">Caller voice</label>
                            <select value={voice} onChange={e => setVoice(e.target.value)} className="w-full px-3 py-2.5 border border-gray-200 rounded-lg text-sm bg-white focus:outline-none focus:border-[#0075BE]">
                              {VOICES.map(v => <option key={v.value} value={v.value}>{v.label}</option>)}
                            </select>
                          </div>
                          <div>
                            <label className="block text-xs font-semibold text-gray-700 mb-1.5">Voice flow name</label>
                            <input type="text" value={flow} onChange={e => setFlow(e.target.value)} placeholder="e.g. Main Voice Flow"
                              className="w-full px-3 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:border-[#0075BE]" />
                          </div>
                        </div>
                        <div className="ml-7 flex items-center gap-3 flex-wrap">
                          <button onClick={handleDownloadScenarios} disabled={downloading}
                            className="inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-semibold border border-gray-200 text-gray-700 hover:border-[#0075BE] hover:text-[#0075BE] transition-colors disabled:opacity-50">
                            {downloading
                              ? <svg className="w-3.5 h-3.5 animate-spin" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" /></svg>
                              : <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75V16.5M16.5 12 12 16.5m0 0L7.5 12m4.5 4.5V3" /></svg>}
                            Download scenarios.json
                          </button>
                          <p className="text-xs text-gray-400">Optional — runner fetches automatically</p>
                        </div>
                        <div className="ml-7">
                          <p className="text-xs font-semibold text-gray-700 mb-1.5">Run from project root:</p>
                          <div className="relative bg-gray-900 rounded-lg px-4 py-3 font-mono text-xs text-green-400 select-all pr-24 break-all">
                            {`node scripts/run-kore-calls.mjs --testRunId ${testRunId} --flow "${flow.trim() || "Main Voice Flow"}" --run smoke_${testRunId.slice(0, 6)}`}
                            <button onClick={handleCopy}
                              className="absolute right-3 top-1/2 -translate-y-1/2 px-2.5 py-1 rounded text-[10px] font-semibold text-white transition-colors"
                              style={{ background: copied ? "#0075BE" : "#374151" }}>
                              {copied ? "Copied!" : "Copy"}
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </>
            )}

            {/* Next */}
            {isDone && (
              <div className="flex items-center justify-between pt-2 gap-3 flex-wrap">
                <button
                  onClick={handleRetry}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full text-sm font-semibold border border-gray-200 text-gray-600 hover:border-gray-300 hover:bg-gray-50 transition-colors"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0 3.181 3.183a8.25 8.25 0 0 0 13.803-3.7M4.031 9.865a8.25 8.25 0 0 1 13.803-3.7l3.181 3.182m0-4.991v4.99" /></svg>
                  Retry Simulation
                </button>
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
              </>
            )}
          </div>
        </div>
      </div>

      {/* Step navigation */}
      <div className="bg-white border-t border-gray-100 px-6 py-4">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <a
            href="/step-2-generate-test-cases"
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full text-sm font-semibold border border-gray-200 text-gray-600 hover:border-gray-300 hover:bg-gray-50 transition-colors"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="m15.75 19.5-7.5-7.5 7.5-7.5" />
            </svg>
            Test Cases
          </a>
          <a
            href={isDone
              ? `/step-4-score-transcripts?testRunId=${testRunId}&kbName=${encodeURIComponent(kbName)}`
              : "#"}
            aria-disabled={!isDone}
            className={`inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full text-sm font-semibold text-white transition-opacity ${isDone ? "hover:opacity-90" : "opacity-40 pointer-events-none cursor-not-allowed"}`}
            style={{ backgroundColor: "#0075BE" }}
          >
            Score Transcripts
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

export default function SimulateCalls() {
  return <Suspense><SimulateCallsContent /></Suspense>;
}
