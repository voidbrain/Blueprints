// What the blueprint page (web/) and its local service exchange (F-004-T01). No imports: the page compiles it too.

/** One row of the parts list as the page edits it. `row` is its place in the saved list; a new row has none. */
export type PageRow = {
  row?: number | null;
  // A printed part is `<part id>@<revision>`; anything else is bought.
  part: string;
  quantity: number | null;
  supplier: string;
  link: string;
  // How many are owned; null when nobody has counted.
  owned: number | null;
};
export type PageData = {
  blueprint: string;
  name: string;
  version: string;
  status: 'draft' | 'frozen';
  parts: number;
  files: number;
  // When the parts list or the notes were last written, ISO time.
  saved: string;
  // The hash of what the page was opened on: a save against anything else is refused.
  base: string;
  notes: string;
  rows: PageRow[];
  // What the owner has to do, one sentence each: two parts one word names, or what a save changed.
  notices?: string[];
};
export type PageSave = Pick<PageData, 'version' | 'base' | 'notes' | 'rows'>;
export type BlueprintLink = { blueprint: string; name: string };
