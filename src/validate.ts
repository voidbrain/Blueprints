// Validator for a data folder (F-001-T03). Layout under the root:
//   blueprints/<id>/blueprint.json
//   blueprints/<id>/<version>/version.json and bom.json (wiring.json, layout.json, joints.json, aero/ and images/ optional)
//   parts/<id>/part.json            (one library for every blueprint)
//   machines/<id>/machine.json, tools/<id>/tool.json, workflows/<id>/workflow.json   (milling profiles)
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { checkAero } from './aero.ts';
import { evaluationOf } from './evaluation.ts';
import { sha256Of } from './patterns.ts';
import { picturesOf } from './pictures.ts';
import { partNames } from './sim.ts';

import {
  parseBlueprint,
  parseBom,
  parseJoints,
  parseLayout,
  parseMachine,
  parsePart,
  parseTool,
  parseVersion,
  parseWiring,
  parseWorkflow,
  splitPartRef,
  type Bom,
  type Part,
  type Problems,
  type Result,
} from './schemas.ts';

function dirs(path: string): string[] {
  if (!existsSync(path)) return [];
  return readdirSync(path, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();
}

// Reads and parses one JSON file; a missing or malformed file is a problem, not a throw.
function load<T>(
  file: string,
  label: string,
  parse: (input: unknown) => Result<T>,
  problems: Problems,
): { value?: T; bytes?: Buffer } {
  if (!existsSync(file)) {
    problems.push(`${label}: file is missing`);
    return {};
  }
  const bytes = readFileSync(file);
  let json: unknown;
  try {
    json = JSON.parse(bytes.toString('utf8'));
  } catch {
    problems.push(`${label}: not valid JSON`);
    return {};
  }
  const result = parse(json);
  if (!result.ok) {
    for (const problem of result.problems) problems.push(`${label}: ${problem}`);
    return { bytes };
  }
  return { value: result.value, bytes };
}

export { sha256Of };

// Why a printed row's reference is not a printed part of the library, or undefined.
export function printedPartProblem(ref: string, parts: Map<string, Part>): string | undefined {
  const { id, revision } = splitPartRef(ref);
  const part = parts.get(id);
  if (!part) return `unknown part "${id}"`;
  if (revision > part.revisions.length) return `part "${id}" has no revision ${revision}`;
  if (part.process === 'milled') return `part "${id}" is milled, not printed`;
  return undefined;
}

// Checks every printed row against the parts library.
function checkBomParts(bom: Bom, parts: Map<string, Part>, label: string, problems: Problems): void {
  bom.rows.forEach((row, i) => {
    if (row.kind !== 'printed') return;
    const why = printedPartProblem(row.part, parts);
    if (why) problems.push(`${label}: rows[${i}].part: ${why}`);
  });
}

// `foot-left` and `foot-right` are both `foot`.
const withoutSide = ({ id, side }: Part) =>
  id
    .split('-')
    .filter((word) => word !== side)
    .join('-');

// One problem per alias that names a second part of a blueprint (F-025-T01, F-025-T03): another part's alias, id or
// name, in any case. A part's own id or name as its alias is fine.
export function aliasClashes(parts: Part[]): string[] {
  const owners = new Map<string, Part[]>();
  const problems: string[] = [];
  for (const part of parts) {
    for (const alias of part.aliases ?? []) {
      const others = owners.get(alias) ?? [];
      for (const other of others) {
        // A pair's left and right part have the same nicknames (B-011): "piedini" is both.
        const pair = other.side && part.side && other.side !== part.side && withoutSide(other) === withoutSide(part);
        if (other.id !== part.id && !pair) problems.push(`alias "${alias}" is on both ${other.id} and ${part.id}`);
      }
      owners.set(alias, [...others, part]);
      for (const { id, name } of parts) {
        if (id === part.id) continue;
        if (id === alias) problems.push(`alias "${alias}" of ${part.id} is the id of ${id}`);
        else if (name.trim().toLowerCase() === alias)
          problems.push(`alias "${alias}" of ${part.id} is the name of ${id}`);
      }
    }
  }
  return problems;
}

// Returns every problem found under `root`; an empty list means the folder is valid.
export function validateFolder(root: string): Problems {
  const problems: Problems = [];
  // A wrong path in the data repository's CI must fail, not pass as an empty folder.
  if (!existsSync(join(root, 'parts')) && !existsSync(join(root, 'blueprints'))) {
    return [`${root}: no parts/ or blueprints/ folder here`];
  }

  const parts = new Map<string, Part>();
  for (const id of dirs(join(root, 'parts'))) {
    const label = `parts/${id}/part.json`;
    const { value } = load(join(root, 'parts', id, 'part.json'), label, parsePart, problems);
    if (!value) continue;
    if (value.id !== id) problems.push(`${label}: id "${value.id}" must match the folder "${id}"`);
    parts.set(id, value);
  }

  const machines = new Set<string>();
  for (const id of dirs(join(root, 'machines'))) {
    const label = `machines/${id}/machine.json`;
    const { value } = load(join(root, 'machines', id, 'machine.json'), label, parseMachine, problems);
    if (!value) continue;
    if (value.id !== id) problems.push(`${label}: id "${value.id}" must match the folder "${id}"`);
    machines.add(id);
  }
  const tools = new Set<string>();
  for (const id of dirs(join(root, 'tools'))) {
    const label = `tools/${id}/tool.json`;
    const { value } = load(join(root, 'tools', id, 'tool.json'), label, parseTool, problems);
    if (!value) continue;
    if (value.id !== id) problems.push(`${label}: id "${value.id}" must match the folder "${id}"`);
    tools.add(id);
  }
  for (const id of dirs(join(root, 'workflows'))) {
    const label = `workflows/${id}/workflow.json`;
    const { value } = load(join(root, 'workflows', id, 'workflow.json'), label, parseWorkflow, problems);
    if (!value) continue;
    if (value.id !== id) problems.push(`${label}: id "${value.id}" must match the folder "${id}"`);
    if (!machines.has(value.machine)) problems.push(`${label}: machine: unknown machine "${value.machine}"`);
    value.steps.forEach((step, i) => {
      if (!tools.has(step.tool)) problems.push(`${label}: steps[${i}].tool: unknown tool "${step.tool}"`);
    });
  }

  for (const id of dirs(join(root, 'blueprints'))) {
    const base = join(root, 'blueprints', id);
    const label = `blueprints/${id}/blueprint.json`;
    const { value } = load(join(base, 'blueprint.json'), label, parseBlueprint, problems);
    if (value && value.id !== id) {
      problems.push(`${label}: id "${value.id}" must match the folder "${id}"`);
    }

    for (const versionDir of dirs(base)) {
      const versionLabel = `blueprints/${id}/${versionDir}/version.json`;
      const bomLabel = `blueprints/${id}/${versionDir}/bom.json`;
      const version = load(join(base, versionDir, 'version.json'), versionLabel, parseVersion, problems);
      const bom = load(join(base, versionDir, 'bom.json'), bomLabel, parseBom, problems);
      if (version.value && `v${version.value.id}` !== versionDir) {
        problems.push(`${versionLabel}: id "${version.value.id}" must match the folder "${versionDir}" (v<id>)`);
      }
      if (value?.versions && version.value && !value.versions.includes(version.value.id)) {
        problems.push(`${label}: versions does not list "${version.value.id}"`);
      }
      if (bom.value) {
        checkBomParts(bom.value, parts, bomLabel, problems);
        const used = bom.value.rows.flatMap((row) => {
          const part = row.kind === 'printed' ? parts.get(splitPartRef(row.part).id) : undefined;
          return part ? [part] : [];
        });
        for (const clash of aliasClashes([...new Set(used)])) problems.push(`${bomLabel}: ${clash}`);
      }
      // A row's positions are the version's motor positions (m1…m4).
      bom.value?.rows.forEach((row, i) => {
        if (row.kind !== 'printed' || !row.positions) return;
        const known = version.value?.positions ?? [];
        for (const position of row.positions)
          if (!known.includes(position))
            problems.push(`${bomLabel}: rows[${i}].positions: "${position}" is not in version.json positions`);
      });
      // The drawing files are optional; when present they must parse and agree (F-005-T01).
      const dir = join(base, versionDir);
      const wiringLabel = `blueprints/${id}/${versionDir}/wiring.json`;
      const layoutLabel = `blueprints/${id}/${versionDir}/layout.json`;
      const wiring = existsSync(join(dir, 'wiring.json'))
        ? load(join(dir, 'wiring.json'), wiringLabel, parseWiring, problems).value
        : undefined;
      const layout = existsSync(join(dir, 'layout.json'))
        ? load(join(dir, 'layout.json'), layoutLabel, parseLayout, problems).value
        : undefined;
      if (layout && !existsSync(join(dir, 'wiring.json'))) {
        problems.push(`${layoutLabel}: wiring.json is missing`);
      }
      if (layout && wiring) {
        const known = new Set(wiring.parts.map((part) => part.id));
        layout.stacks.forEach((stack, i) => {
          for (const part of stack.parts)
            if (!known.has(part)) problems.push(`${layoutLabel}: stacks[${i}].parts: "${part}" is not in wiring.json`);
        });
      }
      // F-034-T01: joints.json is optional; a joint names parts of this version.
      if (existsSync(join(dir, 'joints.json'))) {
        const jointsLabel = `blueprints/${id}/${versionDir}/joints.json`;
        const joints = load(join(dir, 'joints.json'), jointsLabel, parseJoints, problems).value;
        const names = bom.value ? partNames(bom.value) : undefined;
        joints?.joints.forEach((joint, i) => {
          for (const end of ['parent', 'child'] as const)
            if (names && !names.has(joint[end]))
              problems.push(`${jointsLabel}: joints[${i}].${end}: "${joint[end]}" is not a part of the version`);
        });
      }
      // F-007-T02: the aero results note must come from the current aero/ files.
      problems.push(...checkAero(dir, `blueprints/${id}/${versionDir}`));
      // F-031-T01: images/ holds the pictures images.json names, and no others.
      problems.push(...picturesOf(root, id, versionDir).problems);
      problems.push(...evaluationOf(root, id, versionDir).problems);
      // Q2: a frozen version rejects any change to its BOM.
      if (version.value?.status === 'frozen' && bom.bytes) {
        if (sha256Of(bom.bytes) !== version.value.bomSha256) {
          problems.push(`${bomLabel}: changed after version ${versionDir} was frozen`);
        }
      }
    }
  }
  return problems;
}
