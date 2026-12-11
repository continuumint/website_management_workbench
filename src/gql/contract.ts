/**
 * Contract check for shipped engine read documents.
 *
 * A tiny tokenizer plus parser for the subset of GraphQL the engine
 * snapshot and the query documents use: type / scalar / enum definitions,
 * named query operations with variable declarations, and field selections
 * with arguments. No codegen dependency; a document that does not parse, or
 * that references a field, argument, or type the snapshot does not declare,
 * fails `validateDocumentAgainstSchema`.
 */

export type GqlToken = { kind: "name" | "punct" | "value"; text: string };

const PUNCTUATION = new Set(["(", ")", "[", "]", "{", "}", ":", "!", "=", "|", "<", ">", "$"]);

export type TypeRef = { base: string; list: boolean };

export type SdlField = { type: TypeRef; args: Map<string, TypeRef> };

export type SdlType = {
  kind: "object" | "scalar" | "enum";
  fields: Map<string, SdlField> | null;
  enumValues: Set<string> | null;
};

export type SdlSchema = { types: Map<string, SdlType> };

export type SelectionNode = {
  name: string;
  args: Map<string, { kind: "var"; name: string } | { kind: "value"; value: string }>;
  selections: SelectionNode[] | null;
};

export type OperationDefinition = {
  op: "query" | "mutation";
  name: string | null;
  variables: Map<string, TypeRef>;
  selections: SelectionNode[];
};

function tokenize(source: string): GqlToken[] {
  const tokens: GqlToken[] = [];
  let i = 0;
  while (i < source.length) {
    const ch = source[i]!;
    if (ch === "#") {
      const end = source.indexOf("\n", i);
      i = end === -1 ? source.length : end + 1;
      continue;
    }
    if (ch === '"') {
      if (source.startsWith('"""', i)) {
        const end = source.indexOf('"""', i + 3);
        if (end === -1) throw new Error("unterminated block string");
        i = end + 3;
        continue;
      }
      let j = i + 1;
      while (j < source.length) {
        if (source[j] === "\\") {
          j += 2;
          continue;
        }
        if (source[j] === '"') break;
        j += 1;
      }
      if (source[j] !== '"') throw new Error("unterminated string");
      i = j + 1;
      continue;
    }
    if (/\s/.test(ch) || ch === ",") {
      i += 1;
      continue;
    }
    if (/[A-Za-z_]/.test(ch)) {
      let j = i + 1;
      while (j < source.length && /[A-Za-z0-9_]/.test(source[j]!)) j += 1;
      tokens.push({ kind: "name", text: source.slice(i, j) });
      i = j;
      continue;
    }
    if (/[0-9-]/.test(ch)) {
      let j = i + 1;
      while (j < source.length && /[0-9.eE+-]/.test(source[j]!)) j += 1;
      tokens.push({ kind: "value", text: "number" });
      i = j;
      continue;
    }
    if (PUNCTUATION.has(ch)) {
      tokens.push({ kind: "punct", text: ch });
      i += 1;
      continue;
    }
    throw new Error(`unexpected character ${JSON.stringify(ch)}`);
  }
  return tokens;
}

function tokenAt(tokens: GqlToken[], i: number): GqlToken {
  const token = tokens[i];
  if (!token) throw new Error("unexpected end of input");
  return token;
}

function expect(tokens: GqlToken[], i: number, text: string): number {
  const token = tokenAt(tokens, i);
  if (token.text !== text) {
    throw new Error(`expected ${text} but found ${token.text}`);
  }
  return i + 1;
}

function parseTypeRef(tokens: GqlToken[], i: number): { ref: TypeRef; i: number } {
  const token = tokenAt(tokens, i);
  if (token.text === "[") {
    const inner = parseTypeRef(tokens, i + 1);
    let j = expect(tokens, inner.i, "]");
    if (tokens[j]?.text === "!") j += 1;
    return { ref: { base: inner.ref.base, list: true }, i: j };
  }
  if (token.kind !== "name") throw new Error(`expected a type name but found ${token.text}`);
  let j = i + 1;
  if (tokens[j]?.text === "!") j += 1;
  return { ref: { base: token.text, list: false }, i: j };
}

function parseSdlArguments(tokens: GqlToken[], i: number): {
  args: Map<string, TypeRef>;
  i: number;
} {
  const args = new Map<string, TypeRef>();
  let j = i;
  if (tokens[j]?.text === "(") {
    j += 1;
    while (tokens[j] && tokens[j]!.text !== ")") {
      const name = tokenAt(tokens, j);
      if (name.kind !== "name") throw new Error(`expected an argument name but found ${name.text}`);
      j = expect(tokens, j + 1, ":");
      const parsed = parseTypeRef(tokens, j);
      j = parsed.i;
      args.set(name.text, parsed.ref);
      if (tokens[j]?.text === ",") j += 1;
    }
    j = expect(tokens, j, ")");
  }
  return { args, i: j };
}

function parseObjectFields(tokens: GqlToken[], i: number): {
  fields: Map<string, SdlField>;
  i: number;
} {
  const fields = new Map<string, SdlField>();
  let j = expect(tokens, i, "{");
  while (tokens[j] && tokens[j]!.text !== "}") {
    const field = tokenAt(tokens, j);
    if (field.kind !== "name") throw new Error(`expected a field name but found ${field.text}`);
    j += 1;
    const parsedArgs = parseSdlArguments(tokens, j);
    j = expect(tokens, parsedArgs.i, ":");
    const parsedType = parseTypeRef(tokens, j);
    j = parsedType.i;
    fields.set(field.text, { type: parsedType.ref, args: parsedArgs.args });
    if (tokens[j]?.text === ",") j += 1;
  }
  j = expect(tokens, j, "}");
  return { fields, i: j };
}

export function parseSdl(source: string): SdlSchema {
  const tokens = tokenize(source);
  const types = new Map<string, SdlType>();
  let i = 0;
  while (i < tokens.length) {
    const keyword = tokenAt(tokens, i);
    if (keyword.kind !== "name") throw new Error(`expected a definition but found ${keyword.text}`);
    if (keyword.text === "schema") {
      let j = expect(tokens, i + 1, "{");
      let depth = 1;
      while (j < tokens.length && depth > 0) {
        if (tokens[j]!.text === "{") depth += 1;
        if (tokens[j]!.text === "}") depth -= 1;
        j += 1;
      }
      if (depth !== 0) throw new Error("unterminated schema definition");
      i = j;
      continue;
    }
    const name = tokenAt(tokens, i + 1);
    if (name.kind !== "name") throw new Error(`definition ${keyword.text} needs a name`);
    if (keyword.text === "scalar") {
      types.set(name.text, { kind: "scalar", fields: null, enumValues: null });
      i += 2;
      continue;
    }
    if (keyword.text === "enum") {
      let j = expect(tokens, i + 2, "{");
      const enumValues = new Set<string>();
      while (tokens[j] && tokens[j]!.text !== "}") {
        enumValues.add(tokenAt(tokens, j).text);
        j += 1;
      }
      j = expect(tokens, j, "}");
      types.set(name.text, { kind: "enum", fields: null, enumValues });
      i = j;
      continue;
    }
    if (keyword.text === "type") {
      const parsed = parseObjectFields(tokens, i + 2);
      types.set(name.text, { kind: "object", fields: parsed.fields, enumValues: null });
      i = parsed.i;
      continue;
    }
    throw new Error(`unsupported SDL construct ${keyword.text}`);
  }
  return { types };
}

function parseSelectionSet(tokens: GqlToken[], i: number): {
  selections: SelectionNode[];
  i: number;
} {
  const selections: SelectionNode[] = [];
  let j = expect(tokens, i, "{");
  while (tokens[j] && tokens[j]!.text !== "}") {
    const first = tokenAt(tokens, j);
    if (first.kind !== "name") throw new Error(`expected a field name but found ${first.text}`);
    j += 1;
    let name = first.text;
    if (tokens[j]?.text === ":") {
      const target = tokenAt(tokens, j + 1);
      if (target.kind !== "name") throw new Error(`expected a field name after "${first.text}:"`);
      name = target.text;
      j += 2;
    }
    const args = new Map<string, { kind: "var"; name: string } | { kind: "value"; value: string }>();
    if (tokens[j]?.text === "(") {
      j += 1;
      while (tokens[j] && tokens[j]!.text !== ")") {
        const argName = tokenAt(tokens, j);
        if (argName.kind !== "name") {
          throw new Error(`expected an argument name but found ${argName.text}`);
        }
        j = expect(tokens, j + 1, ":");
        const value = tokenAt(tokens, j);
        if (value.text === "$") {
          const varName = tokenAt(tokens, j + 1);
          if (varName.kind !== "name") throw new Error(`expected a variable name after $`);
          args.set(argName.text, { kind: "var", name: varName.text });
          j += 2;
        } else {
          args.set(argName.text, { kind: "value", value: value.text });
          j += 1;
        }
      }
      j = expect(tokens, j, ")");
    }
    let subSelections: SelectionNode[] | null = null;
    if (tokens[j]?.text === "{") {
      const parsed = parseSelectionSet(tokens, j);
      subSelections = parsed.selections;
      j = parsed.i;
    }
    selections.push({ name, args, selections: subSelections });
    if (tokens[j]?.text === ",") j += 1;
  }
  j = expect(tokens, j, "}");
  return { selections, i: j };
}

export function parseOperationDocument(source: string): OperationDefinition[] {
  const tokens = tokenize(source);
  const operations: OperationDefinition[] = [];
  let i = 0;
  while (i < tokens.length) {
    const opToken = tokenAt(tokens, i);
    if (opToken.kind !== "name" || (opToken.text !== "query" && opToken.text !== "mutation")) {
      throw new Error(`expected a query or mutation operation, found ${opToken.text}`);
    }
    const op: OperationDefinition["op"] = opToken.text as "query" | "mutation";
    i += 1;
    let name: string | null = null;
    if (tokens[i]?.kind === "name") {
      name = tokens[i]!.text;
      i += 1;
    }
    const variables = new Map<string, TypeRef>();
    if (tokens[i]?.text === "(") {
      let j = i + 1;
      while (tokens[j] && tokens[j]!.text !== ")") {
        if (tokens[j]!.text !== "$") throw new Error(`expected a variable, found ${tokenAt(tokens, j).text}`);
        const varName = tokenAt(tokens, j + 1);
        if (varName.kind !== "name") throw new Error(`expected a variable name after $`);
        j = expect(tokens, j + 2, ":");
        const parsed = parseTypeRef(tokens, j);
        j = parsed.i;
        variables.set(varName.text, parsed.ref);
        if (tokens[j]?.text === ",") j += 1;
      }
      i = expect(tokens, j, ")");
    }
    const parsed = parseSelectionSet(tokens, i);
    operations.push({
      op,
      name,
      variables,
      selections: parsed.selections,
    });
    i = parsed.i;
  }
  return operations;
}

/**
 * Validates every operation in `document` against `schema` for the given
 * root type: each selected field must exist on its type, each field
 * argument must be declared on that field, each referenced type (field
 * targets and variable types) must exist in the schema, and composite
 * targets must carry a sub-selection.
 */
export function validateDocumentAgainstSchema(
  document: string,
  schema: SdlSchema,
  rootType: string,
): void {
  const operations = parseOperationDocument(document);
  if (operations.length === 0) throw new Error("document has no operations");
  for (const operation of operations) {
    if (operation.name) validateVariables(operation, schema);
    for (const selection of operation.selections) {
      walkSelection(selection, schema, rootType);
    }
  }
}

function validateVariables(operation: OperationDefinition, schema: SdlSchema): void {
  for (const ref of operation.variables.values()) {
    if (!schema.types.has(ref.base)) {
      throw new Error(`variable type ${ref.base} is not in the schema`);
    }
  }
}

function walkSelection(selection: SelectionNode, schema: SdlSchema, typeName: string): void {
  const type = schema.types.get(typeName);
  if (!type) throw new Error(`type ${typeName} is not in the schema`);
  if (type.kind !== "object") {
    if (selection.selections) {
      throw new Error(`${typeName} is a leaf type and cannot be selected into`);
    }
    if (type.kind === "enum" && type.enumValues && !type.enumValues.has(selection.name)) {
      throw new Error(`enum ${typeName} has no value ${selection.name}`);
    }
    return;
  }
  const field = type.fields?.get(selection.name);
  if (!field) throw new Error(`type ${typeName} has no field ${selection.name}`);
  for (const argName of selection.args.keys()) {
    if (!field.args.has(argName)) {
      throw new Error(`field ${typeName}.${selection.name} has no argument ${argName}`);
    }
  }
  const targetBase = field.type.base;
  if (!selection.selections) {
    const target = schema.types.get(targetBase);
    if (target && target.kind === "object") {
      throw new Error(`field ${typeName}.${selection.name} of type ${targetBase} needs a sub-selection`);
    }
    return;
  }
  if (schema.types.get(targetBase)?.kind === "scalar") {
    throw new Error(`field ${typeName}.${selection.name} is a scalar and cannot be selected into`);
  }
  for (const subSelection of selection.selections) {
    walkSelection(subSelection, schema, targetBase);
  }
}

