import { describe, expect, it } from "vitest";

import {
  assertReadDocumentsStayReadOnly,
  readDocuments,
  ReadOnlyDocumentError,
} from "@/gql/documents";

describe("read-only phase guard", () => {
  it("keeps every shipped read document free of mutations", () => {
    expect(() => assertReadDocumentsStayReadOnly(readDocuments)).not.toThrow();
  });

  it("fails a read document that mentions a mutation", () => {
    expect(() =>
      assertReadDocumentsStayReadOnly([
        { name: "leadsList", document: "query ListLeads { leads { id } }" },
        { name: "enablePilot", document: "mutation EnablePilot { enablePilot { ok } }" },
      ]),
    ).toThrow(ReadOnlyDocumentError);
  });
});
