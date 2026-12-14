import Image from "next/image";
import Link from "next/link";

export default function NotFound() {
  return (
    <div className="min-h-screen bg-white flex flex-col">
      {/* Header */}
      <header className="border-b border-gray-100 px-6 py-0">
        <div className="max-w-2xl mx-auto flex items-center h-16">
          <Image
            src="/ist-logo.png"
            alt="IST Networks"
            width={56}
            height={40}
            priority
          />
        </div>
      </header>

      {/* Body */}
      <main className="flex-1 flex flex-col items-center justify-center px-6 text-center">
        {/* 404 number */}
        <p
          className="text-8xl font-black tracking-tight mb-4"
          style={{ color: "#0075BE" }}
        >
          404
        </p>

        <h1 className="text-2xl font-bold text-gray-900 mb-3">
          Page not found
        </h1>
        <p className="text-sm text-gray-500 max-w-sm mb-10">
          The page you&apos;re looking for doesn&apos;t exist or has been moved.
        </p>

        <Link
          href="/"
          className="inline-flex items-center gap-2 px-6 py-3 rounded-full text-sm font-semibold text-white transition-opacity hover:opacity-90"
          style={{ backgroundColor: "#0075BE" }}
        >
          <svg
            className="w-4 h-4"
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            viewBox="0 0 24 24"
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 19.5 3 12m0 0 7.5-7.5M3 12h18" />
          </svg>
          Back to Home
        </Link>
      </main>

      {/* Footer */}
      <footer className="py-6 px-6 text-center text-xs text-gray-300">
        IST Networks — a Teleperformance Company
      </footer>
    </div>
  );
}
