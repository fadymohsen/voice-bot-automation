"use client";

import Image from "next/image";
import { useState } from "react";

const API = process.env.NEXT_PUBLIC_API_URL ?? "https://voice-bot-api-production.up.railway.app";

const REQUEST_ROLES = [
  { value: "quality_control_engineer", label: "Quality Control Engineer" },
  { value: "project_manager", label: "Project Manager" },
  { value: "developer", label: "Developer" },
];

const products = [
  {
    label: "Under Development",
    labelColor: "#0075BE",
    labelBg: "#e8f3fb",
    active: true,
    title: "Voice Bot Automation",
    desc: "Upload your knowledge base, generate AI-driven test cases, simulate live voice calls, and score transcripts automatically — all in one pipeline.",
    href: "/step-1-upload-docs",
    cta: "Start Automation",
    icon: (
      <svg className="w-7 h-7" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 6.75c0 8.284 6.716 15 15 15h2.25a2.25 2.25 0 0 0 2.25-2.25v-1.372c0-.516-.351-.966-.852-1.091l-4.423-1.106c-.44-.11-.902.055-1.173.417l-.97 1.293c-.282.376-.769.542-1.21.38a12.035 12.035 0 0 1-7.143-7.143c-.162-.441.004-.928.38-1.21l1.293-.97c.363-.271.527-.734.417-1.173L6.963 3.102a1.125 1.125 0 0 0-1.091-.852H4.5A2.25 2.25 0 0 0 2.25 4.5v2.25Z" />
      </svg>
    ),
  },
  {
    label: "Coming Soon",
    labelColor: "#6b7280",
    labelBg: "#f3f4f6",
    active: false,
    title: "Chat Bot Automation",
    desc: "Test your chat bots across hundreds of scenarios simultaneously. Validate intent recognition, response accuracy, and fallback handling at scale.",
    href: null,
    cta: null,
    icon: (
      <svg className="w-7 h-7" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M8.625 12a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Zm0 0H8.25m4.125 0a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Zm0 0H12m4.125 0a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Zm0 0h-.375M21 12c0 4.556-4.03 8.25-9 8.25a9.764 9.764 0 0 1-2.555-.337A5.972 5.972 0 0 1 5.41 20.97a5.969 5.969 0 0 1-.474-.065 4.48 4.48 0 0 0 .978-2.025c.09-.457-.133-.901-.467-1.226C3.93 16.178 3 14.189 3 12c0-4.556 4.03-8.25 9-8.25s9 3.694 9 8.25Z" />
      </svg>
    ),
  },
  {
    label: "Coming Soon",
    labelColor: "#6b7280",
    labelBg: "#f3f4f6",
    active: false,
    title: "IVR Automation",
    desc: "Automatically navigate IVR trees, test DTMF and speech recognition paths, and verify that every menu option routes customers correctly.",
    href: null,
    cta: null,
    icon: (
      <svg className="w-7 h-7" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M9 17.25v1.007a3 3 0 0 1-.879 2.122L7.5 21h9l-.621-.621A3 3 0 0 1 15 18.257V17.25m6-12V15a2.25 2.25 0 0 1-2.25 2.25H5.25A2.25 2.25 0 0 1 3 15V5.25m18 0A2.25 2.25 0 0 0 18.75 3H5.25A2.25 2.25 0 0 0 3 5.25m18 0H3" />
      </svg>
    ),
  },
];

export default function Home() {
  const [feedback, setFeedback] = useState({ name: "", message: "" });
  const [sent, setSent] = useState(false);

  // Request a User modal
  const [requestOpen, setRequestOpen] = useState(false);
  const [requestForm, setRequestForm] = useState({ firstName: "", lastName: "", email: "", role: "quality_control_engineer" });
  const [requesting, setRequesting] = useState(false);
  const [requestDone, setRequestDone] = useState(false);
  const [requestError, setRequestError] = useState("");

  async function handleRequestSubmit(e: React.FormEvent) {
    e.preventDefault();
    setRequesting(true);
    setRequestError("");
    try {
      const res = await fetch(`${API}/api/user-requests`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(requestForm),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d.message ?? "Request failed");
      }
      setRequestDone(true);
    } catch (err) {
      setRequestError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setRequesting(false);
    }
  }

  function closeRequestModal() {
    setRequestOpen(false);
    setRequestDone(false);
    setRequestError("");
    setRequestForm({ firstName: "", lastName: "", email: "", role: "quality_control_engineer" });
  }

  function handleFeedbackSubmit(e: React.FormEvent) {
    e.preventDefault();
    const subject = encodeURIComponent("Voice Bot Test Automation Feedback");
    const body = encodeURIComponent(`Name: ${feedback.name}\n\n${feedback.message}`);
    window.location.href = `mailto:fady.mohsen@istnetworks.com?subject=${subject}&body=${body}`;
    setSent(true);
  }

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      {/* Sticky navbar */}
      <header className="bg-white border-b border-gray-100 px-6 py-0 sticky top-0 z-30">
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
          <div className="hidden sm:block text-sm font-semibold text-gray-700 mr-2">
            Quality Management Automation Tool
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={() => setRequestOpen(true)}
              className="px-4 py-2 rounded-full text-sm font-semibold border border-gray-200 text-gray-600 hover:border-gray-300 hover:text-gray-800 transition-colors"
            >
              Request a User
            </button>
            <a
              href="/admin/login"
              className="px-4 py-2 rounded-full text-sm font-semibold text-white transition-opacity hover:opacity-90"
              style={{ backgroundColor: "#0075BE" }}
            >
              Sign In
            </a>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden px-6 py-20" style={{ background: "linear-gradient(135deg, #0075BE 0%, #005691 100%)" }}>
        <div className="absolute inset-0 flex items-center justify-end pr-8 pointer-events-none select-none">
          <Image src="/ist-logo.png" alt="" width={420} height={297} className="opacity-[0.15]" style={{ filter: "brightness(0) invert(1)" }} aria-hidden="true" />
        </div>
        <div className="relative max-w-6xl mx-auto">
          <p className="text-xs font-semibold tracking-widest uppercase text-blue-200 mb-3">
            Quality Management · IST Networks
          </p>
          <h1 className="text-4xl sm:text-5xl font-bold text-white leading-tight mb-4 max-w-2xl">
            Bot Test Automation Platform
          </h1>
          <p className="text-blue-100 text-sm max-w-xl leading-relaxed mb-8">
            End-to-end automated testing for voice bots, chat bots, and IVR systems — powered by AI.
          </p>
          <a
            href="/step-1-upload-docs"
            className="inline-flex items-center gap-2 bg-white text-sm font-semibold px-8 py-3.5 rounded-full transition-opacity hover:opacity-90"
            style={{ color: "#0075BE" }}
          >
            Get Started
            <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5 21 12m0 0-7.5 7.5M21 12H3" />
            </svg>
          </a>
        </div>
      </section>

      {/* Product cards */}
      <section className="px-6 py-16 bg-white border-b border-gray-100">
        <div className="max-w-6xl mx-auto">
          <p className="text-xs font-semibold tracking-widest uppercase text-gray-400 mb-8">Our Products</p>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {products.map((p) => (
              <div
                key={p.title}
                className={`rounded-2xl border p-6 flex flex-col transition-shadow ${
                  p.active
                    ? "border-[#0075BE] shadow-md hover:shadow-lg bg-white"
                    : "border-gray-100 bg-gray-50 opacity-70"
                }`}
              >
                {/* Badge */}
                <div className="flex items-center justify-between mb-5">
                  <span
                    className="text-xs font-semibold px-2.5 py-1 rounded-full"
                    style={{ color: p.labelColor, backgroundColor: p.labelBg }}
                  >
                    {p.label}
                  </span>
                  <div
                    className="w-11 h-11 rounded-xl flex items-center justify-center"
                    style={p.active ? { background: "#e8f3fb", color: "#0075BE" } : { background: "#e5e7eb", color: "#9ca3af" }}
                  >
                    {p.icon}
                  </div>
                </div>

                <h3 className="text-lg font-bold text-gray-900 mb-2">{p.title}</h3>
                <p className="text-sm text-gray-500 leading-relaxed flex-1">{p.desc}</p>

                {p.active && p.href && (
                  <a
                    href={p.href}
                    className="mt-6 inline-flex items-center gap-2 text-sm font-semibold transition-opacity hover:opacity-80"
                    style={{ color: "#0075BE" }}
                  >
                    {p.cta}
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5 21 12m0 0-7.5 7.5M21 12H3" />
                    </svg>
                  </a>
                )}

                {!p.active && (
                  <p className="mt-6 text-xs text-gray-400 font-medium">Available in a future release</p>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Feedback form */}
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

      {/* Login / Register CTA */}
      <section className="px-6 py-16 border-t border-gray-100" style={{ background: "linear-gradient(135deg, #0075BE 0%, #005691 100%)" }}>
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-6">
          <div>
            <h2 className="text-xl font-bold text-white mb-1">Ready to get started?</h2>
            <p className="text-blue-100 text-sm">Sign in to your account or register to access the full platform.</p>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <button
              onClick={() => setRequestOpen(true)}
              className="px-6 py-2.5 rounded-full text-sm font-semibold border border-white/40 text-white hover:bg-white/10 transition-colors"
            >
              Request a User
            </button>
            <a
              href="/admin/login"
              className="px-6 py-2.5 rounded-full text-sm font-semibold bg-white hover:opacity-90 transition-opacity"
              style={{ color: "#0075BE" }}
            >
              Sign In
            </a>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-5 px-6 text-center text-xs font-bold text-white/80" style={{ background: "linear-gradient(135deg, #0075BE 0%, #005691 100%)" }}>
        &copy; 2026 IST Networks — a Teleperformance Company
      </footer>

      {/* Request a User Modal */}
      {requestOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-6">
            {requestDone ? (
              <div className="text-center py-6">
                <div className="w-12 h-12 rounded-full flex items-center justify-center mx-auto mb-4" style={{ background: "#e8f3fb", color: "#0075BE" }}>
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75 11.25 15 15 9.75M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" />
                  </svg>
                </div>
                <p className="text-sm font-semibold text-gray-900 mb-1">Request submitted</p>
                <p className="text-xs text-gray-400 mb-6">An admin will review your request and create your account.</p>
                <button
                  onClick={closeRequestModal}
                  className="px-6 py-2 rounded-full text-sm font-semibold text-white transition-opacity hover:opacity-90"
                  style={{ backgroundColor: "#0075BE" }}
                >
                  Done
                </button>
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between mb-5">
                  <h2 className="text-lg font-bold text-gray-900">Request a User</h2>
                  <button onClick={closeRequestModal} className="p-1 text-gray-400 hover:text-gray-600 transition-colors">
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>

                {requestError && (
                  <div className="mb-4 px-3 py-2.5 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
                    {requestError}
                  </div>
                )}

                <form onSubmit={handleRequestSubmit} className="space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-gray-700 mb-1">First Name</label>
                      <input
                        type="text"
                        required
                        autoComplete="off"
                        value={requestForm.firstName}
                        onChange={e => setRequestForm(f => ({ ...f, firstName: e.target.value }))}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-gray-700 mb-1">Last Name</label>
                      <input
                        type="text"
                        required
                        autoComplete="off"
                        value={requestForm.lastName}
                        onChange={e => setRequestForm(f => ({ ...f, lastName: e.target.value }))}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">IST Email Address</label>
                    <input
                      type="text"
                      required
                      autoComplete="off"
                      inputMode="email"
                      placeholder="name@istnetworks.com"
                      value={requestForm.email}
                      onChange={e => setRequestForm(f => ({ ...f, email: e.target.value }))}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">Role</label>
                    <select
                      value={requestForm.role}
                      onChange={e => setRequestForm(f => ({ ...f, role: e.target.value }))}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                    >
                      {REQUEST_ROLES.map(r => (
                        <option key={r.value} value={r.value}>{r.label}</option>
                      ))}
                    </select>
                  </div>

                  <div className="flex gap-3 pt-2">
                    <button
                      type="button"
                      onClick={closeRequestModal}
                      className="flex-1 py-2 border border-gray-200 rounded-lg text-sm font-medium text-gray-600 hover:bg-gray-50 transition-colors"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={requesting}
                      className="flex-1 py-2 text-sm font-semibold text-white rounded-lg transition-colors disabled:opacity-60"
                      style={{ backgroundColor: "#0075BE" }}
                    >
                      {requesting ? "Submitting..." : "Submit Request"}
                    </button>
                  </div>
                </form>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
