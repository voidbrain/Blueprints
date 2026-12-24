import { costOf, type CostRow } from '../../../src/costs';
import type { PageData } from '../../../src/page-types';

type Shown = Pick<
  PageData,
  | 'pictures'
  | 'picturesProblem'
  | 'models'
  | 'modelsProblem'
  | 'drawing'
  | 'drawingProblem'
  | 'evaluation'
  | 'evaluationProblem'
>;

/**
 * What a design still lacks before somebody can build it (F-031-T05), in one line; empty when nothing is missing. Only
 * what its files show: a file that is there and wrong is said in its own place, and what the evaluation calls not
 * needed is left out.
 */
export function missingLine(page: Shown, parts: number, bought: CostRow[]): string {
  const { pictures, models, drawing, evaluation } = page;
  const needed = (what: 'pictures' | 'models' | 'wiring' | 'prices') => !evaluation?.notNeeded?.includes(what);
  const flat = models.filter(({ files }) => files.length === 0).length;
  const unpriced = costOf(bought, new Date()).withoutPrice.length;
  const missing = [
    parts === 0 && 'a parts list',
    needed('pictures') && pictures.length === 0 && !page.picturesProblem && 'a picture',
    needed('models') && parts > 0 && flat > 0 && !page.modelsProblem && `a 3D file for ${count(flat, 'printed part')}`,
    needed('wiring') && !drawing && !page.drawingProblem && 'the wiring',
    needed('prices') && unpriced > 0 && `a price for ${count(unpriced, 'bought part')}`,
    !evaluation && !page.evaluationProblem && 'an evaluation',
    !evaluation?.measured.length && !page.evaluationProblem && 'a real test',
  ].filter((what) => what !== false);
  return missing.length > 0 ? `Still missing before somebody can build it: ${missing.join(', ')}.` : '';
}

const count = (n: number, what: string) => `${n} ${what}${n === 1 ? '' : 's'}`;
