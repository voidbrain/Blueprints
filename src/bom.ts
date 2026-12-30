// `bom_check` (F-002-T02), read-only: what a version's bought rows still lack. An `fpv` or `rc` row is checked
// against 🚁 FPVBuddy's `list_spares`, any other row against its own `owned` count (owner 2026-12-10, Q3). The answer
// carries the text of the one inbox item for 𖣂 NERV to deliver (nerv:F-159-T07); Blueprints sends nothing itself.
import type { Price } from './costs.ts';
import { listSpares } from './spares.ts';
import { SLUG, VERSION_ID } from './patterns.ts';
import { checkInput, checkText, load, ToolError } from './store.ts';

// `price` is what one piece costs, when the row says (F-031-T03).
export type Missing = {
  model: string;
  need: number;
  have: number;
  source: 'fpvbuddy' | 'owned';
  price?: Price;
};
// `inbox` is null when nothing is missing: NERV then delivers nothing.
export type BomCheckInfo = { blueprint: string; version: string; missing: Missing[]; inbox: string | null };

export async function bomCheck(root: string, fpvbuddy: string | undefined, input: unknown): Promise<BomCheckInfo> {
  const args = checkInput(input, ['blueprint', 'version']);
  const { blueprint, bom, version } = load(
    root,
    checkText(args, 'blueprint', SLUG),
    checkText(args, 'version', VERSION_ID),
  );
  const bought = bom.rows.flatMap((row) => (row.kind === 'bought' ? [row] : []));
  const fromSpares = (row: (typeof bought)[number]) => row.category === 'fpv' || row.category === 'rc';
  let spares: Map<string, number> | undefined;
  // FPVBuddy is asked only when a row needs it.
  if (bought.some(fromSpares)) {
    if (!fpvbuddy) throw new ToolError("bom_check: FPVBuddy's MCP address is not set (the server's third argument)");
    spares = await listSpares(fpvbuddy);
  }
  // Rows of one model share its spares, so they are one need, under the first row's name (B-023). Any other row has a
  // count of its own.
  const wanted: Missing[] = [];
  const shared = new Map<string, Missing>();
  for (const row of bought) {
    const { model, qty: need, price } = row;
    if (!fromSpares(row)) {
      wanted.push({ model, need, have: row.owned ?? 0, source: 'owned', ...(price && { price }) });
      continue;
    }
    const key = model.trim().toLowerCase();
    const same = shared.get(key);
    if (same) {
      same.need += need;
      continue;
    }
    // No price: an fpv or rc row has none, FPVBuddy keeps it (F-031-T03).
    const first: Missing = { model, need, have: spares?.get(key) ?? 0, source: 'fpvbuddy' };
    shared.set(key, first);
    wanted.push(first);
  }
  const missing = wanted.filter(({ need, have }) => have < need);
  const inbox =
    missing.length === 0
      ? null
      : [
          `${blueprint.name} v${version} still lacks ${missing.length} part${missing.length === 1 ? '' : 's'}:`,
          ...missing.map((m) => `- ${m.model}: need ${m.need}, have ${m.have}`),
        ].join('\n');
  return { blueprint: blueprint.id, version, missing, inbox };
}
