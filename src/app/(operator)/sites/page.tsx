import type { ReactNode } from "react";

import { AvailabilityNotice } from "@/components/kit/availability-state";
import { DescriptionList } from "@/components/kit/description-list";
import { Panel } from "@/components/kit/panel";
import { ScreenHeader } from "@/components/kit/screen-header";

import { readSitesView, type SitesView } from "@/features/sites/read";
import { requireScreenKind } from "@/server/capability-guards";
import { getSession } from "@/server/session";

import { engineReadScreen, SiteReadinessPanel } from "../engine-read-screen";

/**
 * L5 — sites / assistant setup screen (plan §5.1). The site record and its
 * siteReadiness are read live from the Website Engine for the session's site.
 * The readiness surface decides the operator-facing state: an open gate
 * renders blocked with the gate name visible and is never worked around.
 */

const MONO = "font-mono text-meta";

function mono(value: string | null): ReactNode {
  return value === null ? null : <span className={MONO}>{value}</span>;
}

function SiteRecord({ view }: { view: SitesView }) {
  const { site } = view;
  return (
    <>
      <Panel title="Site record" eyebrow="Website Engine" className="mt-card">
        <DescriptionList
          items={[
            { term: "Site", detail: mono(site.siteUuid) },
            { term: "Tenant", detail: mono(site.tenantUuid) },
            { term: "Origin", detail: site.origin },
            {
              term: "Allowed locales",
              detail: site.allowedLocales.recorded
                ? site.allowedLocales.values.length === 0
                  ? "none"
                  : site.allowedLocales.values.join(", ")
                : null,
            },
            { term: "Source locale", detail: site.sourceLocale },
            { term: "Authority mode", detail: site.authorityMode },
            { term: "Active configuration version", detail: mono(site.activeConfigVersionUuid) },
            { term: "Revision", detail: site.revision },
            { term: "Updated by", detail: site.updatedBy },
            { term: "Updated at", detail: site.updatedAt },
          ]}
        />
      </Panel>
      <SiteReadinessPanel readiness={view.readiness} className="mt-card" />
    </>
  );
}

export default async function SitesPage() {
  const session = await getSession();
  const screen = await requireScreenKind(session);
  if (screen.kind === "denied" || screen.kind === "unavailable") {
    return (
      <AvailabilityNotice
        code={screen.kind === "denied" ? "permission-denied" : "not-available"}
        detail={screen.reason}
      />
    );
  }
  return (
    <>
      <ScreenHeader
        eyebrow="Lead pilot"
        title="Sites / assistant setup"
        purpose="The site record — origin, allowed and source locales, authority mode and the active assistant configuration version — and its readiness from the Website Engine: configuration version state, Marketing connection state, intake certification and the open gates. An open gate renders blocked with its name; a green connection indicator elsewhere is never taken as certification."
      />
      {await engineReadScreen({
        screen: "sites-assistant",
        session,
        read: (input) => readSitesView(input),
        render: (view) => <SiteRecord view={view} />,
      })}
    </>
  );
}
