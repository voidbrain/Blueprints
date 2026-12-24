import type { CostRow, Price } from '../../../src/costs';
import type { PageData } from '../../../src/page-types';
import { missingLine } from './missing';

const price: Price = { amount: 2, currency: 'EUR', seen: '2026-12-01', basis: 'guess' };
const bought = (more: Partial<CostRow>): CostRow => ({ name: 'Motor', qty: 1, owned: 0, ...more });
const arm = { part: 'arm@1', name: 'Arm', files: [{ name: 'arm.stl', src: '/a' }] };
const evaluation = { verdict: 'It should roll.', measured: ['It stands.'], assumed: [], stops: [] };
const whole = {
  pictures: [{ src: '/p', text: 'Front' }],
  models: [arm],
  drawing: { parts: [], wires: [] },
  evaluation,
} satisfies Partial<PageData>;

describe('missingLine', () => {
  it('names everything a bare design lacks, in one line', () => {
    const models = [{ part: 'arm@1', name: 'Arm', files: [], problem: 'No 3D file is stored for this part.' }];
    expect(missingLine({ pictures: [], models }, 3, [bought({}), bought({})])).toBe(
      'Still missing before somebody can build it: a picture, a 3D file for 1 printed part, the wiring, ' +
        'a price for 2 bought parts, an evaluation, a real test.',
    );
    expect(missingLine(whole, 0, [])).toBe('Still missing before somebody can build it: a parts list.');
    // Every row deleted and not saved yet: the models are still those of the saved list.
    expect(missingLine({ ...whole, models: [{ ...arm, files: [] }] }, 0, [])).toBe(
      'Still missing before somebody can build it: a parts list.',
    );
  });

  it('is quiet when nothing is missing, and about what a design does not have or need', () => {
    expect(missingLine(whole, 2, [bought({ price }), bought({ elsewhere: true })])).toBe('');
    expect(missingLine({ ...whole, models: [] }, 1, [])).toBe('');
    const none = { pictures: [], models: [{ ...arm, files: [] }] };
    const notNeeded: ('pictures' | 'models' | 'wiring' | 'prices')[] = ['pictures', 'models', 'wiring', 'prices'];
    expect(missingLine({ ...none, evaluation: { ...evaluation, notNeeded } }, 1, [bought({})])).toBe('');
  });

  it('asks for a real test until something is measured', () => {
    expect(missingLine({ ...whole, evaluation: { ...evaluation, measured: [] } }, 1, [])).toBe(
      'Still missing before somebody can build it: a real test.',
    );
  });

  it('does not call missing what is there and cannot be shown', () => {
    const wrong = {
      pictures: [],
      picturesProblem: 'x',
      models: [{ ...arm, files: [] }],
      modelsProblem: 'x',
      drawingProblem: 'x',
      evaluationProblem: 'x',
    };
    expect(missingLine(wrong, 1, [])).toBe('');
  });
});
