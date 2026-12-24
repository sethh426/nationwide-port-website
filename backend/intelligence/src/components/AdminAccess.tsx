import { useState, useCallback, useEffect, useRef, useLayoutEffect } from "react";
import { GitBranch, LayoutDashboard, List, Map, MapPin } from "lucide-react";
import { startAuthentication, startRegistration } from "@simplewebauthn/browser";
import { RevenueDashboard } from "./RevenueDashboard";
import { ParcelDiscovery } from "./ParcelDiscovery";
import { NationalCoverage } from "./NationalCoverage";
import { LiveRecords } from "./LiveRecords";
import { WorkflowCenter, WorkflowShortcuts, type WorkspaceDestination, type WorkspaceView } from "./WorkflowCenter";

const navigation = [
  { view: "overview", label: "Overview", icon: LayoutDashboard },
  { view: "discovery", label: "Find land", icon: MapPin },
  { view: "records", section: "inquiries", label: "Pipeline", icon: List },
  { view: "workflows", label: "Workflows", icon: GitBranch },
  { view: "coverage", label: "Coverage", icon: Map },
] as const;

const headings: Record<WorkspaceView, string> = {
  overview: "Command center",
  discovery: "Property discovery",
  records: "Deal pipeline",
  workflows: "Workflows & integrations",
  coverage: "National coverage",
};

async function post(path: string, body: unknown) {
  const response = await fetch("/api/admin/" + path, {
    method: "POST",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw new Error("Request failed");
  return response.json();
}

export function AdminAccess() {
  const [destination, setDestination] = useState<WorkspaceDestination>({ view: "overview" });
  const [secret, setSecret] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const focusAfterNavigation = useRef(false);
  const { view } = destination;

  function navigate(next: WorkspaceDestination) {
    focusAfterNavigation.current = true;
    setDestination({ ...next });
  }

  useLayoutEffect(() => {
    if (!focusAfterNavigation.current) return;
    focusAfterNavigation.current = false;
    heading.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0 });
  }, [destination]);

  const onUnauthorized = useCallback(() => {
    setAuthenticated(false);
    setDestination({ view: "overview" });
    setMessage("Session expired. Sign in again.");
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/admin/status", {
      credentials: "same-origin",
      cache: "no-store",
      signal: controller.signal,
    }).then((response) => {
      if (response.ok && !controller.signal.aborted) setAuthenticated(true);
    }).catch(() => {});
    return () => controller.abort();
  }, []);

  async function run(enroll: boolean) {
    setBusy(true);
    setMessage("");
    try {
      const prefix = enroll ? "enroll" : "login";
      const data = await post(prefix + "/options", enroll ? { secret } : {});
      const response = enroll
        ? await startRegistration({ optionsJSON: data.options })
        : await startAuthentication({ optionsJSON: data.options });
      await post(prefix + "/verify", { attempt: data.attempt, response, ...(enroll ? { secret } : {}) });
      setSecret("");
      if (enroll) setMessage("Passkey registered. Sign in to continue.");
      else {
        setAuthenticated(true);
        setMessage("");
      }
    } catch {
      setMessage("Unable to complete the request. Check your passkey or enrollment configuration.");
    } finally {
      setBusy(false);
    }
  }

  async function signOut() {
    setBusy(true);
    try {
      await post("logout", {});
      setAuthenticated(false);
      setDestination({ view: "overview" });
      setMessage("Signed out.");
    } catch {
      setMessage("Sign-out failed. Retry.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className={"port-shell " + (authenticated ? "port-signed-in" : "port-signed-out")}>
      <section className="port-workspace">
        <header className="port-brand">
          <div className="port-wordmark">
            <svg className="port-mark" aria-hidden="true" width="34" height="34" viewBox="0 0 34 34" fill="none">
              <circle cx="17" cy="17" r="16" stroke="currentColor" />
              <path d="M5 23 14 14l6 6 5-5 4 8H5Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
              <circle cx="23" cy="10" r="2.5" fill="currentColor" />
            </svg>
            PORT <small>PRIVATE INTELLIGENCE</small>
          </div>
          <div className="port-heading">
            <h1 ref={heading} tabIndex={-1}>{authenticated ? headings[view] : "Private workspace"}</h1>
            {!authenticated && <p>Secure access to PORT intelligence</p>}
          </div>
        </header>
        {authenticated ? (
          <>
            <button className="port-signout" disabled={busy} onClick={() => void signOut()}>Sign out</button>
            <nav className="port-primary" aria-label="Workspace">
              {navigation.map((item) => (
                <button key={item.view} aria-pressed={view === item.view} onClick={() => navigate(item)}>
                  <item.icon className="port-nav-icon" aria-hidden="true" />
                  <span>{item.label}</span>
                </button>
              ))}
            </nav>
            <div className="port-content">
              {view === "overview" && (
                <div className="port-command-overview">
                  <WorkflowShortcuts navigate={navigate} />
                  <section className="port-console port-overview">
                    <div className="port-section-heading"><div><h2>Business performance</h2></div></div>
                    <RevenueDashboard onUnauthorized={onUnauthorized} />
                  </section>
                </div>
              )}
              {view === "records" && (
                <LiveRecords
                  key={destination.section}
                  section={destination.section}
                  leadFilter={destination.leadFilter ?? "all"}
                  onSectionChange={(section) => navigate({ view: "records", section })}
                  onLeadFilterChange={(leadFilter) => setDestination({ ...destination, leadFilter })}
                  onUnauthorized={onUnauthorized}
                />
              )}
              {view === "discovery" && (
                <ParcelDiscovery onUnauthorized={onUnauthorized} onViewPipeline={() => navigate({ view: "records", section: "properties" })} />
              )}
              {view === "workflows" && <WorkflowCenter navigate={navigate} onUnauthorized={onUnauthorized} />}
              {view === "coverage" && <NationalCoverage onUnauthorized={onUnauthorized} />}
            </div>
          </>
        ) : (
          <>
            <button className="w-full rounded bg-emerald-700 p-3" disabled={busy} onClick={() => void run(false)}>Sign in with passkey</button>
            <details>
              <summary>Initial administrator setup</summary>
              <input className="w-full border p-2" type="password" autoComplete="off" value={secret} onChange={(event) => setSecret(event.target.value)} placeholder="Enrollment token" aria-label="Enrollment token" />
              <button disabled={busy || !secret} onClick={() => void run(true)}>Register passkey</button>
            </details>
          </>
        )}
        <p className="port-session-message" role="status">{message}</p>
      </section>
    </main>
  );
}
