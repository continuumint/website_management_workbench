import { describe, expect, it } from "vitest";

import * as documents from "@/gql/documents";
import {
  assertReadDocumentsStayReadOnly,
  type EngineReadDocument,
  readDocuments,
  ReadOnlyDocumentError,
} from "@/gql/documents";

function isDocument(value: unknown): value is EngineReadDocument {
  if (typeof value !== "object" || value === null || !("document" in value) || !("name" in value)) {
    return false;
  }
  return typeof value.document === "string" && typeof value.name === "string";
}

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

  it("allowlists exactly createTenant and recordContentDecision as mutations, outside the read set", () => {
    const values: unknown[] = Object.values(documents);
    const mutations = values
      .filter((value): value is EngineReadDocument => isDocument(value) && /^\s*mutation\b/i.test(value.document))
      .map((entry) => entry.name)
      .sort();
    expect(mutations).toEqual(["createTenant", "recordContentDecision"]);
    const readNames = readDocuments.map((entry) => entry.name);
    for (const name of mutations) expect(readNames).not.toContain(name);
  });
});
