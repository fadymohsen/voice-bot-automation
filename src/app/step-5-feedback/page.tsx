"use client";

import Image from "next/image";
import { useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";

const STEPS = [
  { n: "01", title: "Upload Knowledge Base" },
  { n: "02", title: "Generate Test Cases" },
  { n: "03", title: "Simulate Live Calls" },
  { n: "04", title: "Score Transcripts" },
  { n: "05", title: "Share Your Feedback" },
];

const ACTIVE = "05";
const API = process.env.NEXT_PUBLIC_API_URL ?? "https://voice-bot-api-production.up.railway.app";
const PIPELINE_KEY = "pipeline_session";

function loadPipeline() {
  if (typeof window === "undefined") return {} as Record<string, string>;
  try { return JSON.parse(localStorage.getItem(PIPELINE_KEY) ?? "{}") as Record<string, string>; } catch { return {}; }
}

function FeedbackContent() {
  const params = useSearchParams();
  const saved = typeof window !== "undefined" ? loadPipeline() : {};
  const testRunId = params.get("testRunId") ?? saved.testRunId ?? "";
  const kbName    = params.get("kbName")   ?? saved.kbName    ?? "Knowledge Base";
  const passRate  = params.get("passRate") ?? saved.passRate  ?? null;
  const total     = params.get("total")    ?? saved.total     ?? null;
  const passed    = params.get("passed")   ?? saved.passed    ?? null;

  const [form, setForm] = useState({ firstName: "", lastName: "", email: "", role: "", notes: "" });
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function set(field: keyof typeof form) {
    return (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
      setForm(prev => ({ ...prev, [field]: e.target.value }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch(`${API}/api/user-requests`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          firstName: form.firstName.trim(),
          lastName: form.lastName.trim(),
          email: form.email.trim(),
          role: form.role,
          notes: `[Run: ${testRunId.slice(0, 8)} | KB: ${kbName}${passRate ? ` | Pass rate: ${passRate}%` : ""}]\n${form.notes.trim()}`,
        }),
      });
      if (!res.ok) throw new Error(await res.text().catch(() => "Submission failed"));
      setSubmitted(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Submission failed. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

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
          {["Step 01 · Upload", "Step 02 · Generate", "Step 03 · Simulate", "Step 04 · Score"].map(label => (
            <>
              <svg key={label + "c"} className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="m8.25 4.5 7.5 7.5-7.5 7.5" /></svg>
              <span key={label} className="text-gray-400">{label}</span>
            </>
          ))}
          <svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="m8.25 4.5 7.5 7.5-7.5 7.5" /></svg>
          <span style={{ color: "#0075BE" }} className="font-semibold">Step 05 · Feedback</span>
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
                const isDone = i < STEPS.findIndex(x => x.n === ACTIVE);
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
          <div className="flex-1 min-w-0 max-w-xl space-y-6">
            <div>
              <span className="text-xs font-bold" style={{ color: "#0075BE" }}>05</span>
              <h2 className="text-2xl font-bold text-gray-900 mt-1 mb-2">Share Your Feedback</h2>
              <p className="text-sm text-gray-500">
                Let the team know how this run went. Your feedback helps improve the automation pipeline.
              </p>
            </div>

            {/* Run summary */}
            {(total || passRate) && (
              <div className="bg-white border border-gray-100 rounded-xl px-5 py-4">
                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">Run Summary</p>
                <div className="grid grid-cols-3 gap-3 text-center">
                  {[
                    { label: "KB", value: kbName, small: true },
                    { label: "Total cases", value: total ?? "—" },
                    { label: "Pass rate", value: passRate ? `${passRate}%` : "—", color: passRate && parseInt(passRate) >= 80 ? "text-green-700" : "text-red-600" },
                  ].map(({ label, value, color, small }) => (
                    <div key={label} className="bg-gray-50 rounded-lg px-3 py-2.5">
                      <p className={`font-bold truncate ${small ? "text-sm" : "text-xl"} ${color ?? "text-gray-800"}`}>{value}</p>
                      <p className="text-[10px] text-gray-400 mt-0.5">{label}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {submitted ? (
              /* Success state */
              <div className="bg-white border border-gray-100 rounded-xl px-6 py-10 text-center space-y-4">
                <div className="w-12 h-12 rounded-full mx-auto flex items-center justify-center" style={{ background: "#e8f3fb" }}>
                  <svg className="w-6 h-6" style={{ color: "#0075BE" }} fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75 11.25 15 15 9.75M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" />
                  </svg>
                </div>
                <div>
                  <p className="text-base font-bold text-gray-900">Thank you, {form.firstName}!</p>
                  <p className="text-sm text-gray-500 mt-1">Your feedback has been submitted. The team will review it shortly.</p>
                </div>
                <a
                  href="/"
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-sm font-semibold text-white transition-opacity hover:opacity-90"
                  style={{ backgroundColor: "#0075BE" }}
                >
                  Back to Home
                </a>
              </div>
            ) : (
              /* Form */
              <form onSubmit={handleSubmit} className="bg-white border border-gray-100 rounded-xl px-6 py-6 space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1.5">First name <span className="text-red-400">*</span></label>
                    <input required value={form.firstName} onChange={set("firstName")} placeholder="Fady"
                      className="w-full px-3 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:border-[#0075BE]" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1.5">Last name <span className="text-red-400">*</span></label>
                    <input required value={form.lastName} onChange={set("lastName")} placeholder="Mohsen"
                      className="w-full px-3 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:border-[#0075BE]" />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1.5">Email <span className="text-red-400">*</span></label>
                  <input required type="email" value={form.email} onChange={set("email")} placeholder="fady@ist-networks.com"
                    className="w-full px-3 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:border-[#0075BE]" />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1.5">Role <span className="text-red-400">*</span></label>
                  <select required value={form.role} onChange={set("role")}
                    className="w-full px-3 py-2.5 border border-gray-200 rounded-lg text-sm bg-white focus:outline-none focus:border-[#0075BE]">
                    <option value="">Select your role</option>
                    <option>QA Engineer</option>
                    <option>QA Lead</option>
                    <option>Bot Developer</option>
                    <option>Project Manager</option>
                    <option>Other</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1.5">Comments <span className="text-gray-400 font-normal">(optional)</span></label>
                  <textarea value={form.notes} onChange={set("notes")} rows={4}
                    placeholder="Any issues, observations, or suggestions about this test run..."
                    className="w-full px-3 py-2.5 border border-gray-200 rounded-lg text-sm resize-none focus:outline-none focus:border-[#0075BE]" />
                </div>

                {error && <p className="text-xs text-red-500 bg-red-50 border border-red-100 rounded-lg px-4 py-3">{error}</p>}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-3 rounded-full text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-50 flex items-center justify-center gap-2"
                  style={{ backgroundColor: "#0075BE" }}
                >
                  {submitting && <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" /></svg>}
                  {submitting ? "Submitting..." : "Submit Feedback"}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>

      {/* Step navigation */}
      <div className="bg-white border-t border-gray-100 px-6 py-4">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <a
            href={testRunId ? `/step-4-score-transcripts?testRunId=${testRunId}&kbName=${encodeURIComponent(kbName)}` : "/step-4-score-transcripts"}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full text-sm font-semibold border border-gray-200 text-gray-600 hover:border-gray-300 hover:bg-gray-50 transition-colors"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="m15.75 19.5-7.5-7.5 7.5-7.5" />
            </svg>
            Score Transcripts
          </a>
          <a
            href="/"
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full text-sm font-semibold text-white hover:opacity-90 transition-opacity"
            style={{ backgroundColor: "#0075BE" }}
          >
            Back to Home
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

export default function Feedback() {
  return <Suspense><FeedbackContent /></Suspense>;
}
