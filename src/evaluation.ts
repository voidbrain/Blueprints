// What is known about whether a version works (F-031-T04): `evaluation.json` beside `version.json`, written by whoever
// designs it and never computed here.
import { lstatSync, readFileSync, realpathSync } from 'node:fs';
import { join } from 'node:path';

import { parseEvaluation, type Evaluation, type Problems } from './schemas.ts';

/** The evaluation of `blueprints/<blueprint>/<versionDir>`, if there is one, or what is wrong with it. Never throws. */
export function evaluationOf(
  root: string,
  blueprint: string,
  versionDir: string,
): { evaluation?: Evaluation; problems: Problems } {
  const inside = ['blueprints', blueprint, versionDir, 'evaluation.json'];
  const file = join(root, ...inside);
  const label = inside.join('/');
  let text: string;
  try {
    const found = lstatSync(file, { throwIfNoEntry: false });
    if (!found) return { problems: [] };
    // A link would show words that are not the design's.
    if (!found.isFile() || realpathSync(file) !== join(realpathSync(root), ...inside)) {
      return { problems: [`${label}: not a file of this version`] };
    }
    text = readFileSync(file, 'utf8');
  } catch {
    return { problems: [`${label}: cannot be read`] };
  }
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return { problems: [`${label}: not valid JSON`] };
  }
  const result = parseEvaluation(json);
  return result.ok
    ? { evaluation: result.value, problems: [] }
    : { problems: result.problems.map((problem) => `${label}: ${problem}`) };
}
