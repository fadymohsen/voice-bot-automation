"use client";

import { useState, useEffect, useCallback } from "react";
import { authFetch } from "@/lib/authFetch";

const API = process.env.NEXT_PUBLIC_API_URL ?? "https://voice-bot-api-production.up.railway.app";

interface KnowledgeBase {
  id: string;
  name: string;
  status: "processing" | "ready" | "failed";
  fileCount: number;
  extractedQaPairs: number;
  generatedTestCases: number;
  files: { name: string; size: number; type: string }[];
  createdAt: string;
  uploadedById?: string;
  uploadedByName?: string;
  uploadedByRole?: string;
}

function getStoredUser(): { role: string; name: string } | null {
  if (typeof window === "undefined") return null;
  try { return JSON.parse(localStorage.getItem("admin_user") ?? "null"); } catch { return null; }
}

function isSysAdmin(role: string) {
  return role === "system_admin" || role === "admin";
}

const ROLE_OPTIONS = [
  { value: "quality_control_engineer", label: "QC Engineer" },
  { value: "project_manager", label: "Project Manager" },
  { value: "developer", label: "Developer" },
  { value: "system_admin", label: "System Admin" },
];

function roleLabel(role?: string) {
  if (!role) return "Anonymous";
  return ROLE_OPTIONS.find(r => r.value === role)?.label ?? role;
}

function roleBadgeClass(role?: string) {
  const map: Record<string, string> = {
    quality_control_engineer: "bg-blue-100 text-blue-700",
    project_manager: "bg-purple-100 text-purple-700",
    developer: "bg-green-100 text-green-700",
    system_admin: "bg-red-100 text-red-700",
    admin: "bg-red-100 text-red-700",
  };
  return role ? (map[role] ?? "bg-gray-100 text-gray-500") : "bg-gray-100 text-gray-400";
}

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

function decodeName(raw: string) {
  try { return decodeURIComponent(escape(raw)); } catch { return raw; }
}

function isWithinDateFilter(dateStr: string, filter: string) {
  if (!filter) return true;
  const d = new Date(dateStr);
  const now = new Date();
  if (filter === "today") {
    return d.toDateString() === now.toDateString();
  }
  if (filter === "week") {
    const weekAgo = new Date(now); weekAgo.setDate(now.getDate() - 7);
    return d >= weekAgo;
  }
  if (filter === "month") {
    const monthAgo = new Date(now); monthAgo.setDate(now.getDate() - 30);
    return d >= monthAgo;
  }
  return true;
}

const KB_STATUS: Record<string, { label: string; className: string }> = {
  ready: { label: "Ready", className: "bg-green-50 text-green-700" },
  processing: { label: "Processing", className: "bg-amber-50 text-amber-700" },
  failed: { label: "Failed", className: "bg-red-50 text-red-600" },
};

function Skeleton({ className }: { className?: string }) {
  return <div className={`animate-pulse rounded bg-gray-100 ${className}`} />;
}

function ConfirmModal({ title, body, confirmLabel = "Confirm", danger = false, loading = false, onConfirm, onCancel }: {
  title: string; body: string; confirmLabel?: string; danger?: boolean; loading?: boolean;
  onConfirm: () => void; onCancel: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-sm p-6">
        <div className="flex items-start gap-4 mb-5">
          <div className={`shrink-0 w-10 h-10 rounded-full flex items-center justify-center ${danger ? "bg-red-50" : "bg-blue-50"}`}>
            {danger ? (
              <svg className="w-5 h-5 text-red-500" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="m14.74 9-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 0 1-2.244 2.077H8.084a2.25 2.25 0 0 1-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 0 0-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 0 1 3.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 0 0-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 0 0-7.5 0" />
              </svg>
            ) : (
              <svg className="w-5 h-5" style={{ color: "#0075BE" }} fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m9-.75a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-9 3.75h.008v.008H12v-.008Z" />
              </svg>
            )}
          </div>
          <div>
            <h3 className="text-sm font-bold text-gray-900">{title}</h3>
            <p className="text-xs text-gray-500 mt-1 leading-relaxed">{body}</p>
          </div>
        </div>
        <div className="flex gap-3">
          <button onClick={onCancel} disabled={loading} className="flex-1 py-2.5 rounded-full text-sm font-semibold border border-gray-200 text-gray-600 hover:border-gray-300 transition-colors disabled:opacity-40">Cancel</button>
          <button onClick={onConfirm} disabled={loading} className={`flex-1 py-2.5 rounded-full text-sm font-semibold text-white disabled:opacity-50 transition-opacity hover:opacity-90 flex items-center justify-center gap-2 ${danger ? "bg-red-500" : ""}`} style={!danger ? { backgroundColor: "#0075BE" } : {}}>
            {loading && <svg className="w-3.5 h-3.5 animate-spin" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" /></svg>}
            {loading ? "Deleting…" : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function KnowledgeBasePage() {
  const [kbs, setKbs] = useState<KnowledgeBase[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<KnowledgeBase | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [runPhone, setRunPhone] = useState("");
  const [runTarget, setRunTarget] = useState<KnowledgeBase | null>(null);
  const [running, setRunning] = useState<string | null>(null);

  // Filters (sysadmin only)
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [dateFilter, setDateFilter] = useState("");

  const user = getStoredUser();
  const isAdmin = user ? isSysAdmin(user.role) : false;

  const fetchKbs = useCallback(async () => {
    try {
      setError(null);
      const res = await authFetch(`${API}/api/knowledge-base`);
      if (!res.ok) throw new Error("Failed");
      setKbs(await res.json());
    } catch {
      setError("Could not load knowledge bases.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchKbs(); }, [fetchKbs]);

  async function handleDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    await authFetch(`${API}/api/knowledge-base/${deleteTarget.id}`, { method: "DELETE" }).catch(() => {});
    setDeleting(false);
    setDeleteTarget(null);
    fetchKbs();
  }

  async function handleStartRun(kb: KnowledgeBase) {
    setRunning(kb.id);
    try {
      const res = await authFetch(`${API}/api/pipeline/start`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ knowledgeBaseId: kb.id, botPhoneNumber: runPhone || undefined }),
      });
      if (!res.ok) throw new Error();
      setRunTarget(null);
      setRunPhone("");
      window.location.href = "/admin/test-runs";
    } catch {
      alert("Failed to start pipeline.");
    } finally {
      setRunning(null);
    }
  }

  // Apply filters (sysadmin only)
  const filtered = isAdmin ? kbs.filter(kb => {
    if (search && !decodeName(kb.name).toLowerCase().includes(search.toLowerCase()) &&
      !(kb.files ?? []).some(f => decodeName(f.name).toLowerCase().includes(search.toLowerCase()))) return false;
    if (roleFilter && kb.uploadedByRole !== roleFilter) return false;
    if (dateFilter && !isWithinDateFilter(kb.createdAt, dateFilter)) return false;
    return true;
  }) : kbs;

  const cards = isAdmin ? filtered : kbs;

  return (
    <>
      <header className="bg-white border-b border-gray-100 px-8 h-16 flex items-center justify-between sticky top-0 z-10">
        <div>
          <h1 className="text-base font-semibold text-gray-900">
            {isAdmin ? "Knowledge Base" : "My Uploads"}
          </h1>
          <p className="text-xs text-gray-400">
            {loading ? "Loading…" : `${cards.length} ${isAdmin ? "total" : "uploaded by you"}`}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button onClick={fetchKbs} className="flex items-center gap-1.5 text-xs text-gray-400 hover:text-gray-700 transition-colors px-3 py-1.5 rounded-lg hover:bg-gray-50">
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0 3.181 3.183a8.25 8.25 0 0 0 13.803-3.7M4.031 9.865a8.25 8.25 0 0 1 13.803-3.7l3.181 3.182m0-4.991v4.99" /></svg>
            Refresh
          </button>
          <a href="/step-1-upload-docs" className="inline-flex items-center gap-2 text-xs font-semibold px-4 py-2 rounded-full text-white hover:opacity-90 transition-opacity" style={{ backgroundColor: "#0075BE" }}>
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" /></svg>
            Upload New
          </a>
        </div>
      </header>

      <main className="flex-1 px-8 py-8">
        {/* Sysadmin filters bar */}
        {isAdmin && (
          <div className="flex flex-wrap items-center gap-3 mb-6">
            {/* Search */}
            <div className="relative flex-1 min-w-48">
              <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="m21 21-5.197-5.197m0 0A7.5 7.5 0 1 0 5.196 5.196a7.5 7.5 0 0 0 10.607 10.607Z" />
              </svg>
              <input
                type="text"
                placeholder="Search by file name…"
                value={search}
                onChange={e => setSearch(e.target.value)}
                className="w-full pl-9 pr-4 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:border-[#0075BE] transition-colors bg-white"
              />
            </div>

            {/* Role filter */}
            <select
              value={roleFilter}
              onChange={e => setRoleFilter(e.target.value)}
              className="px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:border-[#0075BE] transition-colors bg-white text-gray-700"
            >
              <option value="">All Roles</option>
              {ROLE_OPTIONS.map(r => <option key={r.value} value={r.value}>{r.label}</option>)}
              <option value="">Anonymous</option>
            </select>

            {/* Date filter */}
            <div className="flex items-center gap-1.5">
              {["", "today", "week", "month"].map(d => (
                <button
                  key={d}
                  onClick={() => setDateFilter(d)}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-colors ${
                    dateFilter === d
                      ? "text-white"
                      : "border border-gray-200 text-gray-500 hover:border-gray-300"
                  }`}
                  style={dateFilter === d ? { backgroundColor: "#0075BE" } : {}}
                >
                  {d === "" ? "All time" : d === "today" ? "Today" : d === "week" ? "This week" : "This month"}
                </button>
              ))}
            </div>

            {/* Clear */}
            {(search || roleFilter || dateFilter) && (
              <button onClick={() => { setSearch(""); setRoleFilter(""); setDateFilter(""); }} className="text-xs text-gray-400 hover:text-gray-600 transition-colors px-2">
                Clear filters
              </button>
            )}
          </div>
        )}

        {error && (
          <div className="flex items-center gap-3 bg-red-50 border border-red-100 rounded-xl px-5 py-4 text-sm text-red-600 mb-6">
            {error}
            <button onClick={fetchKbs} className="ml-auto font-semibold underline underline-offset-2">Retry</button>
          </div>
        )}

        {deleteTarget && (
          <ConfirmModal
            title="Delete Knowledge Base"
            body={`"${decodeName(deleteTarget.name)}" and all associated files will be permanently removed.`}
            confirmLabel="Delete"
            danger
            loading={deleting}
            onConfirm={handleDelete}
            onCancel={() => setDeleteTarget(null)}
          />
        )}

        {runTarget && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
            <div className="bg-white rounded-2xl shadow-xl w-full max-w-md p-6">
              <div className="flex items-center gap-3 mb-5">
                <div className="w-10 h-10 rounded-full flex items-center justify-center" style={{ background: "#e8f3fb", color: "#0075BE" }}>
                  <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24"><path d="M5.25 5.653c0-.856.917-1.398 1.667-.986l11.54 6.347a1.125 1.125 0 0 1 0 1.972l-11.54 6.347a1.125 1.125 0 0 1-1.667-.986V5.653Z" /></svg>
                </div>
                <div>
                  <h2 className="text-sm font-bold text-gray-900">Start Pipeline</h2>
                  <p className="text-xs text-gray-400 mt-0.5">Running against <span className="font-semibold text-gray-700">{decodeName(runTarget.name)}</span></p>
                </div>
              </div>
              <div className="mb-5">
                <label className="block text-xs font-semibold text-gray-600 mb-1.5">Bot Phone Number <span className="font-normal text-gray-400">(optional)</span></label>
                <input type="tel" placeholder="+1 555 000 0000" value={runPhone} onChange={e => setRunPhone(e.target.value)} className="w-full border border-gray-200 rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:border-[#0075BE] transition-colors" />
              </div>
              <div className="flex gap-3">
                <button onClick={() => { setRunTarget(null); setRunPhone(""); }} className="flex-1 py-2.5 rounded-full text-sm font-semibold border border-gray-200 text-gray-600 hover:border-gray-300 transition-colors">Cancel</button>
                <button onClick={() => handleStartRun(runTarget)} disabled={running === runTarget.id} className="flex-1 py-2.5 rounded-full text-sm font-semibold text-white disabled:opacity-50 transition-opacity hover:opacity-90 flex items-center justify-center gap-2" style={{ backgroundColor: "#0075BE" }}>
                  {running === runTarget.id && <svg className="w-3.5 h-3.5 animate-spin" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" /></svg>}
                  {running === runTarget.id ? "Starting…" : "Start Run"}
                </button>
              </div>
            </div>
          </div>
        )}

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="bg-white rounded-xl border border-gray-100 p-5 space-y-3">
                <Skeleton className="h-4 w-40" /><Skeleton className="h-3 w-24" />
                <div className="pt-2 space-y-2"><Skeleton className="h-3 w-full" /><Skeleton className="h-3 w-3/4" /></div>
              </div>
            ))}
          </div>
        ) : cards.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-32 text-gray-400">
            <svg className="w-12 h-12 text-gray-200 mb-4" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M12 16.5V9.75m0 0 3 3m-3-3-3 3M6.75 19.5a4.5 4.5 0 0 1-1.41-8.775 5.25 5.25 0 0 1 10.233-2.33 3 3 0 0 1 3.758 3.848A3.752 3.752 0 0 1 18 19.5H6.75Z" /></svg>
            <p className="text-sm mb-3">{isAdmin ? "No knowledge bases match your filters" : "You haven't uploaded any files yet"}</p>
            <a href="/step-1-upload-docs" className="text-sm font-semibold" style={{ color: "#0075BE" }}>Upload your first KB →</a>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            {cards.map((kb) => {
              const st = KB_STATUS[kb.status];
              const totalSize = kb.files?.reduce((acc, f) => acc + f.size, 0) ?? 0;
              const displayName = decodeName(kb.name);
              return (
                <div key={kb.id} className="bg-white rounded-xl border border-gray-100 p-5 flex flex-col gap-4 hover:border-gray-200 hover:shadow-sm transition-all">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-gray-900 truncate">{displayName}</p>
                      <p className="text-xs text-gray-400 mt-0.5 font-mono">{kb.id.slice(0, 8)}…</p>
                    </div>
                    <span className={`shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold ${st.className}`}>
                      {kb.status === "processing" && (
                        <svg className="w-3 h-3 animate-spin" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" /></svg>
                      )}
                      {st.label}
                    </span>
                  </div>

                  {/* Uploader tag — sysadmin only */}
                  {isAdmin && (
                    <div className="flex items-center gap-2">
                      <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${roleBadgeClass(kb.uploadedByRole)}`}>
                        {roleLabel(kb.uploadedByRole)}
                      </span>
                      {kb.uploadedByName && (
                        <span className="text-xs text-gray-500 truncate">{kb.uploadedByName}</span>
                      )}
                    </div>
                  )}

                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { label: "Files", value: kb.fileCount },
                      { label: "QA Pairs", value: kb.extractedQaPairs },
                      { label: "Test Cases", value: kb.generatedTestCases },
                    ].map((m) => (
                      <div key={m.label} className="bg-gray-50 rounded-lg px-3 py-2 text-center">
                        <p className="text-base font-bold text-gray-900">{m.value}</p>
                        <p className="text-[10px] text-gray-400">{m.label}</p>
                      </div>
                    ))}
                  </div>

                  {kb.files?.length > 0 && (
                    <div className="space-y-1">
                      {kb.files.slice(0, 3).map((f) => (
                        <div key={f.name} className="flex items-center gap-2 text-xs text-gray-500">
                          <span className="font-bold uppercase px-1.5 py-0.5 rounded text-[10px]" style={{ background: "#e8f3fb", color: "#0075BE" }}>
                            {f.name.split(".").pop()}
                          </span>
                          <span className="truncate">{decodeName(f.name)}</span>
                          <span className="shrink-0 text-gray-300">{formatBytes(f.size)}</span>
                        </div>
                      ))}
                      {kb.files.length > 3 && (
                        <p className="text-[10px] text-gray-400">+{kb.files.length - 3} more · {formatBytes(totalSize)} total</p>
                      )}
                    </div>
                  )}

                  <div className="flex items-center justify-between pt-1 border-t border-gray-50">
                    <span className="text-xs text-gray-400">{new Date(kb.createdAt).toLocaleDateString()}</span>
                    <div className="flex items-center gap-2">
                      <button onClick={() => setDeleteTarget(kb)} className="p-1.5 text-gray-300 hover:text-red-400 transition-colors" title="Delete">
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="m14.74 9-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 0 1-2.244 2.077H8.084a2.25 2.25 0 0 1-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 0 0-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 0 1 3.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 0 0-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 0 0-7.5 0" /></svg>
                      </button>
                      {isAdmin && (
                        <button onClick={() => setRunTarget(kb)} disabled={kb.status !== "ready"} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold text-white disabled:opacity-40 hover:opacity-90 transition-opacity" style={{ backgroundColor: "#0075BE" }}>
                          <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 24 24"><path d="M5.25 5.653c0-.856.917-1.398 1.667-.986l11.54 6.347a1.125 1.125 0 0 1 0 1.972l-11.54 6.347a1.125 1.125 0 0 1-1.667-.986V5.653Z" /></svg>
                          Run Pipeline
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>
    </>
  );
}
