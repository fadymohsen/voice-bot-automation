import { ImageResponse } from "next/og";

export const runtime = "edge";
export const alt = "Voice Bot Test Automation | IST Networks";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OgImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: 1200,
          height: 630,
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "linear-gradient(135deg, #0075BE 0%, #005691 100%)",
          padding: "72px 80px",
          fontFamily: "sans-serif",
        }}
      >
        {/* Top: label */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 12,
          }}
        >
          <div
            style={{
              background: "rgba(255,255,255,0.15)",
              borderRadius: 100,
              padding: "8px 20px",
              color: "#fff",
              fontSize: 18,
              letterSpacing: 2,
              textTransform: "uppercase",
            }}
          >
            Quality Management
          </div>
        </div>

        {/* Middle: title */}
        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          <div
            style={{
              fontSize: 72,
              fontWeight: 800,
              color: "#ffffff",
              lineHeight: 1.1,
              letterSpacing: -1,
            }}
          >
            Voice Bot
            <br />
            Test Automation
          </div>
          <div
            style={{
              fontSize: 26,
              color: "rgba(255,255,255,0.75)",
              lineHeight: 1.5,
              maxWidth: 700,
            }}
          >
            Upload your KB → generate test cases → simulate live calls → score
            transcripts → report
          </div>
        </div>

        {/* Bottom: brand */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 16,
            }}
          >
            {/* IST logo mark */}
            <div
              style={{
                background: "#ffffff",
                borderRadius: 10,
                width: 56,
                height: 56,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: 22,
                fontWeight: 900,
                color: "#0075BE",
                letterSpacing: -1,
              }}
            >
              IST
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
              <span style={{ color: "#ffffff", fontSize: 22, fontWeight: 700 }}>
                IST Networks
              </span>
              <span style={{ color: "rgba(255,255,255,0.6)", fontSize: 16 }}>
                a Teleperformance Company
              </span>
            </div>
          </div>

          {/* Pipeline steps */}
          <div
            style={{
              display: "flex",
              gap: 10,
            }}
          >
            {["KB Ingestion", "Call Sim", "Scoring", "Report"].map((s) => (
              <div
                key={s}
                style={{
                  background: "rgba(255,255,255,0.12)",
                  borderRadius: 8,
                  padding: "8px 14px",
                  color: "rgba(255,255,255,0.85)",
                  fontSize: 15,
                  fontWeight: 500,
                }}
              >
                {s}
              </div>
            ))}
          </div>
        </div>
      </div>
    ),
    size
  );
}
