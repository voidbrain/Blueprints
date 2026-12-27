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
  // A bought part's category (`fpv`, `rc`, `other`, or empty for none); printed parts have none.
  // Without it the saved category stays: an older page knows nothing of it.
  category?: string;
  // What one piece costs, as the page writes it: `12.50 EUR`, the day it was seen, and whether somebody looked it up
  // (F-031-T03). Without the three the saved price stays: a page from before they existed knows nothing of them.
  price?: string;
  seen?: string;
  checked?: boolean;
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
  // The notes file the version names is missing or cannot be read (B-017-T02), and in the second case not to be edited.
  notesProblem?: string;
  notesLocked?: true;
  rows: PageRow[];
  // The rows FPVBuddy counts, by their `row`: their prices belong there too.
  fpvbuddy?: number[];
  // What is known about whether it works (F-031-T04), or why that cannot be shown.
  evaluation?: PageEvaluation;
  evaluationProblem?: string;
  // The version's pictures, the first one first (F-031-T01).
  pictures: PagePicture[];
  // Why some of them, or all, cannot be shown.
  picturesProblem?: string;
  // The printed parts of the saved list, each once (F-031-T02).
  models: PageModel[];
  // Why none of them can be shown.
  modelsProblem?: string;
  // What the owner has to do, one sentence each: two parts one word names, or what a save changed.
  notices?: string[];
  // The version's wiring.json and layout.json, when it has them (F-005-T02).
  drawing?: PageDrawing;
  // Why they cannot be shown, when a file is wrong: the parts list and the notes still open.
  drawingProblem?: string;
};
/** `measured` is what somebody tested, `assumed` what nobody has; `next` is the next test and the mark it must reach. */
export type PageEvaluation = {
  verdict: string;
  measured: string[];
  assumed: string[];
  stops: string[];
  next?: { test: string; pass: string };
  // What this design does without (F-031-T05).
  notNeeded?: ('pictures' | 'models' | 'wiring' | 'prices')[];
};
/** `src` is the picture's address at this service; `text` says what it shows. */
export type PagePicture = { src: string; text: string };
/** A printed part and its 3D files; `problem` says which are missing. `src` is a file's address at this service. */
export type PageModel = { part: string; name: string; files: { name: string; src: string }[]; problem?: string };
export type PageDrawing = {
  parts: { id: string; name: string; pads: { id: string; label: string }[] }[];
  // `from` and `to` are `<part id>.<pad id>`.
  wires: {
    from: string;
    to: string;
    kind: 'plus' | 'ground' | 'signal' | 'motor' | 'unsure';
    plusToGround?: 'certain' | 'possible';
  }[];
  // Motors m1 to m4 in millimetres from the frame centre, x forward and y right; a stack's parts from the bottom up.
  layout?: { positions: { id: string; x: number; y: number }[]; stacks: { id: string; parts: string[] }[] };
};
export type PageSave = Pick<PageData, 'version' | 'base' | 'notes' | 'rows'>;
/** `picture` is the address of the newest version's first picture; `problem` says why the design cannot be opened. */
export type BlueprintLink = { blueprint: string; name: string; picture?: string; problem?: string };
/** A refused request, in words. `saved`: a save wrote its files all the same, and the page must be opened again. */
export type PageError = { error: string; saved?: true };
