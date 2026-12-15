import React from "react";

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: "" };
  }

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    const raw = error instanceof Error ? error.message : String(error);
    return { hasError: true, message: raw };
  }

  componentDidCatch(error: unknown): void {
    console.error("Application ErrorBoundary caught:", error);
  }

  render(): React.ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    let friendly = "An unexpected error occurred. Please reload to continue.";
    if (this.state.message.includes("Quota exceeded")) {
      friendly =
        "Cloud storage daily quota has been reached. Your local workspace will continue working normally once reloaded, and quota resets daily.";
    } else if (this.state.message.includes("Missing or insufficient permissions")) {
      friendly =
        "Personal library access requires signing in with a verified account. Please reload and sign in again.";
    }

    return (
      <div
        style={{
          minHeight: "100dvh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: "#111114",
          color: "#F3EFE6",
          padding: 24,
          fontFamily: "system-ui, -apple-system, sans-serif",
        }}
      >
        <div
          style={{
            maxWidth: 420,
            width: "100%",
            padding: 20,
            borderRadius: 12,
            border: "1px solid rgba(213, 190, 151, 0.28)",
            backgroundColor: "#19191E",
            display: "flex",
            flexDirection: "column",
            gap: 12,
          }}
        >
          <div style={{ fontSize: 16, fontWeight: 700, color: "#E8CFA4" }}>
            Orbital Chime
          </div>
          <p style={{ margin: 0, fontSize: 13, lineHeight: 1.5, color: "#C5C2BA" }}>
            {friendly}
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            style={{
              alignSelf: "flex-start",
              padding: "7px 14px",
              borderRadius: 7,
              border: "1px solid rgba(213, 190, 151, 0.45)",
              backgroundColor: "#26241F",
              color: "#F5EAD4",
              fontSize: 13,
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            Reload App
          </button>
        </div>
      </div>
    );
  }
}
