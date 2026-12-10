/**
 * L1 — home of engine GraphQL read documents.
 *
 * Until the engine publishes its schema snapshot (E-00, gateway confirmation
 * 7), no shipped read document exists. When documents land, the guard below
 * keeps them read-only: a read document that mentions a mutation is a phase
 * violation (kickoff §6, supplier documents.ts pattern, plan §12 guard).
 */

export type EngineReadDocument = {
  name: string;
  document: string;
};

export class ReadOnlyDocumentError extends Error {}

export function assertReadDocumentsStayReadOnly(
  documents: ReadonlyArray<EngineReadDocument>,
): void {
  for (const entry of documents) {
    if (/\bmutation\b/i.test(entry.document)) {
      throw new ReadOnlyDocumentError(`Read document "${entry.name}" mentions a mutation`);
    }
  }
}

/** Shipped read documents; empty until an engine contract exists. */
export const readDocuments: ReadonlyArray<EngineReadDocument> = [];
