"use client";

import { useState, useEffect, useCallback } from "react";
import { authFetch } from "@/lib/authFetch";

const API = process.env.NEXT_PUBLIC_API_URL ?? "https://voice-bot-api-production.up.railway.app";

interface Report {
  id: string;
  testRunId: string;
  passedCases: number;
  failedCases: number;
  passRate: number;
  failedCaseDetails: { question: string; expected: string; actual: string; score: string }[];
  retestQueued: boolean;
  generatedAt: string;
}

function Skeleton({ className }: { className?: string }) {
  return <div className={`animate-pulse rounded bg-gray-100 ${className}`} />;
}

export default function ReportsPage() {
  const [reports, setReports] = useState<Report[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null);

  const fetchReports = useCallback(async () => {
    try {
      setError(null);
      const res = await authFetch(`${API}/api/reports`);
      if (!res.ok) throw new Error("Failed");
      setReports(await res.json());
    } catch {
      setError("Could not load reports.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchReports(); }, [fetchReports]);

  function passRateColor(rate: number) {
    if (rate >= 80) return "#16a34a";
    if (rate >= 50) return "#f59e0b";
    return "#dc2626";
  }

  return (
    <>
      <header className="bg-white border-b border-gray-100 px-8 h-16 flex items-center justify-between sticky top-0 z-10">
        <div>
          <h1 className="text-base font-semibold text-gray-900">Reports</h1>
          <p className="text-xs text-gray-400">{loading ? "Loading…" : `${reports.length} reports`}</p>
        </div>
        <button onClick={fetchReports} className="flex items-center gap-1.5 text-xs text-gray-400 hover:text-gray-700 transition-colors px-3 py-1.5 rounded-lg hover:bg-gray-50">
          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0 3.181 3.183a8.25 8.25 0 0 0 13.803-3.7M4.031 9.865a8.25 8.25 0 0 1 13.803-3.7l3.181 3.182m0-4.991v4.99" /></svg>
          Refresh
        </button>
      </header>

      <main className="flex-1 px-8 py-8 space-y-4">
        {error && (
          <div className="flex items-center gap-3 bg-red-50 border border-red-100 rounded-xl px-5 py-4 text-sm text-red-600">
            {error}
            <button onClick={fetchReports} className="ml-auto font-semibold underline underline-offset-2">Retry</button>
          </div>
        )}

        {loading ? (
          Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="bg-white rounded-xl border border-gray-100 p-6 space-y-3">
              <div className="flex justify-between"><Skeleton className="h-4 w-32" /><Skeleton className="h-6 w-20" /></div>
              <Skeleton className="h-3 w-48" />
            </div>
          ))
        ) : reports.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-32 text-gray-400">
            <svg className="w-12 h-12 text-gray-200 mb-4" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M3 13.125C3 12.504 3.504 12 4.125 12h2.25c.621 0 1.125.504 1.125 1.125v6.75C7.5 20.496 6.996 21 6.375 21h-2.25A1.125 1.125 0 0 1 3 19.875v-6.75ZM9.75 8.625c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125v11.25c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 0 1-1.125-1.125V8.625ZM16.5 4.125c0-.621.504-1.125 1.125-1.125h2.25C20.496 3 21 3.504 21 4.125v15.75c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 0 1-1.125-1.125V4.125Z" /></svg>
            <p className="text-sm mb-2">No reports yet</p>
            <p className="text-xs text-gray-300">Reports are generated automatically after each pipeline run</p>
          </div>
        ) : (
          reports.map((report) => {
            const isOpen = expanded === report.id;
            const color = passRateColor(report.passRate);
            return (
              <div key={report.id} className="bg-white rounded-xl border border-gray-100 overflow-hidden">
                {/* Report header */}
                <button
                  onClick={() => setExpanded(isOpen ? null : report.id)}
                  className="w-full flex items-center gap-4 px-6 py-5 hover:bg-gray-50/50 transition-colors text-left"
                >
                  {/* Pass rate ring */}
                  <div className="relative shrink-0 w-14 h-14">
                    <svg className="w-14 h-14 -rotate-90" viewBox="0 0 36 36">
                      <circle cx="18" cy="18" r="15.5" fill="none" stroke="#f3f4f6" strokeWidth="3" />
                      <circle
                        cx="18" cy="18" r="15.5" fill="none" stroke={color} strokeWidth="3"
                        strokeDasharray={`${(report.passRate / 100) * 97.4} 97.4`}
                        strokeLinecap="round"
                      />
                    </svg>
                    <span className="absolute inset-0 flex items-center justify-center text-xs font-bold" style={{ color }}>
                      {report.passRate?.toFixed(0)}%
                    </span>
                  </div>

                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-gray-900 mb-1">Report · <span className="font-mono text-gray-400">{report.id.slice(0, 8)}…</span></p>
                    <p className="text-xs text-gray-400">
                      Run: <span className="font-mono">{report.testRunId?.slice(0, 8)}…</span>
                      {" · "}
                      {new Date(report.generatedAt).toLocaleString()}
                    </p>
                  </div>

                  <div className="flex items-center gap-6 shrink-0">
                    <div className="text-center">
                      <p className="text-lg font-bold text-green-600">{report.passedCases}</p>
                      <p className="text-[10px] text-gray-400">Passed</p>
                    </div>
                    <div className="text-center">
                      <p className="text-lg font-bold text-red-500">{report.failedCases}</p>
                      <p className="text-[10px] text-gray-400">Failed</p>
                    </div>
                    {report.retestQueued && (
                      <span className="px-2.5 py-1 bg-amber-50 text-amber-700 rounded-full text-xs font-semibold">Retest Queued</span>
                    )}
                    <svg className={`w-4 h-4 text-gray-400 transition-transform ${isOpen ? "rotate-180" : ""}`} fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="m19.5 8.25-7.5 7.5-7.5-7.5" /></svg>
                  </div>
                </button>

                {/* Expanded: failed case details */}
                {isOpen && (
                  <div className="border-t border-gray-100 px-6 py-5">
                    {!report.failedCaseDetails?.length ? (
                      <p className="text-sm text-gray-400 py-4 text-center">No failed cases — all tests passed.</p>
                    ) : (
                      <>
                        <p className="text-xs font-semibold text-gray-500 mb-3">Failed Case Details</p>
                        <div className="space-y-3">
                          {report.failedCaseDetails.map((fc, i) => (
                            <div key={i} className="rounded-lg border border-red-50 bg-red-50/40 p-4 text-xs">
                              <p className="font-semibold text-gray-800 mb-2">{fc.question}</p>
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div>
                                  <p className="text-[10px] font-semibold text-gray-400 uppercase mb-1">Expected</p>
                                  <p className="text-gray-700">{fc.expected}</p>
                                </div>
                                <div>
                                  <p className="text-[10px] font-semibold text-gray-400 uppercase mb-1">Bot Response</p>
                                  <p className="text-gray-700">{fc.actual}</p>
                                </div>
                              </div>
                              <span className="mt-2 inline-block px-2 py-0.5 rounded-full text-[10px] font-bold bg-red-100 text-red-600 capitalize">{fc.score}</span>
                            </div>
                          ))}
                        </div>
                      </>
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
      </main>
    </>
  );
}
