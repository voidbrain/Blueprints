import type { PageDrawing } from '../../../src/page-types';
import { drawingBoards } from './drawing-boards';

// Invented data only. The approved drawing's own places are checked in web/e2e/axe.test.mjs.
const part = (id: string, labels: string[], name = id) => ({
  id,
  name,
  pads: labels.map((label, i) => ({ id: `p${i + 1}`, label })),
});
const wire = (from: string, to: string, more: Partial<PageDrawing['wires'][number]> = {}) => ({
  from,
  to,
  kind: 'signal' as const,
  ...more,
});

describe('drawingBoards', () => {
  it('warns of plus and ground on one wire, on the board and for a bridge inside one part', () => {
    const boards = drawingBoards(
      {
        parts: [part('pack', ['BAT']), part('board', ['GND', 'G', '5V'])],
        wires: [
          wire('pack.p1', 'board.p1', { kind: 'unsure', plusToGround: 'certain' }),
          wire('board.p2', 'board.p3', { kind: 'unsure', plusToGround: 'possible' }),
        ],
      },
      false,
    );
    expect(boards.wiring?.links.map((k) => k.warning)).toEqual(['Plus goes to ground: a short circuit']);
    expect(boards.undrawn).toEqual([
      { text: 'board G to board 5V: not sure', warning: 'May join plus and ground: check before soldering' },
    ]);
  });

  it('tells parts of one name apart, a motor by the pads it is wired to, and gives a cut name in full', () => {
    const long = 'Example Works flight controller with a long name';
    const boards = drawingBoards(
      {
        parts: [
          part('fc', ['S1', 'S2', 'T1', 'T2'], long),
          part('esc', ['S1', 'S2', 'M3A', 'M4A'], 'ESC'),
          part('motor-1', ['a'], 'Example motor'),
          part('motor-2', ['a'], 'Example motor'),
          part('radio-1', ['R'], 'Radio'),
          part('radio-2', ['R'], 'RADIO'),
          part('spare', ['x'], 'Spare board'),
        ],
        wires: [
          wire('fc.p1', 'esc.p1'),
          wire('fc.p2', 'esc.p2'),
          wire('fc.p3', 'radio-1.p1'),
          wire('fc.p4', 'radio-2.p1'),
          wire('esc.p3', 'motor-1.p1', { kind: 'motor' }),
          wire('esc.p4', 'motor-2.p1', { kind: 'motor' }),
        ],
      },
      true,
    );
    const labels = boards.wiring?.items.map((i) => i.label);
    expect(labels).toEqual(['radio-1', 'radio-2', 'Example Works fli…', 'Motor M4', 'Motor M3', 'ESC']);
    expect(boards.notes.join(' ')).toContain('Parts with no wire: Spare board.');
    expect(boards.notes.join(' ')).toContain(`Example Works fli… is ${long}`);
  });

  it('cuts a long name beside a hub on a wide screen, clear of the wires, and gives it in full', () => {
    const long = 'Example Works long range radio';
    const boards = drawingBoards(
      {
        parts: [
          part('fc', ['S', 'T'], 'Flight controller'),
          part('esc', ['S', 'M1A'], 'ESC'),
          part('radio', ['R'], long),
          part('motor', ['a'], 'Example motor'),
        ],
        wires: [wire('fc.p1', 'esc.p1'), wire('fc.p2', 'radio.p1'), wire('esc.p2', 'motor.p1', { kind: 'motor' })],
      },
      false,
    );
    expect(boards.wiring?.items.find((i) => i.id === 'radio')?.label).toBe('Example Works long…');
    expect(boards.notes).toContain(`Names in full: Example Works long… is ${long}.`);
  });

  it('draws three hubs one under the other, with no part on another', () => {
    const boards = drawingBoards(
      {
        parts: [
          part('fc', ['T', 'V', 'S']),
          part('vtx', ['R', 'V', 'C']),
          part('cam', ['C', 'V']),
          part('esc', ['S', 'M1A']),
          part('motor', ['a']),
        ],
        wires: [
          wire('fc.p1', 'vtx.p1'),
          wire('vtx.p3', 'cam.p1'),
          wire('fc.p2', 'cam.p2'),
          wire('fc.p3', 'esc.p1'),
          wire('esc.p2', 'motor.p1', { kind: 'motor' }),
        ],
      },
      false,
    );
    const items = boards.wiring!.items;
    expect(items.length).toBe(5);
    for (const a of items) {
      for (const b of items) {
        if (a !== b) expect(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y).toBe(true);
      }
    }
  });

  it('lists the wires in words when a part has more pads than a board takes', () => {
    const labels = Array.from({ length: 33 }, (_, i) => `A${i}`);
    const boards = drawingBoards(
      {
        parts: [part('left', labels), part('right', labels)],
        wires: labels.map((_, i) => wire(`left.p${i + 1}`, `right.p${i + 1}`)),
      },
      false,
    );
    expect(boards.wiring).toBeUndefined();
    expect(boards.undrawn.length).toBe(33);
    expect(boards.undrawn[0]?.text).toBe('left A0 to right A0: signal and data');
  });

  it('says so when no stack is known, and makes room for a long one', () => {
    const positions = [
      { id: 'm1', x: -80.5, y: 90 },
      { id: 'm2', x: 80.5, y: 90 },
      { id: 'm3', x: -80.5, y: -90 },
      { id: 'm4', x: 80.5, y: -90 },
    ];
    const name = 'Example Works controller board with long words';
    const parts = [part('fc', ['a'], name), part('esc', ['a'], `${name} two`)];
    const stackOf = (stacks: { id: string; parts: string[] }[]) =>
      drawingBoards({ parts, wires: [], layout: { positions, stacks } }, false).top?.props.items.find(
        (i) => i.id === 'stack',
      );
    expect(stackOf([])?.label).toBe('Stack: not given yet');
    const stack = stackOf([{ id: 'main', parts: ['esc', 'fc'] }]);
    expect(stack?.label).toBe(`Stack, top first: ${name}, ${name} two`);
    expect(stack?.h).toBeGreaterThan(88);
  });
});
