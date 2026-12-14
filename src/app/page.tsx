export default function Home() {
  const pipeline = [
    {
      phase: "01",
      title: "Knowledge Base Ingestion",
      description:
        "Parse the KB document and generate structured test cases with expected answers — no manual copy-paste.",
      tags: ["Claude API", "JSON Schema", "Auto-generated"],
    },
    {
      phase: "02",
      title: "Live Call Simulation",
      description:
        "A voice agent dials the bot's number, speaks each test question, and records the response — fully unattended.",
      tags: ["Vapi / Retell", "Twilio", "Parallel calls"],
    },
    {
      phase: "03",
      title: "Transcript Retrieval",
      description:
        "Pull transcripts automatically from Sprinklr by call ID or timestamp, with agent-side recording as a fallback.",
      tags: ["Sprinklr API", "Auto-transcription", "Dual-source"],
    },
    {
      phase: "04",
      title: "AI Scoring",
      description:
        "Score each answer correct / partial / wrong using a fixed rubric and judge prompt. Critical-question failures halt the run.",
      tags: ["LLM Judge", "Rubric-based", "Critical-flag"],
    },
    {
      phase: "05",
      title: "Report & Retest",
      description:
        "Generate a pass/fail report and trigger a retest loop for failed cases. Human review on flagged items only.",
      tags: ["Automated report", "Retest loop", "Human-in-the-loop"],
    },
  ];

  const coverageItems = [
    "In-KB questions",
    "Out-of-KB (hallucination check)",
    "Caller interruptions",
    "Background noise",
    "Egyptian Arabic & code-switching",
    "Human escalation requests",
    "Response latency",
    "2–3 runs per case",
  ];

  return (
    <div className="min-h-screen bg-white font-sans">
      {/* Nav */}
      <header className="border-b border-gray-100">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div
              className="h-8 w-8 rounded-sm flex items-center justify-center text-white text-xs font-bold"
              style={{ backgroundColor: "#0075BE" }}
            >
              IST
            </div>
            <span className="text-sm font-semibold text-gray-900 tracking-tight">
              IST Networks
            </span>
            <span className="text-gray-300 text-sm">|</span>
            <span className="text-sm text-gray-500">Voice Bot Automation</span>
          </div>
          <span className="text-xs text-gray-400 hidden sm:block">
            A Teleperformance Company
          </span>
        </div>
      </header>

      {/* Hero */}
      <section
        className="py-24 px-6"
        style={{ background: "linear-gradient(135deg, #0075BE 0%, #005691 100%)" }}
      >
        <div className="max-w-6xl mx-auto">
          <p className="text-sm font-medium tracking-widest uppercase text-blue-200 mb-4">
            Conversational AI Quality
          </p>
          <h1 className="text-4xl sm:text-5xl font-bold text-white leading-tight max-w-3xl mb-6">
            Voice Bot Test Automation
          </h1>
          <p className="text-lg text-blue-100 max-w-2xl leading-relaxed mb-10">
            From KB to call to score — a fully automated IVR testing pipeline that
            replaces manual file-shuffling with one-click regression testing across
            Arabic, English, and mixed-dialect interactions.
          </p>
          <div className="flex flex-wrap gap-4">
            <a
              href="#pipeline"
              className="inline-flex items-center gap-2 bg-white text-sm font-semibold px-6 py-3 rounded-full transition-opacity hover:opacity-90"
              style={{ color: "#0075BE" }}
            >
              View Pipeline
            </a>
            <a
              href="#coverage"
              className="inline-flex items-center gap-2 border border-white/40 text-white text-sm font-semibold px-6 py-3 rounded-full hover:bg-white/10 transition-colors"
            >
              Test Coverage
            </a>
          </div>
        </div>
      </section>

      {/* Stats */}
      <section className="border-b border-gray-100">
        <div className="max-w-6xl mx-auto px-6 py-10 grid grid-cols-2 sm:grid-cols-4 gap-8">
          {[
            { value: "5", label: "Pipeline phases" },
            { value: "100%", label: "Trigger automation" },
            { value: "3×", label: "Runs per test case" },
            { value: "10+", label: "Test scenario types" },
          ].map((s) => (
            <div key={s.label}>
              <p className="text-3xl font-bold" style={{ color: "#0075BE" }}>
                {s.value}
              </p>
              <p className="text-sm text-gray-500 mt-1">{s.label}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Pipeline */}
      <section id="pipeline" className="py-20 px-6 bg-gray-50">
        <div className="max-w-6xl mx-auto">
          <p className="text-xs font-semibold tracking-widest uppercase text-gray-400 mb-2">
            Automation Pipeline
          </p>
          <h2 className="text-2xl font-bold text-gray-900 mb-12">
            End-to-end, one trigger
          </h2>

          <div className="flex flex-col gap-4">
            {pipeline.map((step, i) => (
              <div
                key={step.phase}
                className="bg-white rounded-xl border border-gray-100 p-6 flex flex-col sm:flex-row sm:items-center gap-4 shadow-sm"
              >
                <div
                  className="text-3xl font-black tabular-nums shrink-0 w-12"
                  style={{ color: i === 0 ? "#0075BE" : "#cbd5e1" }}
                >
                  {step.phase}
                </div>
                <div className="flex-1">
                  <h3 className="text-base font-semibold text-gray-900 mb-1">
                    {step.title}
                  </h3>
                  <p className="text-sm text-gray-500 leading-relaxed">
                    {step.description}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2 shrink-0">
                  {step.tags.map((tag) => (
                    <span
                      key={tag}
                      className="text-xs px-2.5 py-1 rounded-full bg-blue-50 font-medium"
                      style={{ color: "#0075BE" }}
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Test Coverage */}
      <section id="coverage" className="py-20 px-6">
        <div className="max-w-6xl mx-auto grid sm:grid-cols-2 gap-16 items-start">
          <div>
            <p className="text-xs font-semibold tracking-widest uppercase text-gray-400 mb-2">
              Test Coverage
            </p>
            <h2 className="text-2xl font-bold text-gray-900 mb-4">
              Beyond happy-path questions
            </h2>
            <p className="text-gray-500 leading-relaxed text-sm">
              The deck covers in-KB Q&A well. The full automation layer adds the
              edge cases that reveal real production risk — hallucination, dialect
              variance, latency, and escalation paths.
            </p>
          </div>
          <ul className="grid grid-cols-1 gap-3">
            {coverageItems.map((item) => (
              <li key={item} className="flex items-center gap-3 text-sm text-gray-700">
                <span
                  className="h-1.5 w-1.5 rounded-full shrink-0"
                  style={{ backgroundColor: "#0075BE" }}
                />
                {item}
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Next Steps */}
      <section className="py-20 px-6 bg-gray-50">
        <div className="max-w-6xl mx-auto">
          <p className="text-xs font-semibold tracking-widest uppercase text-gray-400 mb-2">
            Suggested Next Steps
          </p>
          <h2 className="text-2xl font-bold text-gray-900 mb-10">
            Start the pilot
          </h2>
          <div className="grid sm:grid-cols-3 gap-6">
            {[
              {
                n: "1",
                title: "Define test-case schema",
                body: "Agree on the JSON format that flows from KB parser through to the scoring engine.",
              },
              {
                n: "2",
                title: "Write the scoring rubric",
                body: "Lock the judge prompt and rubric. Validate against 30 hand-scored answers before trusting it.",
              },
              {
                n: "3",
                title: "Run the first batch end-to-end",
                body: "Design the step-by-step pilot pipeline and execute the first fully automated test run.",
              },
            ].map((step) => (
              <div
                key={step.n}
                className="bg-white rounded-xl border border-gray-100 p-6 shadow-sm"
              >
                <span
                  className="text-xs font-bold tracking-widest uppercase"
                  style={{ color: "#0075BE" }}
                >
                  Step {step.n}
                </span>
                <h3 className="text-base font-semibold text-gray-900 mt-2 mb-2">
                  {step.title}
                </h3>
                <p className="text-sm text-gray-500 leading-relaxed">{step.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-gray-100 py-8 px-6">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-gray-400">
          <span>IST Networks — A Teleperformance Company</span>
          <span>Architects of bold experiences and engineers of real outcomes</span>
        </div>
      </footer>
    </div>
  );
}
