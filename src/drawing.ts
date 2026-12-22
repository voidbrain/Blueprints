// The blueprint_drawing read tool (F-005-T07): a version's wiring.json and layout.json, for the wiring and top
// views. Each wire comes back with its kind: the one stored in wiring.json, else the one its names say.
import { existsSync } from 'node:fs';
import { join } from 'node:path';

import { parseLayout, parseWiring, type Layout, type WireKind, type Wiring } from './schemas.ts';
import { checkInput, checkText, pickVersion, readJson, SLUG, ToolError, VERSION_ID } from './store.ts';

type End = { part: string; label: string };
type KnownKind = WireKind | 'unsure';

// What a certain pad name means.
const CERTAIN: [RegExp, WireKind][] = [
  [/^(?:\+|[BV]\+|\+?\d+(?:\.\d+)?V|\dV\d|V?BAT\+?|VCC|VIN|VDD)$/, 'plus'],
  [/^(?:-|B-|GND\d*|GROUND)$/, 'ground'],
  [/^(?:[RT]X?\d+|[RT]X|SDA|SCL|CUR|CURR|CURRENT|TLM|TELEM|SBUS|BZ-|BUZ-?|BUZZ-?|LED|RSSI)$/, 'signal'],
  [/^M\d[ABC]$/, 'motor'],
];
// What a short name can mean (V: battery or video; C: current, clock or a motor phase); it counts only beside a
// certain one.
const SHORT: [RegExp, WireKind[]][] = [
  [/^V$/, ['plus', 'signal']],
  [/^G$/, ['ground', 'signal']],
  [/^(?:DA|CL|R|T)$/, ['signal']],
  [/^(?:[ABC]|[MS]?\d)$/, ['signal', 'motor']],
];

function meaning({ part, label }: End): { certain?: WireKind; can: WireKind[] } {
  // Part ids are categories (`motor-1`, `fc`): a lone letter or digit on a motor is a phase, and M1 on a flight
  // controller is the signal to motor 1, for it drives no phase itself.
  const category = part.replace(/-\d+$/, '');
  const name = label.trim().toUpperCase();
  if (category === 'motor' && /^[ABCUVW123]$/.test(name)) return { certain: 'motor', can: ['motor'] };
  const certain = category === 'fc' && /^[MS]\d$/.test(name) ? 'signal' : CERTAIN.find(([re]) => re.test(name))?.[1];
  if (certain) return { certain, can: [certain] };
  return { can: SHORT.find(([re]) => re.test(name))?.[1] ?? [] };
}

// What a wire carries, from the names at its two ends: `unsure` unless one end is certain and the other can mean it.
export function wireKind(a: End, b: End): KnownKind {
  const [x, y] = [meaning(a), meaning(b)];
  const kind = x.certain ?? y.certain;
  return kind && x.can.includes(kind) && y.can.includes(kind) ? kind : 'unsure';
}

type Drawing = {
  blueprint: string;
  version: string;
  wiring: Omit<Wiring, 'wires'> & { wires: { from: string; to: string; kind: KnownKind }[] };
  layout?: Layout;
};

export function blueprintDrawing(root: string, input: unknown): Drawing {
  const args = checkInput(input, ['blueprint', 'version']);
  const blueprint = checkText(args, 'blueprint', SLUG);
  if (!blueprint) throw new ToolError('blueprint: required');
  const version = pickVersion(root, blueprint, checkText(args, 'version', VERSION_ID));
  const folder = join(root, 'blueprints', blueprint, `v${version}`);
  if (!existsSync(join(folder, 'wiring.json'))) throw new ToolError(`${blueprint} ${version} has no wiring.json`);
  const wiring = readJson(join(folder, 'wiring.json'), parseWiring);
  const ends = new Map(
    wiring.parts.flatMap((part) =>
      part.pads.map((pad): [string, End] => [`${part.id}.${pad.id}`, { part: part.id, label: pad.label }]),
    ),
  );
  const wires = wiring.wires.map((wire) => ({
    ...wire,
    kind: wire.kind ?? wireKind(ends.get(wire.from)!, ends.get(wire.to)!),
  }));
  const layoutFile = join(folder, 'layout.json');
  return {
    blueprint,
    version,
    wiring: { ...wiring, wires },
    ...(existsSync(layoutFile) ? { layout: readJson(layoutFile, parseLayout) } : {}),
  };
}
