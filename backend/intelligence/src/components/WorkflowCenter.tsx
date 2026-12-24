import { ArrowRight, ClipboardCheck, FileCheck2, MapPin, Search, UsersRound } from "lucide-react";
import { useEffect, useState } from "react";

export type WorkspaceView = "overview" | "discovery" | "records" | "coverage" | "workflows";
export type PipelineSection = "inquiries" | "properties" | "buyers" | "opportunities" | "revenue";
export type LeadFilter = "all" | "landowner" | "builder";
export type WorkspaceDestination =
  | { view: Exclude<WorkspaceView, "records"> }
  | { view: "records"; section: PipelineSection; leadFilter?: LeadFilter };

type Navigate = (destination: WorkspaceDestination) => void;

const steps = [
  {
    title: "Source off-market land",
    detail: "Review seller inquiries or save parcels from supported county sources. Verify seller intent before advancing a parcel.",
    icon: MapPin,
    action: "Find land",
    destination: { view: "discovery" },
  },
  {
    title: "Qualify and value",
    detail: "Open a saved parcel to review comparable sales, flood and wetlands, acquisition economics, and missing evidence.",
    icon: Search,
    action: "Open saved parcels",
    destination: { view: "records", section: "properties" },
  },
  {
    title: "Verify ownership and contact",
    detail: "Research ownership from the parcel, then review the seller record, contact evidence and outreach restrictions.",
    icon: ClipboardCheck,
    action: "Review sellers",
    destination: { view: "records", section: "inquiries", leadFilter: "landowner" },
  },
  {
    title: "Check buyer demand",
    detail: "Review buyer criteria and price ceilings before advancing a deal or preparing an offer.",
    icon: UsersRound,
    action: "Open buyer criteria",
    destination: { view: "records", section: "buyers" },
  },
  {
    title: "Advance the transaction",
    detail: "Link the parties, review the numbers, and track contracts, title, and closing. Approve outreach and offers before sending.",
    icon: FileCheck2,
    action: "Open opportunities",
    destination: { view: "records", section: "opportunities" },
  },
] satisfies {
  title: string;
  detail: string;
  icon: typeof MapPin;
  action: string;
  destination: WorkspaceDestination;
}[];

const integrations = [
  {
    name: "n8n",
    purpose: "Background runs and handoffs",
    status: "Planned",
    next: "Connect a private runner and report run status, blocked steps, and retries. Verify duplicate-run protection before scheduling jobs.",
  },
  {
    name: "Apify",
    purpose: "Owner enrichment and call-list review",
    status: "Planned",
    next: "Verify source permissions, then connect budgeted lookups and a private list review. Encrypt stored contact data and check call eligibility separately.",
  },
  {
    name: "PORT Operator",
    purpose: "Approval queue for drafts and handoffs",
    status: "Pilot",
    next: "Connect the pilot’s approval queue to parcel and seller records. Verify approval, retry, and audit behavior before enabling delivery.",
  },
  {
    name: "Parallel",
    purpose: "Cited external research",
    status: "Separate branch",
    next: "Integrate the server adapter, verify spending limits, and attach citations to the record under review.",
  },
  {
    name: "Repliers",
    purpose: "Listing and comparable sale evidence",
    status: "Planned",
    next: "Verify feed coverage and allowed uses. Use active listings to flag parcels for review before they enter the off-market pipeline.",
  },
];

function ActionButton({
  label, onClick,
}: {
  label: string;
  onClick: () => void;
}) {
  return (
    <button className="port-workflow-action" type="button" onClick={onClick}>
      {label}<ArrowRight aria-hidden="true" size={15} />
    </button>
  );
}

export function WorkflowShortcuts({ navigate }: { navigate: Navigate }) {
  const shortcuts = [
    { label: "Review seller leads", step: steps[2] },
    { label: "Find land", step: steps[0] },
    { label: "Run parcel review", step: steps[1] },
    { label: "Check buyer criteria", step: steps[3] },
  ];
  return (
    <section className="port-console port-workflow-shortcuts" aria-labelledby="port-next-action">
      <div className="port-workflow-heading">
        <h2 id="port-next-action">Start here</h2>
        <ActionButton label="View workflow" onClick={() => navigate({ view: "workflows" })} />
      </div>
      <div className="port-shortcut-grid">
        {shortcuts.map(({ label, step }) => (
          <button key={label} type="button" onClick={() => navigate(step.destination)}>
            <step.icon aria-hidden="true" size={19} />
            <span>{label}</span>
            <ArrowRight aria-hidden="true" size={15} />
          </button>
        ))}
      </div>
    </section>
  );
}

export function WorkflowCenter({
  navigate, onUnauthorized,
}: {
  navigate: Navigate;
  onUnauthorized: () => void;
}) {
  const [qualification, setQualification] = useState("Checking service configuration…");

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/admin/status", {
      credentials: "same-origin",
      cache: "no-store",
      signal: controller.signal,
    }).then(async (response) => {
      if (controller.signal.aborted) return;
      if (response.status === 401) {
        onUnauthorized();
        return;
      }
      if (!response.ok) throw new Error("Status unavailable");
      const data = await response.json();
      const enabled = data.capabilities?.parcelQualification;
      if (!controller.signal.aborted) {
        setQualification(enabled === true ? "Enabled" : enabled === false ? "Awaiting activation" : "Status unavailable");
      }
    }).catch(() => {
      if (!controller.signal.aborted) setQualification("Status unavailable");
    });
    return () => controller.abort();
  }, [onUnauthorized]);

  return (
    <section className="port-console port-workflow-layout">
      <div>
        <h2>Acquisition workflow</h2>
        <ol className="port-workflow-steps">
          {steps.map((step) => (
            <li key={step.title}>
              <span className="port-workflow-icon"><step.icon size={20} aria-hidden="true" /></span>
              <div>
                <h3>{step.title}</h3>
                <p>{step.detail}</p>
              </div>
              <ActionButton label={step.action} onClick={() => navigate(step.destination)} />
            </li>
          ))}
        </ol>
      </div>
      <div>
        <h2>Integrations</h2>
        <div className="port-integration-status" role="status">
          <span>Parcel qualification</span><strong>{qualification}</strong>
        </div>
        <div className="port-integration-list">
          {integrations.map((integration) => (
            <article className="port-integration" key={integration.name}>
              <div><h3>{integration.name}</h3><span>{integration.status}</span></div>
              <p>{integration.purpose}</p>
              <small>{integration.next}</small>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
