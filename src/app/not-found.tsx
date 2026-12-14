import Image from "next/image";
import Link from "next/link";

export default function NotFound() {
  return (
    <div className="min-h-screen bg-white flex flex-col items-center justify-center relative overflow-hidden">
      {/* Background logo watermark */}
      <div className="absolute inset-0 flex items-center justify-center pointer-events-none select-none">
        <Image
          src="/ist-logo.png"
          alt=""
          width={700}
          height={495}
          className="opacity-[0.04]"
          aria-hidden="true"
        />
      </div>

      {/* Content */}
      <div className="relative text-center px-6">
        <p
          className="text-9xl font-black tracking-tight mb-4"
          style={{ color: "#0075BE" }}
        >
          404
        </p>
        <h1 className="text-2xl font-bold text-gray-900 mb-3">
          Page not found
        </h1>
        <p className="text-sm text-gray-500 max-w-sm mx-auto mb-10">
          The page you&apos;re looking for doesn&apos;t exist or has been moved.
        </p>
        <Link
          href="/"
          className="inline-flex items-center gap-2 px-6 py-3 rounded-full text-sm font-semibold text-white transition-opacity hover:opacity-90"
          style={{ backgroundColor: "#0075BE" }}
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 19.5 3 12m0 0 7.5-7.5M3 12h18" />
          </svg>
          Back to Home
        </Link>
      </div>

      {/* Footer */}
      <p className="absolute bottom-6 text-xs text-gray-300">
        IST Networks — a Teleperformance Company
      </p>
    </div>
  );
}
