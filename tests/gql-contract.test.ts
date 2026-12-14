import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { validateDocumentAgainstSchema, parseOperationDocument, parseSdl } from "@/gql/contract";
import { readDocuments } from "@/gql/documents";

const snapshot = readFileSync(
  new URL("../src/gql/engine-schema.graphql", import.meta.url),
  "utf8",
);
const schema = parseSdl(snapshot);

describe("engine document contract", () => {
  it("ships a query document for every read operation of the snapshot query type", () => {
    const queryType = schema.types.get("Query");
    if (!queryType?.fields) throw new Error("snapshot has no Query type");
    expect(new Set(readDocuments.map((entry) => entry.name)).size).toBe(readDocuments.length);
    for (const entry of readDocuments) {
      expect(queryType.fields.has(entry.name), entry.name).toBe(true);
    }
  });

  it("keeps every document syntactically valid and schema-derived", () => {
    for (const entry of readDocuments) {
      const operations = parseOperationDocument(entry.document);
      expect(operations, entry.name).toHaveLength(1);
      expect(operations[0]?.name, entry.name).toBe(`${entry.name[0]?.toUpperCase()}${entry.name.slice(1)}Query`);
      expect(() =>
        validateDocumentAgainstSchema(entry.document, schema, "Query"),
      ).not.toThrow(entry.name);
    }
  });
  it("mirrors the frozen engine snapshot byte for byte", () => {
    expect(createHash("sha256").update(snapshot).digest("hex")).toBe(
      "b8c9f4c1e917dd3d17bc74600a74d24bebeaa1c0740bed43b24d8c339155975b",
    );
  });
});
