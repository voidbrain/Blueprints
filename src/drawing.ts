// The blueprint_drawing read tool (F-005-T07): a version's wiring.json and layout.json, for the wiring and top
// views. Each wire comes back with its kind: the one stored in wiring.json, else the one its names say.
import { existsSync } from 'node:fs';
import { join } from 'node:path';

import { parseLayout, parseWiring, type Layout, type WireKind, type Wiring } from './schemas.ts';
import { SLUG, VERSION_ID } from './patterns.ts';
import { checkInput, checkText, pickVersion, readJson, ToolError } from './store.ts';

type End = { part: string; label: string };
type KnownKind = WireKind | 'unsure';

// What a certain pad name means.
const CERTAIN: [RegExp, WireKind][] = [
  [/^(?:\+|[BV]\+|\+?(?!0+(?:\.0+)?V)\d+(?:\.\d+)?V|[1-9]V\d|V?BAT\+?|VCC|VDD)$/, 'plus'],
  [/^(?:-|B-|GND\d*|GROUND|0+(?:\.0+)?V)$/, 'ground'],
  [
    /^(?:[RT]X?\d+|[RT]X|SDA|SCL|CUR|CURR|CURRENT|TLM|TELEM|SBUS|BZ-|BUZ-?|BUZZ-?|LED|RSSI|VID|VIDEO|SIG\d*)$/,
    'signal',
  ],
  [/^M\d[ABC]$/, 'motor'],
];
// What a short name can mean (V: battery, video or a motor phase; VIN: voltage in or video in; C: current, clock or a motor phase); it counts only beside a
// certain one.
const SHORT: [RegExp, WireKind[]][] = [
  [/^V$/, ['plus', 'signal', 'motor']],
  [/^VIN$/, ['plus', 'signal']],
  [/^G$/, ['ground', 'signal']],
  [/^(?:DA|CL|R|T)$/, ['signal']],
  [/^(?:[ABCUW]|[MS]?\d)$/, ['signal', 'motor']],
];

// The part's id without its number: the import names a part by its category (`motor-1`, `fc`).
const categoryOf = (part: string): string => part.replace(/-\d+$/, '');
const CONTROLLERS = ['fc', 'flight-controller', 'aio'];

function meaning({ part, label }: End, beside: End): { certain?: WireKind; can: WireKind[] } {
  const category = categoryOf(part);
  const name = label.trim().toUpperCase();
  // A lone letter or digit on a motor is a phase.
  if (category === 'motor' && /^[ABCUVW123]$/.test(name)) return { certain: 'motor', can: ['motor'] };
  // A buzzer's switched pad is printed B- or BZ-, so B- beside a buzzer says nothing.
  if (name === 'B-' && categoryOf(beside.part) === 'buzzer') return { can: [] };
  // M1 on a flight controller is the signal to motor 1; its phases are M1A to M1C.
  const toMotor = CONTROLLERS.includes(category) && /^[MS]\d$/.test(name);
  const certain = toMotor ? 'signal' : CERTAIN.find(([re]) => re.test(name))?.[1];
  if (certain) return { certain, can: [certain] };
  return { can: SHORT.find(([re]) => re.test(name))?.[1] ?? [] };
}

// What the names at a wire's two ends say together: a kind when one end is certain and the other can mean it,
// `contradiction` when no kind fits both, `unsure` when they do not settle it.
export function readNames(a: End, b: End): KnownKind | 'contradiction' {
  const [x, y] = [meaning(a, b), meaning(b, a)];
  const shared = x.can.filter((kind) => y.can.includes(kind));
  if (shared.length === 0) return x.can.length > 0 && y.can.length > 0 ? 'contradiction' : 'unsure';
  const kind = x.certain ?? y.certain;
  return kind && shared.includes(kind) ? kind : 'unsure';
}

export function wireKind(a: End, b: End): KnownKind {
  const said = readNames(a, b);
  return said === 'contradiction' ? 'unsure' : said;
}

// A motor, or a pad that is a phase by its name (M1A).
export function isPhase(end: End, beside: End): boolean {
  return categoryOf(end.part) === 'motor' || meaning(end, beside).certain === 'motor';
}

// A battery's part id: `battery` or `battery-1` from the import (its category), or a name a person gives one.
const BATTERY = /^(?:battery|lipo|pack|cell|battery-pack)(?:-(?:\d+|[a-z]))?$/;

// Plus on one end and ground on the other: `certain` when both names say so, a short circuit; `possible` when one is
// a short name that can mean it (5V to G), or for two different batteries, whose - to + is a right joint in series.
function plusToGround(a: End, b: End): 'certain' | 'possible' | undefined {
  const [x, y] = [meaning(a, b), meaning(b, a)];
  const joins = (one: typeof x, two: typeof x): boolean =>
    (one.certain === 'plus' && two.can.includes('ground')) || (one.certain === 'ground' && two.can.includes('plus'));
  if (!joins(x, y) && !joins(y, x)) return undefined;
  const inSeries = a.part !== b.part && BATTERY.test(a.part) && BATTERY.test(b.part);
  return x.certain && y.certain && !inSeries ? 'certain' : 'possible';
}

type Drawing = {
  blueprint: string;
  version: string;
  wiring: Omit<Wiring, 'wires'> & {
    wires: { from: string; to: string; kind: KnownKind; plusToGround?: 'certain' | 'possible' }[];
  };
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
  const wires = wiring.wires.map((wire) => {
    const [a, b] = [ends.get(wire.from)!, ends.get(wire.to)!];
    // The warning stands whatever kind is stored: the owner may solder from the drawing.
    const joined = plusToGround(a, b);
    return { ...wire, kind: wire.kind ?? wireKind(a, b), ...(joined ? { plusToGround: joined } : {}) };
  });
  const layoutFile = join(folder, 'layout.json');
  return {
    blueprint,
    version,
    wiring: { ...wiring, wires },
    ...(existsSync(layoutFile) ? { layout: readJson(layoutFile, parseLayout) } : {}),
  };
}
