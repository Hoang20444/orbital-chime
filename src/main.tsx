import React from "react";
import ReactDOM from "react-dom/client";
import { App } from "./App.tsx";
import { ErrorBoundary } from "./components/ErrorBoundary.tsx";
import "./styles.css";

function syncCanonicalAndSocialMeta(): void {
  if (typeof window === "undefined" || typeof document === "undefined") return;
  const canonicalUrl = `${window.location.origin}${window.location.pathname}`;
  const coverUrl = `${window.location.origin}/og-cover.jpg`;

  let canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!canonical) {
    canonical = document.createElement("link");
    canonical.rel = "canonical";
    document.head.appendChild(canonical);
  }
  canonical.href = canonicalUrl;

  const ensureMeta = (attr: "property" | "name", key: string, content: string) => {
    let el = document.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
    if (!el) {
      el = document.createElement("meta");
      el.setAttribute(attr, key);
      document.head.appendChild(el);
    }
    el.content = content;
  };

  ensureMeta("property", "og:url", canonicalUrl);
  ensureMeta("property", "og:image", coverUrl);
  ensureMeta("name", "twitter:image", coverUrl);
}

syncCanonicalAndSocialMeta();

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </React.StrictMode>
);
