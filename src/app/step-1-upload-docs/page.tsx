"use client";

import Image from "next/image";
import { useState, useRef, useEffect } from "react";

const STEPS = [
  { n: "01", title: "Upload Knowledge Base" },
  { n: "02", title: "Generate Test Cases" },
  { n: "03", title: "Simulate Live Calls" },
  { n: "04", title: "Score Transcripts" },
  { n: "05", title: "Share Your Feedback" },
];

const ACTIVE = "01";
const API = process.env.NEXT_PUBLIC_API_URL ?? "https://voice-bot-api-production.up.railway.app";

type UploadedFile = { name: string; size: number; ext: string };

const SESSION_KEY = "step1_state";
const PIPELINE_KEY = "pipeline_session";

function loadSession() {
  if (typeof window === "undefined") return null;
  try { return JSON.parse(localStorage.getItem(SESSION_KEY) ?? "null"); } catch { return null; }
}

function savePipeline(patch: Record<string, unknown>) {
  if (typeof window === "undefined") return;
  try {
    const cur = JSON.parse(localStorage.getItem(PIPELINE_KEY) ?? "{}");
    localStorage.setItem(PIPELINE_KEY, JSON.stringify({ ...cur, ...patch }));
  } catch { /* ignore */ }
}

export default function UploadDocs() {
  const saved = loadSession();
  const [testCaseTitle, setTestCaseTitle] = useState<string>(saved?.testCaseTitle ?? '');
  const [files, setFiles] = useState<File[]>([]);
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [pendingUpload, setPendingUpload] = useState(false);
  const [uploaded, setUploaded] = useState<{ id: string; name: string } | null>(saved?.uploaded ?? null);
  const [uploadedFiles, setUploadedFiles] = useState<UploadedFile[]>(saved?.uploadedFiles ?? []);
  const [kbName, setKbName] = useState<string>(saved?.kbName ?? '');
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState('');
  const [addingMore, setAddingMore] = useState(false);
  const [draggingMore, setDraggingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const addMoreRef = useRef<HTMLInputElement>(null);

  function saveSession(patch: Record<string, unknown>) {
    try {
      const current = loadSession() ?? {};
      localStorage.setItem(SESSION_KEY, JSON.stringify({ ...current, ...patch }));
    } catch { /* ignore */ }
  }

  const accepted = [".pdf", ".docx", ".doc", ".txt", ".md", ".xlsx", ".csv"];

  function addFiles(incoming: FileList | null) {
    if (!incoming) return;
    const next = Array.from(incoming).filter((f) => !files.find((e) => e.name === f.name));
    if (next.length === 0) return;
    setFiles((prev) => [...prev, ...next]);
    setError(null);
    setPendingUpload(true);
  }

  function removeFile(name: string) {
    setFiles((prev) => prev.filter((f) => f.name !== name));
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    setDragging(false);
    addFiles(e.dataTransfer.files);
  }

  // Auto-upload when files are added and title is present
  useEffect(() => {
    if (pendingUpload && files.length > 0 && testCaseTitle.trim() && !uploading && !uploaded) {
      setPendingUpload(false);
      doUpload(files);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingUpload, files, testCaseTitle]);

  async function doUpload(filesToUpload: File[]) {
    if (filesToUpload.length === 0 || uploading || !testCaseTitle.trim()) return;
    setUploading(true);
    setError(null);
    try {
      const form = new FormData();
      filesToUpload.forEach((f) => form.append("files", f));
      form.append("title", testCaseTitle.trim());
      const token = typeof window !== "undefined" ? localStorage.getItem("admin_token") : null;
      const headers: Record<string, string> = {};
      if (token) headers["Authorization"] = `Bearer ${token}`;
      const res = await fetch(`${API}/api/knowledge-base/upload`, {
        method: "POST",
        headers,
        body: form,
      });
      if (!res.ok) {
        const msg = await res.text().catch(() => "Upload failed");
        throw new Error(msg);
      }
      const data = await res.json();
      const title = testCaseTitle.trim();
      const uploadedObj = { id: data.id, name: title };
      const uploadedFilesList = filesToUpload.map(f => ({ name: f.name, size: f.size, ext: f.name.split(".").pop() ?? "" }));
      setUploaded(uploadedObj);
      setKbName(title);
      setUploadedFiles(uploadedFilesList);
      setFiles([]);
      saveSession({ uploaded: uploadedObj, kbName: title, uploadedFiles: uploadedFilesList, testCaseTitle: title });
      savePipeline({ kbId: data.id, kbName: title, uploadedFiles: uploadedFilesList.map(f => f.name) });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed. Please try again.");
    } finally {
      setUploading(false);
    }
  }

  function removeUploadedFile(name: string) {
    setUploadedFiles(prev => prev.filter(f => f.name !== name));
  }

  function handleMoreFiles(incoming: FileList | null) {
    if (!incoming) return;
    const newFiles = Array.from(incoming).map(f => ({ name: f.name, size: f.size, ext: f.name.split(".").pop() ?? "" }));
    setUploadedFiles(prev => {
      const existing = new Set(prev.map(f => f.name));
      return [...prev, ...newFiles.filter(f => !existing.has(f.name))];
    });
    setAddingMore(false);
  }

  function startOver() {
    setUploaded(null);
    setUploadedFiles([]);
    setKbName('');
    setTestCaseTitle('');
    setFiles([]);
    setError(null);
    setAddingMore(false);
    try { localStorage.removeItem(SESSION_KEY); localStorage.removeItem(PIPELINE_KEY); } catch { /* ignore */ }
  }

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
          <span style={{ color: "#0075BE" }} className="font-semibold">Step 01 · Upload Knowledge Base</span>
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
                    {/* Connector line */}
                    {i < STEPS.length - 1 && (
                      <div
                        className="absolute left-[14px] top-7 w-px h-full"
                        style={{ background: isDone ? "#0075BE" : "#e5e7eb" }}
                      />
                    )}
                    {/* Circle */}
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
                    {/* Label */}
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

          {/* Upload form */}
          <div className="flex-1 min-w-0">
            <div className="mb-8">
              <span className="text-xs font-bold" style={{ color: "#0075BE" }}>01</span>
              <h2 className="text-2xl font-bold text-gray-900 mt-1 mb-2">
                Upload Knowledge Base
              </h2>
              <p className="text-sm text-gray-500 mb-4">
                Upload your knowledge base documents to begin. The pipeline will parse them and automatically generate structured test cases.
              </p>
              <div className="flex flex-wrap gap-2">
                {["PDF", "DOCX", "TXT", "MD", "XLSX", "CSV"].map(fmt => (
                  <span
                    key={fmt}
                    className="inline-flex items-center px-2.5 py-1 rounded-md text-xs font-semibold"
                    style={{ backgroundColor: "#e8f3fb", color: "#0075BE" }}
                  >
                    {fmt}
                  </span>
                ))}
              </div>
            </div>

            {uploaded ? (
              /* ── Success / manage state ── */
              <div className="rounded-xl border border-gray-100 bg-white p-6 space-y-5">

                {/* Title row */}
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-full shrink-0 flex items-center justify-center" style={{ background: "#e8f3fb", color: "#0075BE" }}>
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75 11.25 15 15 9.75M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" />
                    </svg>
                  </div>
                  <div className="flex-1 min-w-0">
                    {editingTitle ? (
                      <div className="flex items-center gap-2">
                        <input
                          autoFocus
                          type="text"
                          value={titleDraft}
                          onChange={e => setTitleDraft(e.target.value)}
                          className="flex-1 px-3 py-1.5 border border-gray-300 rounded-lg text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                        />
                        <button
                          onClick={() => { if (titleDraft.trim()) { const t = titleDraft.trim(); setKbName(t); setUploaded(u => { const next = u ? { ...u, name: t } : u; saveSession({ kbName: t, uploaded: next, testCaseTitle: t }); return next; }); } setEditingTitle(false); }}
                          className="px-3 py-1.5 text-xs font-semibold text-white rounded-lg"
                          style={{ backgroundColor: "#0075BE" }}
                        >Save</button>
                        <button onClick={() => setEditingTitle(false)} className="px-3 py-1.5 text-xs font-medium text-gray-500 border border-gray-200 rounded-lg hover:bg-gray-50">Cancel</button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-semibold text-gray-900 truncate">{kbName || uploaded.name}</p>
                        <button
                          onClick={() => { setTitleDraft(kbName || uploaded.name); setEditingTitle(true); }}
                          className="shrink-0 p-1 text-gray-400 hover:text-blue-600 transition-colors"
                          title="Edit title"
                        >
                          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" d="m16.862 4.487 1.687-1.688a1.875 1.875 0 1 1 2.652 2.652L10.582 16.07a4.5 4.5 0 0 1-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 0 1 1.13-1.897l8.932-8.931Z" />
                          </svg>
                        </button>
                      </div>
                    )}
                    <p className="text-xs text-gray-400 mt-0.5">ID: {uploaded.id.slice(0, 8)} · {uploadedFiles.length} file{uploadedFiles.length !== 1 ? "s" : ""} uploaded</p>
                  </div>
                </div>

                {/* Uploaded files list */}
                {uploadedFiles.length > 0 && (
                  <ul className="space-y-2">
                    {uploadedFiles.map(f => (
                      <li key={f.name} className="flex items-center justify-between bg-gray-50 rounded-lg border border-gray-100 px-4 py-2.5 text-sm">
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="shrink-0 text-xs font-bold uppercase px-2 py-0.5 rounded" style={{ background: "#e8f3fb", color: "#0075BE" }}>
                            {f.ext}
                          </span>
                          <span className="truncate text-gray-700">{f.name}</span>
                        </div>
                        <div className="flex items-center gap-3 shrink-0 ml-4">
                          <span className="text-xs text-gray-400">{(f.size / 1024).toFixed(0)} KB</span>
                          <button
                            type="button"
                            onClick={() => removeUploadedFile(f.name)}
                            className="text-gray-300 hover:text-red-400 transition-colors"
                            aria-label="Remove file"
                          >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" />
                            </svg>
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}

                {/* Add more files */}
                {addingMore ? (
                  <div
                    onClick={() => addMoreRef.current?.click()}
                    onDragOver={(e) => { e.preventDefault(); setDraggingMore(true); }}
                    onDragLeave={() => setDraggingMore(false)}
                    onDrop={(e) => { e.preventDefault(); setDraggingMore(false); handleMoreFiles(e.dataTransfer.files); }}
                    className={`cursor-pointer rounded-xl border-2 border-dashed transition-colors px-6 py-8 text-center ${
                      draggingMore ? "border-[#0075BE] bg-blue-50" : "border-gray-200 bg-white hover:border-[#0075BE] hover:bg-blue-50/40"
                    }`}
                  >
                    <input ref={addMoreRef} type="file" multiple accept={accepted.join(",")} className="sr-only" onChange={e => handleMoreFiles(e.target.files)} />
                    <p className="text-sm font-medium text-gray-700">Drop files here or <span style={{ color: "#0075BE" }}>browse</span></p>
                    <p className="text-xs text-gray-400 mt-1">PDF, DOCX, TXT, MD, XLSX, CSV</p>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setAddingMore(true)}
                    className="w-full flex items-center justify-center gap-2 py-2.5 border border-dashed border-gray-300 rounded-xl text-sm text-gray-500 hover:border-[#0075BE] hover:text-[#0075BE] transition-colors"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
                    </svg>
                    Add more files
                  </button>
                )}

                {/* Actions */}
                <div className="flex items-center justify-between pt-1 border-t border-gray-100">
                  <button
                    type="button"
                    onClick={startOver}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold text-white bg-red-500 hover:bg-red-600 transition-colors"
                  >
                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="m14.74 9-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 0 1-2.244 2.077H8.084a2.25 2.25 0 0 1-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 0 0-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 0 1 3.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 0 0-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 0 0-7.5 0" />
                    </svg>
                    Delete & Start Over
                  </button>
                  <a
                    href={`/step-2-generate-test-cases?kbId=${uploaded.id}&kbName=${encodeURIComponent(kbName || uploaded.name)}&files=${encodeURIComponent(uploadedFiles.map(f => f.name).join(","))}`}
                    className="px-5 py-2.5 rounded-full text-sm font-semibold text-white transition-opacity hover:opacity-90 flex items-center gap-1.5"
                    style={{ backgroundColor: "#0075BE" }}
                  >
                    Next: Generate Test Cases
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="m8.25 4.5 7.5 7.5-7.5 7.5" />
                    </svg>
                  </a>
                </div>
              </div>
            ) : (
              <div className="space-y-5">

                {/* Test Case Title — full width */}
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                    Test Case Title <span className="text-red-400">*</span>
                  </label>
                  <input
                    type="text"
                    autoComplete="off"
                    placeholder="e.g. IST Project Automation Testing Round 01"
                    value={testCaseTitle}
                    onChange={e => { setTestCaseTitle(e.target.value); saveSession({ testCaseTitle: e.target.value }); }}
                    className="w-full px-4 py-2.5 border border-gray-300 rounded-xl text-sm text-gray-900 focus:outline-none"
                    onFocus={e => e.currentTarget.style.boxShadow = '0 0 0 2px #0075BE33'}
                    onBlur={e => e.currentTarget.style.boxShadow = ''}
                  />
                  {pendingUpload && !testCaseTitle.trim() && (
                    <p className="text-xs text-amber-600 mt-1.5">Enter a title above — files will upload automatically once you do.</p>
                  )}
                </div>

                {/* Drop zone */}
                <div
                  onClick={() => !uploading && inputRef.current?.click()}
                  onDragOver={(e) => { e.preventDefault(); if (!uploading) setDragging(true); }}
                  onDragLeave={() => setDragging(false)}
                  onDrop={e => { if (!uploading) handleDrop(e); }}
                  className={`relative cursor-pointer rounded-xl border-2 border-dashed transition-colors px-8 py-14 text-center ${
                    dragging
                      ? "border-[#0075BE] bg-blue-50"
                      : "border-gray-200 bg-white hover:border-[#0075BE] hover:bg-blue-50/40"
                  }`}
                >
                  <input
                    ref={inputRef}
                    type="file"
                    multiple
                    accept={accepted.join(",")}
                    className="sr-only"
                    onChange={(e) => addFiles(e.target.files)}
                  />
                  <div className="flex flex-col items-center gap-3 pointer-events-none">
                    <svg className="w-10 h-10 text-gray-300" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M12 16.5V9.75m0 0 3 3m-3-3-3 3M6.75 19.5a4.5 4.5 0 0 1-1.41-8.775 5.25 5.25 0 0 1 10.233-2.33 3 3 0 0 1 3.758 3.848A3.752 3.752 0 0 1 18 19.5H6.75Z" />
                    </svg>
                    <div>
                      <p className="text-sm font-medium text-gray-700">
                        Drop files here or{" "}
                        <span style={{ color: "#0075BE" }}>browse</span>
                      </p>
                      <p className="text-xs text-gray-400 mt-1">PDF, DOCX, TXT, MD, XLSX, CSV · max 50 MB per file</p>
                    </div>
                  </div>
                </div>

                {/* File list */}
                {files.length > 0 && (
                  <ul className="space-y-2">
                    {files.map((f) => (
                      <li key={f.name} className="flex items-center justify-between bg-white rounded-lg border border-gray-100 px-4 py-3 text-sm">
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="shrink-0 text-xs font-bold uppercase px-2 py-0.5 rounded" style={{ background: "#e8f3fb", color: "#0075BE" }}>
                            {f.name.split(".").pop()}
                          </span>
                          <span className="truncate text-gray-700">{f.name}</span>
                        </div>
                        <div className="flex items-center gap-3 shrink-0 ml-4">
                          <span className="text-xs text-gray-400">{(f.size / 1024).toFixed(0)} KB</span>
                          <button type="button" onClick={() => removeFile(f.name)} disabled={uploading} className="text-gray-300 hover:text-red-400 transition-colors disabled:pointer-events-none" aria-label="Remove file">
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" />
                            </svg>
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}

                {/* Uploading indicator */}
                {uploading && (
                  <div className="rounded-xl border border-blue-100 bg-blue-50 px-5 py-4 flex items-center gap-3">
                    <svg className="w-5 h-5 animate-spin shrink-0" style={{ color: "#0075BE" }} fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" />
                    </svg>
                    <p className="text-sm font-semibold" style={{ color: "#0075BE" }}>Uploading files…</p>
                  </div>
                )}

                {/* Error */}
                {error && (
                  <p className="text-xs text-red-500 bg-red-50 border border-red-100 rounded-lg px-4 py-3">{error}</p>
                )}

              </div>
            )}
          </div>
        </div>
      </div>

      {/* Step navigation */}
      <div className="bg-white border-t border-gray-100 px-6 py-4">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <a
            href="/"
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full text-sm font-semibold border border-gray-200 text-gray-600 hover:border-gray-300 hover:bg-gray-50 transition-colors"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="m15.75 19.5-7.5-7.5 7.5-7.5" />
            </svg>
            Home
          </a>
          <a
            href={uploaded && uploadedFiles.length >= 2
              ? `/step-2-generate-test-cases?kbId=${uploaded.id}&kbName=${encodeURIComponent(kbName || uploaded.name)}&files=${encodeURIComponent(uploadedFiles.map(f => f.name).join(","))}`
              : "#"}
            aria-disabled={!uploaded || uploadedFiles.length < 2}
            className={`inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full text-sm font-semibold text-white transition-opacity ${uploaded && uploadedFiles.length >= 2 ? "hover:opacity-90" : "opacity-40 pointer-events-none cursor-not-allowed"}`}
            style={{ backgroundColor: "#0075BE" }}
          >
            Generate Test Cases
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
