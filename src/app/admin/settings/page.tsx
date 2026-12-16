"use client";

import { useState, useEffect } from "react";

const API = process.env.NEXT_PUBLIC_API_URL ?? "https://voice-bot-api-production.up.railway.app";
const FRONTEND = process.env.NEXT_PUBLIC_APP_URL ?? "https://voice-bot-automation.vercel.app";

type HealthStatus = "checking" | "online" | "offline";

function Row({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="flex items-center justify-between py-3 border-b border-gray-50 last:border-0">
      <span className="text-xs text-gray-500">{label}</span>
      <span className={`text-xs font-medium text-gray-800 ${mono ? "font-mono" : ""}`}>{value}</span>
    </div>
  );
}

export default function SettingsPage() {
  const [health, setHealth] = useState<HealthStatus>("checking");
  const [latency, setLatency] = useState<number | null>(null);

  useEffect(() => {
    const start = Date.now();
    fetch(`${API}/api/health`)
      .then((r) => {
        if (r.ok) {
          setHealth("online");
          setLatency(Date.now() - start);
        } else {
          setHealth("offline");
        }
      })
      .catch(() => setHealth("offline"));
  }, []);

  function recheckHealth() {
    setHealth("checking");
    setLatency(null);
    const start = Date.now();
    fetch(`${API}/api/health`)
      .then((r) => {
        setHealth(r.ok ? "online" : "offline");
        if (r.ok) setLatency(Date.now() - start);
      })
      .catch(() => setHealth("offline"));
  }

  const healthBadge = {
    checking: { label: "Checking…", className: "bg-gray-100 text-gray-500" },
    online: { label: `Online${latency ? ` · ${latency}ms` : ""}`, className: "bg-green-50 text-green-700" },
    offline: { label: "Offline", className: "bg-red-50 text-red-600" },
  }[health];

  return (
    <>
      <header className="bg-white border-b border-gray-100 px-8 h-16 flex items-center sticky top-0 z-10">
        <div>
          <h1 className="text-base font-semibold text-gray-900">Settings</h1>
          <p className="text-xs text-gray-400">System configuration and pipeline defaults</p>
        </div>
      </header>

      <main className="flex-1 px-8 py-8 max-w-2xl space-y-8">
        {/* Backend status */}
        <section className="bg-white rounded-xl border border-gray-100 overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-gray-900">Backend Status</h2>
            <button onClick={recheckHealth} className="text-xs text-gray-400 hover:text-gray-700 transition-colors flex items-center gap-1">
              <svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0 3.181 3.183a8.25 8.25 0 0 0 13.803-3.7M4.031 9.865a8.25 8.25 0 0 1 13.803-3.7l3.181 3.182m0-4.991v4.99" /></svg>
              Recheck
            </button>
          </div>
          <div className="px-6 py-4 flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-800">NestJS API</p>
              <p className="text-xs text-gray-400 font-mono mt-0.5">{API}</p>
            </div>
            <span className={`px-3 py-1.5 rounded-full text-xs font-semibold ${healthBadge.className}`}>
              {health === "checking" ? (
                <span className="flex items-center gap-1.5">
                  <svg className="w-3 h-3 animate-spin" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" /></svg>
                  Checking…
                </span>
              ) : healthBadge.label}
            </span>
          </div>
        </section>

        {/* Endpoints */}
        <section className="bg-white rounded-xl border border-gray-100 overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-100">
            <h2 className="text-sm font-semibold text-gray-900">Endpoints</h2>
          </div>
          <div className="px-6 py-2">
            <Row label="Frontend URL" value={FRONTEND} mono />
            <Row label="API URL" value={API} mono />
            <Row label="Health check" value={`${API}/api/health`} mono />
            <Row label="Upload endpoint" value={`${API}/api/knowledge-base/upload`} mono />
            <Row label="Pipeline start" value={`${API}/api/pipeline/start`} mono />
          </div>
        </section>

        {/* Pipeline defaults */}
        <section className="bg-white rounded-xl border border-gray-100 overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-100">
            <h2 className="text-sm font-semibold text-gray-900">Pipeline Defaults</h2>
          </div>
          <div className="px-6 py-2">
            <Row label="KB parsing model" value="claude-sonnet-4-6" mono />
            <Row label="Test case generation" value="claude-sonnet-4-6" mono />
            <Row label="Scoring model" value="claude-haiku-4-5-20251001" mono />
            <Row label="Call simulation" value="Mock mode (Twilio optional)" />
            <Row label="Max files per upload" value="20 files · 50 MB each" />
            <Row label="Parallel call batches" value="5 concurrent" />
          </div>
        </section>

        {/* Contact */}
        <section className="bg-white rounded-xl border border-gray-100 overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-100">
            <h2 className="text-sm font-semibold text-gray-900">Contact & Feedback</h2>
          </div>
          <div className="px-6 py-2">
            <Row label="Feedback email" value="fady.mohsen@istnetworks.com" mono />
            <Row label="Organization" value="IST Networks — a Teleperformance Company" />
          </div>
        </section>

        {/* About */}
        <section className="bg-white rounded-xl border border-gray-100 overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-100">
            <h2 className="text-sm font-semibold text-gray-900">About</h2>
          </div>
          <div className="px-6 py-2">
            <Row label="Project" value="Voice Bot Test Automation" />
            <Row label="Frontend" value="Next.js 16 · Vercel" />
            <Row label="Backend" value="NestJS 10 · Railway" />
            <Row label="Database" value="PostgreSQL 18 · Railway" />
          </div>
        </section>
      </main>
    </>
  );
}
