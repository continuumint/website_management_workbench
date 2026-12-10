import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { AvailabilityState } from "@/components/kit/availability-state";
import {
  AVAILABILITY_CODES,
  AVAILABILITY_LABELS,
  type AvailabilityCode,
} from "@/types/availability";

const detail = "Fictional reason for rendering.";

function html(code: AvailabilityCode): string {
  return renderToString(<AvailabilityState code={code} detail={detail} />);
}

describe("AvailabilityState", () => {
  it.each([...AVAILABILITY_CODES])("renders its label and detail for %s", (code) => {
    const rendered = html(code);
    expect(rendered).toContain(AVAILABILITY_LABELS[code]);
    expect(rendered).toContain(detail);
    expect(rendered).toContain(`data-availability-code="${code}"`);
  });

  it("labels the nine states with distinct text", () => {
    const labels = AVAILABILITY_CODES.map((code) => AVAILABILITY_LABELS[code]);
    expect(labels).toHaveLength(9);
    expect(new Set(labels).size).toBe(9);
  });
});
