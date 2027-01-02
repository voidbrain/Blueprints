// MCP server over stdio (F-002-T01): newline-delimited JSON-RPC 2.0 with `initialize`, `tools/list` and
// `tools/call` for `blueprint_lookup`, `bom_check` (F-002-T02), `part_file`, `wiring_lookup` (F-026-T02), `blueprint_drawing` (F-005-T07), `sim_inputs` (F-034-T01) and the write tools of mcp-writes.ts (F-003-T06).
// Run: `node src/mcp.ts <data-folder> <files-folder> [<fpvbuddy-mcp-url>]`; BLUEPRINTS_PYTHON names the interpreter
// revise_model runs a model with. Replies may come out of order (bom_check
// waits on FPVBuddy); JSON-RPC matches them by id.
import { resolve } from 'node:path';
import { createInterface } from 'node:readline';

import { bomCheck } from './bom.ts';
import { blueprintDrawing } from './drawing.ts';
import { runModelScript, type RunModel } from './files.ts';
import { callWrite, WRITE_NAMES, WRITE_TOOLS } from './mcp-writes.ts';
import { simInputs } from './sim.ts';
import { blueprintLookup, partFile, ToolError } from './store.ts';
import { wiringLookup } from './wiring.ts';

// What the server reaches outside its folders: FPVBuddy's MCP address, for bom_check, and the model runner, for
// revise_model.
export type Links = { fpvbuddy?: string; run?: RunModel };

const TARGET = {
  blueprint: { type: 'string', description: 'Blueprint id, for example "toy-glider"' },
  version: { type: 'string', description: 'Version id, for example "1.0"; the newest when omitted' },
};

export const TOOLS = [
  {
    name: 'blueprint_lookup',
    description:
      'A blueprint version: its printed parts (count, material, positions) and bought parts, with what one piece costs when known. cost, when a price is known: totals per currency for all pieces and for those still to buy, and which parts have no price, a guessed one, one seen over 90 days ago, or belong to FPVBuddy. evaluation, when its designer wrote one: the verdict, what was measured, what is only assumed, what would stop it, and the next test with its pass mark.',
    inputSchema: {
      type: 'object',
      properties: TARGET,
      required: ['blueprint'],
      additionalProperties: false,
    },
  },
  {
    name: 'bom_check',
    description:
      "What a version's bought parts still lack: fpv and rc rows against FPVBuddy's spares, other rows against their owned count. A missing part has the price of one piece when known. Read-only; the answer carries the text of one inbox item when something is missing.",
    inputSchema: {
      type: 'object',
      properties: TARGET,
      required: ['blueprint'],
      additionalProperties: false,
    },
  },
  {
    name: 'part_file',
    description:
      "A printed part's side (left, right or none), print profile name (null when none) and files by part id, name or alias and/or position (m1 to m4); paths are named by SHA-256. bytesOf names one file whose bytes come back as base64 (at most 20 MB).",
    inputSchema: {
      type: 'object',
      properties: {
        ...TARGET,
        part: { type: 'string', description: 'Part id, name or alias' },
        position: { type: 'string', enum: ['m1', 'm2', 'm3', 'm4'] },
        bytesOf: { type: 'string', description: 'The name of one of the files, to return its bytes as base64' },
      },
      required: ['blueprint'],
      additionalProperties: false,
    },
  },
  {
    name: 'wiring_lookup',
    description:
      "A version's wiring. between: the wires joining two parts, pad to pad (labels, wire colour and gauge), each read from the first part to the second. connectorsOf: a part's connectors with their pads left to right as that side (front or back) is drawn, and what each pad is wired to; connector keeps one of them; a part with no connector there comes back under withoutConnector, its pads in an unknown order (never read a left-to-right place from it). Parts by id, name or category (motor for motor-1 to motor-4), any case.",
    inputSchema: {
      type: 'object',
      properties: {
        ...TARGET,
        between: {
          type: 'array',
          items: { type: 'string' },
          minItems: 2,
          maxItems: 2,
          description: 'Two part names, for example ["fc", "gps"]',
        },
        connectorsOf: { type: 'string', description: 'A part name, for example "fc"' },
        connector: {
          type: 'string',
          description: 'Only with connectorsOf: one connector id, for example "connector-1"',
        },
        side: {
          type: 'string',
          enum: ['front', 'back'],
          description: 'Only with connectorsOf; both sides when omitted',
        },
      },
      required: ['blueprint'],
      additionalProperties: false,
    },
  },
  {
    name: 'blueprint_drawing',
    description:
      "A version's whole drawing, for a page that draws it: wiring (parts with their pads, and wires pad to pad, each with its kind: plus, ground, signal, motor, or unsure when the names at its two ends do not say) and, when the version has one, layout (motor positions in millimetres from the frame centre, x forward, y right, and stacks). To answer a question about a wire or a connector, use wiring_lookup.",
    inputSchema: {
      type: 'object',
      properties: TARGET,
      required: ['blueprint'],
      additionalProperties: false,
    },
  },
  {
    name: 'sim_inputs',
    description:
      'What a simulation needs of a version, in SI units (metres, kilograms, radians, seconds; z up, x forward, y left): bodies with role, mass (a printed part: its model volume times its material density; a bought part: its stated mass), centre of mass, inertia and mount position, and joints with axis, position, limits of angle, speed and force. missing names everything the design does not say; nothing is filled in.',
    inputSchema: {
      type: 'object',
      properties: TARGET,
      required: ['blueprint'],
      additionalProperties: false,
    },
  },
  ...WRITE_TOOLS,
];

type Request = { jsonrpc?: unknown; id?: unknown; method?: unknown; params?: unknown };
type Reply = { jsonrpc: '2.0'; id: unknown; result?: unknown; error?: { code: number; message: string } };

const TOOL_NAMES = new Set(TOOLS.map((t) => t.name));

async function callTool(root: string, filesRoot: string, links: Links, args: unknown, name: string): Promise<unknown> {
  try {
    const output = WRITE_NAMES.has(name)
      ? await callWrite(root, filesRoot, name, args ?? {}, links.run)
      : name === 'blueprint_lookup'
        ? blueprintLookup(root, args ?? {})
        : name === 'bom_check'
          ? await bomCheck(root, links.fpvbuddy, args ?? {})
          : name === 'wiring_lookup'
            ? wiringLookup(root, args ?? {})
            : name === 'blueprint_drawing'
              ? blueprintDrawing(root, args ?? {})
              : name === 'sim_inputs'
                ? simInputs(root, args ?? {})
                : partFile(root, filesRoot, args ?? {});
    return { content: [{ type: 'text', text: JSON.stringify(output) }], structuredContent: output };
  } catch (error) {
    if (!(error instanceof ToolError)) throw error;
    // Data-file paths are reported relative to the data folder: the model never sees the machine's layout.
    const text = error.message.replaceAll(`${root}/`, '');
    return { isError: true, content: [{ type: 'text', text }] };
  }
}

// One request line in, the reply out; a notification (no id) has no reply.
export async function handleMessage(
  root: string,
  filesRoot: string,
  line: string,
  links: Links = {},
): Promise<Reply | undefined> {
  let request: Request;
  try {
    request = JSON.parse(line) as Request;
  } catch {
    return { jsonrpc: '2.0', id: null, error: { code: -32700, message: 'parse error' } };
  }
  if (
    typeof request !== 'object' ||
    request === null ||
    request.jsonrpc !== '2.0' ||
    typeof request.method !== 'string' ||
    !(request.id === undefined || request.id === null || ['string', 'number'].includes(typeof request.id))
  ) {
    return { jsonrpc: '2.0', id: null, error: { code: -32600, message: 'invalid request' } };
  }
  if (request.id === undefined) return undefined;
  const reply = (result: unknown): Reply => ({ jsonrpc: '2.0', id: request.id, result });
  const error = (code: number, message: string): Reply => ({
    jsonrpc: '2.0',
    id: request.id,
    error: { code, message },
  });
  try {
    return await answer(root, filesRoot, links, request as Request & { method: string }, reply, error);
  } catch {
    return error(-32603, 'internal error');
  }
}

async function answer(
  root: string,
  filesRoot: string,
  links: Links,
  request: Request & { method: string },
  reply: (result: unknown) => Reply,
  error: (code: number, message: string) => Reply,
): Promise<Reply> {
  switch (request.method) {
    case 'initialize':
      return reply({
        protocolVersion: '2025-06-18',
        capabilities: { tools: {} },
        serverInfo: { name: 'blueprints', version: '0.0.0' },
      });
    case 'tools/list':
      return reply({ tools: TOOLS });
    case 'tools/call': {
      const { name, arguments: args } = (request.params ?? {}) as { name?: unknown; arguments?: unknown };
      if (typeof name !== 'string' || !TOOL_NAMES.has(name)) return error(-32602, `unknown tool: ${String(name)}`);
      return reply(await callTool(root, filesRoot, links, args, name));
    }
    case 'ping':
      return reply({});
    default:
      return error(-32601, `unknown method: ${request.method}`);
  }
}

if (import.meta.main) {
  const [data, files, fpvbuddy] = process.argv.slice(2);
  if (!data || !files) {
    process.stderr.write('usage: node src/mcp.ts <data-folder> <files-folder> [<fpvbuddy-mcp-url>]\n');
    process.exit(2);
  }
  // Once at start, so every way to write a folder gives the same answers.
  const [root, filesRoot] = [resolve(data), resolve(files)];
  const python = process.env.BLUEPRINTS_PYTHON;
  const links: Links = { ...(fpvbuddy ? { fpvbuddy } : {}), ...(python ? { run: runModelScript(python) } : {}) };
  createInterface({ input: process.stdin }).on('line', (line) => {
    if (line.trim() === '') return;
    void handleMessage(root, filesRoot, line, links).then((reply) => {
      if (reply) process.stdout.write(`${JSON.stringify(reply)}\n`);
    });
  });
}
