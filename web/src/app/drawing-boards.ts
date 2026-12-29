import {
  type BoardItem,
  type BoardLink,
  type BoardPad,
  type BoardSide,
  boardProps,
  type BoardSurface,
  type WireKind,
} from '@voidbrain/bricks/contract';
import type { PageDrawing } from '../../../src/page-types';

// The blueprint page's two drawings (F-005-T02), placed as docs/design/wiring/ shows: the wiring for bx-wiring-board
// and the top view for bx-board-card. The files hold no places, so the boards get them here.

type DrawnPart = PageDrawing['parts'][number];
type End = { part: DrawnPart; pad: DrawnPart['pads'][number] };
type Wire = PageDrawing['wires'][number] & { id: string; ends: [End, End] };

export type DrawingBoards = {
  wiring?: BoardSurface['props'];
  top?: BoardSurface;
  /** What the wiring board leaves out or shortens, one sentence each. */
  notes: string[];
  /** The wires the board cannot draw, in words. */
  undrawn: { text: string; warning?: string }[];
};

const KIND_WORDS: Record<WireKind, string> = {
  plus: 'plus',
  ground: 'ground',
  signal: 'signal and data',
  motor: 'motor phase',
  unsure: 'not sure',
};
const WARNINGS = {
  certain: 'Plus goes to ground: a short circuit',
  possible: 'May join plus and ground: check before soldering',
};
const PAD_ROOM = 22;
// Motors as the top view has them, front first; any other part after them.
const FRONT_FIRST = ['4', '2', '3', '1'];

// Where a column of parts stands, and how many letters of a name fit above one,
// clear of the wires beside it.
type Column = { x: number; w: number; letters: number };
const WIDE: [Column, Column, Column, Column] = [
  { x: 0, w: 150, letters: 20 },
  { x: 280, w: 190, letters: 34 },
  { x: 570, w: 190, letters: 38 },
  { x: 890, w: 150, letters: 20 },
];
const STACKED: [Column, Column] = [
  { x: 52, w: 104, letters: 18 },
  { x: 206, w: 114, letters: 15 },
];

const clip = (text: string, most: number) => (text.length <= most ? text : `${text.slice(0, most - 1).trimEnd()}…`);

export function drawingBoards(drawing: PageDrawing, narrow: boolean): DrawingBoards {
  const ends = new Map(
    drawing.parts.flatMap((part) => part.pads.map((pad): [string, End] => [`${part.id}.${pad.id}`, { part, pad }])),
  );
  // A part's id has no colon, so a wire's id is never one.
  const wires = drawing.wires.map((wire, i): Wire => ({
    ...wire,
    id: `wire:${i + 1}`,
    ends: [ends.get(wire.from)!, ends.get(wire.to)!],
  }));
  // The board joins two different parts: a bridge between two pads of one part is said in words.
  const between = wires.filter(({ ends: [a, b] }) => a.part !== b.part);
  const { items, names } = place(drawing.parts, between, narrow);
  const nameOf = (part: DrawnPart) => names.get(part.id) ?? part.name;
  const said = ({ ends: [a, b], kind, plusToGround }: Wire) => ({
    text: `${nameOf(a.part)} ${a.pad.label} to ${nameOf(b.part)} ${b.pad.label}: ${KIND_WORDS[kind]}`,
    ...(plusToGround && { warning: WARNINGS[plusToGround] }),
  });

  let wiring: BoardSurface['props'] | undefined;
  try {
    if (between.length)
      wiring = boardProps({ title: 'Wiring', readOnly: true, items, links: between.map(link) }, 'wiring');
  } catch {
    // More parts, pads or wires than a board takes: every wire is listed instead.
  }
  const top =
    drawing.layout &&
    topView(drawing.layout, narrow, (id) => {
      const part = drawing.parts.find((p) => p.id === id);
      return part ? nameOf(part) : id;
    });
  const idle = drawing.parts.filter((part) => !wires.some(({ ends: both }) => both.some((end) => end.part === part)));
  const bare = items.some((item) => item.pads!.length < drawing.parts.find((part) => part.id === item.id)!.pads.length);
  const shortened = drawing.parts.filter((part) => names.has(part.id) && names.get(part.id) !== part.name);
  return {
    ...(wiring && { wiring }),
    ...(top && { top }),
    notes: [
      ...(wiring && bare ? ['Only pads with a wire are drawn.'] : []),
      ...(idle.length ? [`Parts with no wire: ${idle.map((part) => part.name).join(', ')}.`] : []),
      ...(wiring && shortened.length
        ? [`Names in full: ${shortened.map((part) => `${nameOf(part)} is ${part.name}`).join('; ')}.`]
        : []),
    ],
    undrawn: wires.filter((wire) => !wiring || !between.includes(wire)).map(said),
  };
}

function link({ id, ends: [a, b], kind, plusToGround }: Wire): BoardLink {
  return {
    id,
    from: a.part.id,
    fromPad: a.pad.id,
    to: b.part.id,
    toPad: b.pad.id,
    kind,
    ...(plusToGround && { warning: WARNINGS[plusToGround] }),
  };
}

// The parts of the wiring: the ones wired to several others (hubs) in the middle, the rest beside their hub. Pads stand
// in the order of the pads they are wired to, so wires do not cross.
function place(parts: DrawnPart[], wires: Wire[], narrow: boolean): { items: BoardItem[]; names: Map<string, string> } {
  // Where each wired pad goes: its first wire's other end.
  const goes = new Map<DrawnPart['pads'][number], End>();
  const beside = new Map<DrawnPart, Set<DrawnPart>>();
  for (const { ends: both } of wires) {
    for (const [here, there] of [both, [both[1], both[0]] as const]) {
      if (!goes.has(here.pad)) goes.set(here.pad, there);
      beside.set(here.part, (beside.get(here.part) ?? new Set()).add(there.part));
    }
  }
  const wired = parts.filter((part) => beside.has(part));
  const isHub = (part: DrawnPart) => {
    const others = [...beside.get(part)!];
    // Of two parts joined only to each other, the first.
    return others.length > 1 || (beside.get(others[0]!)!.size === 1 && parts.indexOf(part) < parts.indexOf(others[0]!));
  };
  const phases = (part: DrawnPart) =>
    wires.filter((w) => w.kind === 'motor' && w.ends.some((end) => end.part === part)).length;
  const hubs = wired.filter(isHub).sort((a, b) => phases(a) - phases(b));

  // The motor a part is, by the pads its wires go to: M4A to M4C are motor M4's.
  const motorOf = (part: DrawnPart): string | undefined => {
    const said = part.pads
      .flatMap((pad) => goes.get(pad) ?? [])
      .map((end) => /^M([1-4])[ABC]$/i.exec(end.pad.label)?.[1]);
    return said.every((n) => n === said[0]) ? said[0] : undefined;
  };
  const rank = (part: DrawnPart) => {
    const at = FRONT_FIRST.indexOf(motorOf(part) ?? '');
    return at < 0 ? FRONT_FIRST.length : at;
  };
  const leavesOf = (hub: DrawnPart) =>
    wired.filter((part) => !hubs.includes(part) && beside.get(part)!.has(hub)).sort((a, b) => rank(a) - rank(b));
  const padsTo = (part: DrawnPart, other: DrawnPart, inOrderOf: 'own' | 'other') => {
    const pads = part.pads.filter((pad) => goes.get(pad)?.part === other);
    const at = (pad: DrawnPart['pads'][number]) => other.pads.indexOf(goes.get(pad)!.pad);
    return inOrderOf === 'own' ? pads : pads.sort((a, b) => at(a) - at(b));
  };

  const items: BoardItem[] = [];
  const names = new Map<string, string>();
  const put = (
    part: DrawnPart,
    { x, w, letters }: Column,
    y: number,
    h: number,
    sides: Partial<Record<BoardSide, DrawnPart['pads']>>,
  ) => {
    const pads = Object.entries(sides).flatMap(([side, list]) =>
      list.map((pad): BoardPad => ({ id: pad.id, label: clip(pad.label, 40), side: side as BoardSide })),
    );
    // Four motors of one model share a name, and so may two names cut short: those say which one they are.
    const shown = (one: DrawnPart) => clip(one.name, letters).toLowerCase();
    const same = wired.some((other) => other !== part && shown(other) === shown(part));
    const motor = motorOf(part);
    const label = clip(!same ? part.name : motor ? `Motor M${motor}` : part.id, letters);
    names.set(part.id, label);
    items.push({ id: part.id, kind: 'box', x, y, w, h, label, pads });
  };
  const height = (pads: number) => PAD_ROOM * (pads + 1);
  const column = (hub: DrawnPart, at: Column, side: BoardSide, top: number, gap: number): number => {
    let y = top;
    for (const leaf of leavesOf(hub)) {
      const pads = padsTo(leaf, hub, 'own');
      put(leaf, at, y, height(pads.length), { [side]: pads });
      y += height(pads.length) + gap;
    }
    return Math.max(0, y - gap - top);
  };
  const toLeaves = (hub: DrawnPart) => leavesOf(hub).flatMap((leaf) => padsTo(hub, leaf, 'other'));

  if (!narrow && hubs.length === 2) {
    const [a, b] = hubs as [DrawnPart, DrawnPart];
    const sidesOfA = { e: padsTo(a, b, 'own'), w: toLeaves(a) };
    const sidesOfB = { e: toLeaves(b), w: padsTo(b, a, 'other') };
    const pads = [...Object.values(sidesOfA), ...Object.values(sidesOfB)].map((list) => height(list.length));
    const h = Math.max(column(a, WIDE[0], 'e', 0, 34), column(b, WIDE[3], 'w', 0, 34), ...pads);
    put(a, WIDE[1], 0, h, sidesOfA);
    put(b, WIDE[2], 0, h, sidesOfB);
    return { items, names };
  }
  // One hub under the other, its parts to its right; wires between hubs run on the left, one inside the other.
  let y = 0;
  hubs.forEach((hub, i) => {
    const up = hubs
      .slice(0, i)
      .reverse()
      .flatMap((other) => padsTo(hub, other, 'other').reverse());
    const down = hubs
      .slice(i + 1)
      .reverse()
      .flatMap((other) => padsTo(hub, other, 'own'));
    const sides = { e: toLeaves(hub), w: [...up, ...down] };
    const h = Math.max(column(hub, STACKED[1], 'w', y, 32), height(sides.e.length), height(sides.w.length));
    put(hub, STACKED[0], y, h, sides);
    y += h + 40;
  });
  return { items, names };
}

const MM = new Intl.NumberFormat('en-GB');
const far = (n: number, plus: string, minus: string) =>
  `${MM.format(Math.abs(n))}\u00a0mm\u00a0${n < 0 ? minus : plus}`;

// Which motor is where, front up: a picture of the places, not to scale. The distances are in words.
function topView(
  layout: NonNullable<PageDrawing['layout']>,
  narrow: boolean,
  nameOf: (id: string) => string,
): BoardSurface {
  const [right, back, middle] = narrow ? [208, 250, 160] : [420, 260, 266];
  const centre = 82 + back / 2;
  const arms: BoardItem[] = [];
  const motors: BoardItem[] = [];
  for (const { id, x, y } of layout.positions) {
    const [left, top] = [y < 0 ? 0 : right, x < 0 ? back : 0];
    const [toX, toY] = [y < 0 ? -1 : 1, x < 0 ? 1 : -1];
    const from = { x: middle + 30 * toX, y: centre + 30 * toY };
    const w = left + 56 - toX * 23 - from.x;
    arms.push({ id: `arm-${id}`, kind: 'line', ...from, w, h: top + 82 - toY * 23 - from.y, label: '' });
    motors.push(
      { id, kind: 'ellipse', x: left + 24, y: top + 50, w: 64, h: 64, label: id.toUpperCase() },
      {
        id: `${id}-place`,
        kind: 'text',
        x: left,
        y: x < 0 ? top + 116 : 0,
        w: 112,
        h: 50,
        label: `${far(x, 'forward', 'back')}, ${far(y, 'right', 'left')}`,
      },
    );
  }
  // A stack's file lists its parts from the bottom up.
  const stacks = layout.stacks.map(({ parts }) => `Stack, top first: ${[...parts].reverse().map(nameOf).join(', ')}`);
  const label = clip(stacks.join('. ') || 'Stack: not given yet', 200);
  const h = Math.max(88, 28 + 20 * linesOf(label, 18));
  return {
    version: 2,
    component: 'nerv-board-card',
    props: {
      title: 'Top view',
      readOnly: true,
      items: [
        ...arms,
        ...motors,
        { id: 'stack', kind: 'box', x: middle - 62, y: centre - h / 2, w: 124, h, label },
        { id: 'front', kind: 'text', x: middle - 34, y: 0, w: 68, h: 32, label: 'Front ↑' },
      ],
      links: [],
    },
  };
}

function linesOf(text: string, letters: number): number {
  let [lines, used] = [1, 0];
  for (const word of text.split(' ')) {
    if (used && used + word.length > letters) [lines, used] = [lines + 1, 0];
    used += word.length + 1;
  }
  return lines;
}
