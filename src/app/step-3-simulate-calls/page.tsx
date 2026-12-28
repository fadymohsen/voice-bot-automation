"use client";

import Image from "next/image";
import { useState, useEffect, useRef, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { io, Socket } from "socket.io-client";

const STEPS = [
  { n: "01", title: "Upload Knowledge Base" },
  { n: "02", title: "Generate Test Cases" },
  { n: "03", title: "Run Live Calls" },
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

type LiveStatus = "Pass" | "Review" | "Fail" | "Error" | "Running" | "Pending";
interface LiveResult {
  tcNum: string;
  tcId: string;
  question: string;
  botReply: string;
  status: LiveStatus;
  score: number | null;
  reason: string;
}
interface LiveRunState {
  phase: "idle" | "connecting" | "tts" | "running" | "done" | "error";
  logs: string[];
  results: LiveResult[];
  progress: { current: number; total: number; tcNum: string };
  summary: { passed: number; failed: number; total: number; passRate: number } | null;
}

const EXTENSION_STEPS = [
  "Open your Sprinklr IVR Flow page (site.sprinklr.com/care/voice/ivr-flow).",
  "In the extension, enable Inject test audio as microphone, then reload the tab once.",
  "Start the first call manually from Sprinklr (Test IVR flow) — the extension takes over from there.",
  "Click Run. The extension uses Start Call Again for each subsequent call.",
];

function RunLiveCallsContent() {
  const params = useSearchParams();
  const saved = typeof window !== "undefined" ? loadPipeline() : {};
  const testRunId = params.get("testRunId") ?? saved.testRunId ?? "";
  const kbName    = params.get("kbName")   ?? saved.kbName    ?? "Knowledge Base";
  const count     = parseInt(params.get("count") ?? saved.count ?? "0", 10);
  const simLang   = saved.simLang ?? "ar";

  const [liveLang, setLiveLang] = useState<"ar" | "en">(simLang === "ar" ? "ar" : "en");
  const [live, setLive] = useState<LiveRunState>({
    phase: "idle", logs: [], results: [], progress: { current: 0, total: 0, tcNum: "" }, summary: null,
  });
  const [dlExt, setDlExt] = useState(false);
  const socketRef  = useRef<Socket | null>(null);
  const logsEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => { logsEndRef.current?.scrollIntoView({ behavior: "smooth" }); }, [live.logs]);

  function connectSocket() {
    if (socketRef.current?.connected) return;
    const wsUrl = API.replace(/\/api$/, "");
    const sock = io(`${wsUrl}/live-run`, { path: "/socket.io", transports: ["websocket"] });
    socketRef.current = sock;

    sock.on("connect", () => {
      sock.emit("join", testRunId);
      setLive(s => ({ ...s, phase: "tts", logs: [...s.logs, "Connected to server. Generating audio..."] }));
    });
    sock.on("log", ({ message }: { message: string }) => {
      setLive(s => {
        const phase = message.toLowerCase().includes("launching browser") ? "running" : s.phase;
        return { ...s, phase, logs: [...s.logs.slice(-199), message] };
      });
    });
    sock.on("progress", (data: { tcNum: string; index: number; total: number }) => {
      setLive(s => ({ ...s, progress: { current: data.index + 1, total: data.total, tcNum: data.tcNum } }));
    });
    sock.on("tc-result", (data: { tcNum: string; tcId: string; status: LiveStatus; reason: string; botReply?: string; score?: number | null; question?: string }) => {
      setLive(s => ({
        ...s,
        results: [
          ...s.results.filter(r => r.tcId !== data.tcId),
          { tcNum: data.tcNum, tcId: data.tcId, question: data.question ?? "", botReply: data.botReply ?? "", status: data.status, score: data.score ?? null, reason: data.reason },
        ].sort((a, b) => a.tcNum.localeCompare(b.tcNum, undefined, { numeric: true })),
      }));
    });
    sock.on("complete", (data: { passed: number; failed: number; total: number; passRate: number }) => {
      setLive(s => ({ ...s, phase: "done", summary: data, logs: [...s.logs, `Run complete: ${data.passed} passed, ${data.failed} failed (${data.passRate}%)`] }));
      sock.disconnect();
    });
    sock.on("error", ({ message }: { message: string }) => {
      setLive(s => ({ ...s, phase: "error", logs: [...s.logs, `Error: ${message}`] }));
    });
    sock.on("disconnect", () => {
      setLive(s => s.phase === "running" || s.phase === "tts" ? { ...s, phase: "error", logs: [...s.logs, "Disconnected from server"] } : s);
    });
  }

  async function startLiveRun() {
    if (!testRunId) return;
    setLive({ phase: "connecting", logs: ["Starting live run..."], results: [], progress: { current: 0, total: 0, tcNum: "" }, summary: null });
    connectSocket();
    try {
      const res = await fetch(`${API}/api/live-run/start/${testRunId}`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lang: liveLang }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({ message: res.statusText }));
        throw new Error((err as { message?: string }).message ?? res.statusText);
      }
    } catch (e) {
      setLive(s => ({ ...s, phase: "error", logs: [...s.logs, `Failed to start: ${(e as Error).message}`] }));
      socketRef.current?.disconnect();
    }
  }

  async function stopLiveRun() {
    if (!testRunId) return;
    await fetch(`${API}/api/live-run/stop/${testRunId}`, { method: "POST" }).catch(() => {});
    setLive(s => ({ ...s, logs: [...s.logs, "Stop requested..."] }));
  }

  async function downloadExtSheet() {
    if (!testRunId) return;
    setDlExt(true);
    try {
      const res = await fetch(`${API}/api/pipeline/test-cases/${testRunId}/extension-export?lang=${liveLang}`);
      if (!res.ok) throw new Error();
      const blob = await res.blob();
      const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(blob), download: `vbt-test-cases-${testRunId.slice(0, 8)}.xlsx` });
      document.body.appendChild(a); a.click(); document.body.removeChild(a);
    } catch { /* silent */ } finally { setDlExt(false); }
  }

  const liveRunning = live.phase === "connecting" || live.phase === "tts" || live.phase === "running";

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
          ].map(({ label, href }) => (
            <>
              <svg key={label + "chevron"} className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="m8.25 4.5 7.5 7.5-7.5 7.5" /></svg>
              <a key={label} href={href} className="hover:text-gray-600">{label}</a>
            </>
          ))}
          <svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="m8.25 4.5 7.5 7.5-7.5 7.5" /></svg>
          <span style={{ color: "#0075BE" }} className="font-semibold">Step 03 · Run Live Calls</span>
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
                const isActive   = s.n === ACTIVE;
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

          {/* Main */}
          <div className="flex-1 min-w-0 space-y-8">
            <div>
              <span className="text-xs font-bold" style={{ color: "#0075BE" }}>03</span>
              <h2 className="text-2xl font-bold text-gray-900 mt-1 mb-2">Run Live Calls</h2>
              <p className="text-sm text-gray-500">
                Run your test cases directly against the Sprinklr IVR bot. The server automates the browser, plays each utterance, and captures the bot&apos;s response.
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
            </div>

            {/* ── Server Automation Panel ── */}
            <div className="rounded-2xl border border-gray-200 bg-white shadow-sm overflow-hidden">
              {/* Header */}
              <div className="flex items-center gap-4 px-6 py-5 border-b border-gray-100" style={{ background: "linear-gradient(135deg,#f0fff4 0%,#ffffff 100%)" }}>
                <div className="w-12 h-12 rounded-xl flex items-center justify-center shrink-0" style={{ background: "#10b981" }}>
                  <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 6.75c0 8.284 6.716 15 15 15h2.25a2.25 2.25 0 0 0 2.25-2.25v-1.372c0-.516-.351-.966-.852-1.091l-4.423-1.106c-.44-.11-.902.055-1.173.417l-.97 1.293c-.282.376-.769.542-1.21.38a12.035 12.035 0 0 1-7.143-7.143c-.162-.441.004-.928.38-1.21l1.293-.97c.363-.271.527-.734.417-1.173L6.963 3.102a1.125 1.125 0 0 0-1.091-.852H4.5A2.25 2.25 0 0 0 2.25 4.5v2.25Z" />
                  </svg>
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold text-gray-900">Sprinklr — Server Automation</p>
                  <p className="text-xs text-gray-500 mt-0.5">
                    No extension needed. The server launches a headless browser, logs into Sprinklr, plays TTS audio for each test case and captures the bot transcript.
                  </p>
                </div>
                <span className="hidden sm:inline-flex items-center px-3 py-1 rounded-full text-[11px] font-semibold text-white shrink-0 bg-purple-600">
                  Sprinklr
                </span>
              </div>

              {/* Controls */}
              <div className="px-6 py-5 border-b border-gray-100">
                <div className="flex flex-wrap items-center gap-4">
                  {/* Language */}
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-gray-500">Language:</span>
                    <div className="flex gap-1 bg-gray-100 rounded-lg p-1">
                      {(["ar", "en"] as const).map(lang => (
                        <button
                          key={lang}
                          onClick={() => setLiveLang(lang)}
                          disabled={liveRunning}
                          className="px-3 py-1 rounded-md text-xs font-semibold transition-colors disabled:opacity-50"
                          style={liveLang === lang ? { background: "#0075BE", color: "#fff" } : { color: "#6b7280" }}
                        >
                          {lang === "ar" ? "Arabic" : "English"}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Run / Stop / Reset */}
                  {!liveRunning && live.phase !== "done" && live.phase !== "error" && (
                    <button
                      onClick={startLiveRun}
                      disabled={!testRunId}
                      className="inline-flex items-center gap-2 px-5 py-2 rounded-full text-xs font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-50"
                      style={{ backgroundColor: "#10b981" }}
                    >
                      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M5.25 5.653c0-.856.917-1.398 1.667-.986l11.54 6.347a1.125 1.125 0 0 1 0 1.972l-11.54 6.347a1.125 1.125 0 0 1-1.667-.986V5.653Z" />
                      </svg>
                      Run Live Calls
                    </button>
                  )}
                  {liveRunning && (
                    <button
                      onClick={stopLiveRun}
                      className="inline-flex items-center gap-2 px-5 py-2 rounded-full text-xs font-semibold text-white transition-opacity hover:opacity-90"
                      style={{ backgroundColor: "#ef4444" }}
                    >
                      <svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 24 24">
                        <path d="M5.25 7.5A2.25 2.25 0 0 1 7.5 5.25h9a2.25 2.25 0 0 1 2.25 2.25v9a2.25 2.25 0 0 1-2.25 2.25h-9a2.25 2.25 0 0 1-2.25-2.25v-9Z" />
                      </svg>
                      Stop
                    </button>
                  )}
                  {(live.phase === "done" || live.phase === "error") && (
                    <button
                      onClick={() => { setLive({ phase: "idle", logs: [], results: [], progress: { current: 0, total: 0, tcNum: "" }, summary: null }); socketRef.current?.disconnect(); }}
                      className="inline-flex items-center gap-2 px-5 py-2 rounded-full text-xs font-semibold border border-gray-200 text-gray-600 hover:bg-gray-50 transition-colors"
                    >
                      Run Again
                    </button>
                  )}

                  {/* Phase badge */}
                  {live.phase !== "idle" && (
                    <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold
                      ${live.phase === "done" ? "bg-green-100 text-green-700" : live.phase === "error" ? "bg-red-100 text-red-600" : "bg-blue-100 text-blue-700"}`}>
                      {liveRunning && <svg className="w-3 h-3 animate-spin" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" /></svg>}
                      {{ connecting: "Connecting…", tts: "Generating audio…", running: "Running calls…", done: "Complete", error: "Error" }[live.phase]}
                    </span>
                  )}
                </div>

                {/* Progress bar */}
                {liveRunning && live.progress.total > 0 && (
                  <div className="mt-4">
                    <div className="flex items-center justify-between text-xs text-gray-500 mb-1">
                      <span>{live.progress.tcNum ? `Running ${live.progress.tcNum}` : "Starting…"}</span>
                      <span>{live.progress.current} / {live.progress.total}</span>
                    </div>
                    <div className="w-full bg-gray-100 rounded-full h-1.5 overflow-hidden">
                      <div
                        className="h-1.5 rounded-full transition-all duration-500"
                        style={{ width: `${(live.progress.current / live.progress.total) * 100}%`, backgroundColor: "#0075BE" }}
                      />
                    </div>
                  </div>
                )}

                {/* Summary */}
                {live.phase === "done" && live.summary && (
                  <div className="mt-4 flex flex-wrap gap-3">
                    {[
                      { label: "Total",     value: live.summary.total,                                          color: "text-gray-800" },
                      { label: "Passed",    value: live.summary.passed,                                         color: "text-green-700" },
                      { label: "Failed",    value: live.summary.failed,                                         color: "text-red-600" },
                      { label: "Pass Rate", value: `${live.summary.passRate}%`, color: live.summary.passRate >= 80 ? "text-green-700" : "text-red-600" },
                    ].map(({ label, value, color }) => (
                      <div key={label} className="bg-gray-50 border border-gray-100 rounded-xl px-4 py-2 text-center">
                        <p className={`text-lg font-bold ${color}`}>{value}</p>
                        <p className="text-[10px] text-gray-400">{label}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Live results table */}
              {live.results.length > 0 && (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs border-collapse" style={{ minWidth: 700 }}>
                    <thead>
                      <tr style={{ background: "#10b981" }}>
                        <th className="px-3 py-2.5 text-left text-[11px] font-semibold text-white border-r border-green-400 w-16">TC</th>
                        <th className="px-3 py-2.5 text-left text-[11px] font-semibold text-white border-r border-green-400 w-20">Status</th>
                        <th className="px-3 py-2.5 text-left text-[11px] font-semibold text-white border-r border-green-400 w-14">Score</th>
                        <th className="px-3 py-2.5 text-left text-[11px] font-semibold text-white border-r border-green-400">Bot Reply</th>
                        <th className="px-3 py-2.5 text-left text-[11px] font-semibold text-white">Reason</th>
                      </tr>
                    </thead>
                    <tbody>
                      {live.results.map((r, i) => {
                        const bg = i % 2 === 1 ? "#f0fdf4" : "#ffffff";
                        const statusCls =
                          r.status === "Pass"    ? "bg-green-100 text-green-700" :
                          r.status === "Fail"    ? "bg-red-100 text-red-600"    :
                          r.status === "Review"  ? "bg-amber-100 text-amber-700":
                          r.status === "Running" ? "bg-blue-100 text-blue-700"  :
                          "bg-gray-100 text-gray-500";
                        const border = "#d1d5db";
                        return (
                          <tr key={r.tcId} style={{ background: bg }}>
                            <td className="px-3 py-2.5 font-mono font-bold align-middle" style={{ color: "#059669", borderRight: `1px solid ${border}`, borderBottom: `1px solid ${border}` }}>{r.tcNum}</td>
                            <td className="px-3 py-2.5 align-middle" style={{ borderRight: `1px solid ${border}`, borderBottom: `1px solid ${border}` }}>
                              <span className={`inline-block px-1.5 py-0.5 rounded text-[10px] font-bold ${statusCls}`}>{r.status}</span>
                            </td>
                            <td className="px-3 py-2.5 align-middle font-mono" style={{ borderRight: `1px solid ${border}`, borderBottom: `1px solid ${border}`, color: "#6b7280" }}>
                              {r.score != null ? `${r.score}%` : "—"}
                            </td>
                            <td className="px-3 py-2.5 text-gray-700 align-middle max-w-xs truncate" style={{ borderRight: `1px solid ${border}`, borderBottom: `1px solid ${border}` }} title={r.botReply}>
                              {r.botReply || <span className="text-gray-400 italic">—</span>}
                            </td>
                            <td className="px-3 py-2.5 text-gray-500 align-middle" style={{ borderBottom: `1px solid ${border}` }}>
                              {r.reason || "—"}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}

              {/* Log viewer */}
              {live.logs.length > 0 && (
                <div className="border-t border-gray-100">
                  <details open={liveRunning}>
                    <summary className="px-6 py-3 text-xs font-semibold text-gray-500 cursor-pointer hover:text-gray-700 select-none">
                      Run Log ({live.logs.length} lines)
                    </summary>
                    <div className="mx-6 mb-4 bg-gray-900 rounded-xl px-4 py-3 font-mono text-[11px] text-green-300 h-40 overflow-y-auto leading-relaxed">
                      {live.logs.map((line, i) => <div key={i} className="whitespace-pre-wrap opacity-90">{line}</div>)}
                      <div ref={logsEndRef} />
                    </div>
                  </details>
                </div>
              )}
            </div>

            {/* ── Extension alternative ── */}
            <div className="rounded-2xl border border-gray-200 bg-white shadow-sm overflow-hidden">
              <div className="flex items-center gap-4 px-6 py-5 border-b border-gray-100" style={{ background: "linear-gradient(135deg,#f0f7ff 0%,#ffffff 100%)" }}>
                <div className="w-12 h-12 rounded-xl flex items-center justify-center shrink-0" style={{ background: "#0075BE" }}>
                  <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 3.75H6.912a2.25 2.25 0 0 0-2.15 1.588L2.35 13.177a2.25 2.25 0 0 0-.1.661V18a2.25 2.25 0 0 0 2.25 2.25h15A2.25 2.25 0 0 0 21.75 18v-4.162c0-.224-.034-.447-.1-.661L19.24 5.338a2.25 2.25 0 0 0-2.15-1.588H15M2.25 13.5h3.86a2.25 2.25 0 0 1 2.012 1.244l.256.512a2.25 2.25 0 0 0 2.013 1.244h3.218a2.25 2.25 0 0 0 2.013-1.244l.256-.512a2.25 2.25 0 0 1 2.013-1.244h3.859M12 3v8.25m0 0-3-3m3 3 3-3" />
                  </svg>
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold text-gray-900">Alternative — Chrome Extension</p>
                  <p className="text-xs text-gray-500 mt-0.5">
                    Use the Voice Bot Tester extension for manual runs or other platforms (Kore XO, Genesys, xCAI).
                  </p>
                </div>
              </div>

              <div className="px-6 py-5 grid md:grid-cols-2 gap-6">
                <div>
                  <p className="text-xs font-semibold text-gray-400 uppercase tracking-widest mb-3">How to run on Sprinklr</p>
                  <ol className="space-y-3">
                    <li className="flex gap-3">
                      <span className="shrink-0 w-5 h-5 rounded-full text-[10px] font-bold flex items-center justify-center text-white mt-0.5" style={{ background: "#0075BE" }}>1</span>
                      <div>
                        <p className="text-xs font-semibold text-gray-800">Install the extension</p>
                        <p className="text-xs text-gray-500 leading-relaxed mt-0.5">
                          Open <code className="bg-gray-100 px-1 rounded">chrome://extensions</code>, enable Developer mode, click <strong>Load unpacked</strong> and choose the <code className="bg-gray-100 px-1 rounded">voice-bot-tester</code> folder.
                        </p>
                      </div>
                    </li>
                    <li className="flex gap-3">
                      <span className="shrink-0 w-5 h-5 rounded-full text-[10px] font-bold flex items-center justify-center text-white mt-0.5" style={{ background: "#0075BE" }}>2</span>
                      <div>
                        <p className="text-xs font-semibold text-gray-800">Download the test case sheet</p>
                        <p className="text-xs text-gray-500 leading-relaxed mt-0.5">
                          Click the button to get a pre-formatted <code className="bg-gray-100 px-1 rounded">.xlsx</code> and load it in the extension&apos;s Step 2.
                        </p>
                      </div>
                    </li>
                    {EXTENSION_STEPS.map((step, idx) => (
                      <li key={idx} className="flex gap-3">
                        <span className="shrink-0 w-5 h-5 rounded-full text-[10px] font-bold flex items-center justify-center text-white mt-0.5" style={{ background: "#0075BE" }}>{idx + 3}</span>
                        <p className="text-xs text-gray-600 leading-relaxed mt-0.5">{step}</p>
                      </li>
                    ))}
                  </ol>
                </div>

                <div className="flex flex-col gap-4">
                  <div className="rounded-xl border border-blue-100 bg-blue-50 px-5 py-4">
                    <p className="text-xs font-semibold text-gray-800 mb-1">Test case sheet for the extension</p>
                    <p className="text-xs text-gray-500 mb-3 leading-relaxed">
                      Pre-formatted with the column headers the extension expects (TC ID, Language, Step Type, Customer utterance, Expected answer).
                    </p>
                    <button
                      onClick={downloadExtSheet}
                      disabled={dlExt || !testRunId}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-50"
                      style={{ backgroundColor: "#0075BE" }}
                    >
                      {dlExt
                        ? <svg className="w-3.5 h-3.5 animate-spin" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" /></svg>
                        : <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75V16.5M16.5 12 12 16.5m0 0L7.5 12m4.5 4.5V3" /></svg>}
                      {dlExt ? "Preparing…" : "Download for Extension (.xlsx)"}
                    </button>
                  </div>

                  <div className="rounded-xl border border-amber-100 bg-amber-50 px-5 py-4">
                    <p className="text-xs font-semibold text-amber-800 mb-1">Audio files required</p>
                    <p className="text-xs text-amber-700 leading-relaxed">
                      The extension plays pre-recorded customer audio for each test case. Each file must be named to match the TC ID (e.g. <code className="bg-amber-100 px-1 rounded">TC-001.mp3</code>). Use the <code className="bg-amber-100 px-1 rounded">generate_gemini_audio.py</code> script included with the extension.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Next */}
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
            href={`/step-4-score-transcripts?testRunId=${testRunId}&kbName=${encodeURIComponent(kbName)}`}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full text-sm font-semibold text-white transition-opacity hover:opacity-90"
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

export default function RunLiveCalls() {
  return <Suspense><RunLiveCallsContent /></Suspense>;
}
