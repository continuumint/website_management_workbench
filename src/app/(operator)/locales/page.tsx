import { AvailabilityNotice } from "@/components/kit/availability-state";
import { ScreenHeader } from "@/components/kit/screen-header";
import { readLocalesView, type LocalesView } from "@/features/locales/read";
import {
  ArtifactListPanel,
  PolicyPanel,
} from "@/features/locales/panels";
import { requireScreenKind } from "@/server/capability-guards";
import { getSession } from "@/server/session";

import { engineReadScreen } from "../engine-read-screen";

/**
 * L5 — locales screen (W-05 preview, contract v0.5). Read paths only: the
 * active translation policy behind translationPolicyForSite and the
 * generated artifacts behind artifactList (kind, locale, content hash and
 * provenance "generated from" the policy and content versions). Locale
 * writes stay engine-side; this screen dispatches nothing.
 */

function LocalesBody({ view }: { view: LocalesView }) {
  return (
    <>
      {view.policy === null ? null : <PolicyPanel policy={view.policy} />}
      {view.artifacts === null ? null : <ArtifactListPanel view={view.artifacts} />}
    </>
  );
}

export default async function LocalesPage() {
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
        eyebrow="Publishing"
        title="Locales"
        purpose="The site's translation policy (required and optional locales with the engine's own locale counts) and the artifacts the engine generated from the active policy, each with its locale, content hash and provenance, from the Website Engine."
      />
      {await engineReadScreen({
        screen: "locales",
        session,
        read: (input) => readLocalesView(input),
        render: (view) => <LocalesBody view={view} />,
      })}
    </>
  );
}
