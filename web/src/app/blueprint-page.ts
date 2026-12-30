import { NgTemplateOutlet } from '@angular/common';
import { HttpClient, type HttpErrorResponse } from '@angular/common/http';
import {
  afterRenderEffect,
  Component,
  computed,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  input,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  BxButton,
  BxCard,
  BxDialog,
  BxEditTable,
  BxListRow,
  BxMarkdownEditor,
  type EditRow,
} from '@voidbrain/bricks/components';
import { BxDataTable, BxEmptyState, BxStatusRow, type TableColumn } from '@voidbrain/bricks/patterns';
import { BxBoardCard, BxWiringBoard } from '@voidbrain/bricks/surfaces';
import type { BlueprintLink, PageData, PageError, PagePicture, PageSave } from '../../../src/page-types';
import { drawingBoards } from './drawing-boards';
import { isDay, isOld } from '../../../src/costs';
import { PART_REF } from '../../../src/refs';
import { DesignEvaluation } from './design-evaluation';
import { missingLine } from './missing';
import { PartModels } from './part-models';
import { PartsCost } from './parts-cost';
import { COLUMNS, edited, fromSaved, pasted, type PartsRow, toCost, toSave } from './parts-table';
import { PictureGallery } from './picture-gallery';

const API = '/api/blueprints';
const READ_COLUMNS: TableColumn[] = COLUMNS.map(({ key, label, type }) =>
  type === 'number' ? { id: key, label, align: 'end' as const } : { id: key, label },
);
const WHEN = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short' });
const count = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

// One blueprint's page (F-004-T01): its parts list, edited in place or pasted from a spreadsheet, and its notes in
// Markdown, the version's pictures (F-031-T01), its printed parts in 3D (F-031-T02), and its wiring and top view (F-005-T02). Without a blueprint it lists the ones to open. Files and the Clay board are later steps of F-004.
@Component({
  selector: 'bp-blueprint-page',
  imports: [
    BxBoardCard,
    BxButton,
    BxCard,
    BxListRow,
    BxDataTable,
    BxDialog,
    BxEditTable,
    BxEmptyState,
    BxMarkdownEditor,
    BxStatusRow,
    BxWiringBoard,
    DesignEvaluation,
    NgTemplateOutlet,
    PartModels,
    PartsCost,
    PictureGallery,
    RouterLink,
  ],
  host: { '(window:beforeunload)': 'keepUnsaved($event)' },
  template: `
    @if (page(); as page) {
      <h1 class="bx-sr-only">{{ page.name }}</h1>
      <bx-status-row
        [label]="page.name"
        [status]="(page.status === 'frozen' ? 'Frozen' : 'Draft') + ', version ' + page.version"
        [tone]="page.status === 'frozen' ? 'neutral' : 'info'"
        [detail]="detail()"
      >
        @if (page.status === 'draft') {
          <bx-button bx-status-row-actions variant="primary" (pressed)="save()">Save</bx-button>
        }
      </bx-status-row>
      <p class="page-note" role="status">{{ note() }}</p>
      @if (missing(); as line) {
        <p class="page-missing">{{ line }}</p>
      }
      <div role="status" class="page-notices">
        @for (notice of notices(); track $index) {
          <p>{{ notice }}</p>
        }
      </div>
      <div role="alert">
        @if (errors().length) {
          <ul class="page-errors">
            @for (error of errors(); track $index) {
              <li>{{ error }}</li>
            }
          </ul>
        }
      </div>
      <div class="page-cards" [attr.inert]="saving() ? '' : null">
        @if (page.pictures[0]; as first) {
          <bx-card heading="Pictures">
            <figure class="page-picture bx-stack bx-gap-2">
              @if (failed().has(first.src)) {
                <p class="page-hint">This picture could not be shown. Its file may be damaged.</p>
              } @else {
                <img [src]="first.src" [alt]="first.text" (error)="fail(first.src)" />
              }
              <figcaption>
                {{ first.text }}
                @if (!failed().has(first.src)) {
                  <bx-button size="sm" [ariaLabel]="'Open larger: ' + first.text" (pressed)="enlarge(first)">
                    Open larger
                  </bx-button>
                }
              </figcaption>
            </figure>
            @if (page.pictures.length > 1) {
              <ul class="page-pictures">
                @for (picture of page.pictures.slice(1); track picture.src) {
                  <li>
                    @if (failed().has(picture.src)) {
                      <p class="page-hint">Not shown: {{ picture.text }}</p>
                    } @else {
                      <bx-button [ariaLabel]="'Open larger: ' + picture.text" (pressed)="enlarge(picture)">
                        <ng-container
                          [ngTemplateOutlet]="small"
                          [ngTemplateOutletContext]="{ $implicit: picture.src }"
                        />
                      </bx-button>
                    }
                  </li>
                }
              </ul>
            }
          </bx-card>
        }
        @if (page.picturesProblem; as problem) {
          <bx-empty-state title="Could not show every picture" [hint]="problem" />
        }
        @if (page.evaluation; as evaluation) {
          <bx-card heading="Evaluation">
            <bp-design-evaluation [evaluation]="evaluation" />
          </bx-card>
        } @else if (page.evaluationProblem; as problem) {
          <bx-empty-state title="Could not show the evaluation" [hint]="problem" />
        }
        <bx-card heading="Bill of materials">
          <bp-parts-cost [rows]="cost()" [printed]="printed()" />
          @if (page.status === 'draft') {
            <p class="page-hint">
              Write a printed part as its id and revision, such as frame-plate&#64;1. Paste rows from a spreadsheet into
              any cell, in this order: part, quantity, supplier, link, owned (yes, no or how many). A price for one piece may
              follow: 12.50 EUR, the day it was seen (2026-12-24), and yes when it was checked; without a yes it is a
              guess. A bought part's category (fpv, rc or other) may follow, or sit under a Category or Categoria
              heading.
            </p>
            <bx-edit-table caption="Parts" [columns]="columns" [rows]="rows()" (rowsChange)="edit($event)" />
          } @else {
            <bx-data-table label="Parts" [columns]="readColumns" [rows]="readRows()" />
          }
        </bx-card>
        @if (page.models.length) {
          <bx-card heading="Printed parts in 3D">
            <bp-part-models [models]="page.models" [unreadable]="page.modelsProblem" />
          </bx-card>
        } @else if (!page.evaluation?.notNeeded?.includes('models')) {
          <p class="page-hint">No printed parts to show in 3D.</p>
        }
        @if (page.drawingProblem; as problem) {
          <bx-empty-state title="Could not draw the wiring" [hint]="problem" />
        }
        @defer (when boards()) {
        @if (boards(); as boards) {
          <div>
            @if (boards.wiring; as wiring) {
              <bx-wiring-board [board]="wiring" />
              <p class="page-hint">
                Each wire's kind is stored with it, or read from the pad and part names; "not sure" where they do not
                say.
              </p>
            }
            @if (boards.undrawn.length) {
              <p>{{ boards.wiring ? 'Wires inside one part, not drawn:' : 'The wiring, in words:' }}</p>
              <ul>
                @for (wire of boards.undrawn; track $index) {
                  <li>
                    {{ wire.text }}
                    @if (wire.warning) {
                      <strong class="page-danger">{{ wire.warning }}</strong>
                    }
                  </li>
                }
              </ul>
            }
            @for (note of boards.notes; track $index) {
              <p class="page-hint">{{ note }}</p>
            }
          </div>
          @if (boards.top; as top) {
            <div>
              <bx-board-card [surface]="top" />
              <p class="page-hint">The top view shows which motor is where. It is not to scale.</p>
            </div>
          }
        }
        }
        <bx-card heading="Notes">
          @if (page.notesProblem; as problem) {
            <p class="page-hint">
              {{ problem }}
              @if (!page.notesLocked && page.status === 'draft') {
                Write the notes here and save to make it.
              }
            </p>
          }
          @if (page.status === 'draft' && !page.notesLocked) {
            <bx-markdown-editor label="Notes in Markdown" [(value)]="notes" />
          } @else if (!page.notesProblem) {
            <p class="page-notes">{{ page.notes || 'No notes.' }}</p>
          }
        </bx-card>
      </div>
      <bp-picture-gallery
        [pictures]="page.pictures"
        [failed]="failed()"
        [(picture)]="large"
        [(open)]="enlarged"
        (pictureFailed)="fail($event)"
      />
      <bx-dialog heading="Leave without saving?" [(open)]="asking" (closed)="answer(false)">
        What you changed since the last save is lost.
        <bx-button bx-dialog-actions (pressed)="answer(false)">Stay</bx-button>
        <bx-button bx-dialog-actions variant="primary" (pressed)="answer(true)">Leave</bx-button>
      </bx-dialog>
      <bx-dialog heading="Save an empty parts list?" [(open)]="askingEmpty">
        Every part of this version is removed from its file.
        <bx-button bx-dialog-actions (pressed)="askingEmpty.set(false)">Go back</bx-button>
        <bx-button bx-dialog-actions variant="primary" (pressed)="send()">Save it empty</bx-button>
      </bx-dialog>
    } @else {
      <h1 class="page-title">Blueprint</h1>
      @if (errors().length) {
        <bx-empty-state title="Could not open the blueprint" [hint]="errors().join(' ')" />
      } @else if (!blueprint()) {
        <bx-empty-state title="No blueprint open" hint="Pick a blueprint to see its parts list, files and notes." />
        <ul class="page-list">
          @for (link of links(); track link.blueprint) {
            <li>
              <a [routerLink]="['/b', link.blueprint]">
                <bx-list-row [label]="link.name">
                  @if (link.picture && !failed().has(link.picture)) {
                    <ng-container
                      bx-list-row-leading
                      [ngTemplateOutlet]="small"
                      [ngTemplateOutletContext]="{ $implicit: link.picture }"
                    />
                  }
                </bx-list-row>
              </a>
              @if (link.problem) {
                <p class="page-hint">{{ link.problem }}</p>
              }
            </li>
          }
        </ul>
      }
    }
    <!-- One small picture, for the strip and the list; its place sets its size. -->
    <ng-template #small let-src>
      <img [src]="src" alt="" loading="lazy" (error)="fail(src)" />
    </ng-template>
  `,
  styles: `
    .page-title {
      margin: 0 0 var(--bx-space-4);
    }
    .page-cards {
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      gap: var(--bx-space-4);
    }
    .page-note,
    .page-hint {
      margin: var(--bx-space-2) 0;
      color: var(--bx-text-muted);
      font-size: var(--bx-font-size-sm);
    }
    .page-note {
      min-block-size: 1lh;
    }
    .page-missing {
      margin: 0 0 var(--bx-space-3);
    }
    .page-notices p {
      margin: 0 0 var(--bx-space-3);
    }
    .page-errors {
      margin: 0 0 var(--bx-space-3);
      padding-inline-start: var(--bx-space-5);
      color: var(--bx-danger);
    }
    .page-danger {
      color: var(--bx-danger);
    }
    .page-notes {
      margin: 0;
      white-space: pre-wrap;
    }
    .page-picture {
      margin: 0;
    }
    .page-picture img {
      inline-size: 100%;
      block-size: min(26rem, 56vw);
      object-fit: contain;
    }
    .page-picture figcaption {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: var(--bx-space-2);
    }
    .page-pictures,
    .page-list {
      margin: 0;
      padding: 0;
      list-style: none;
    }
    .page-pictures {
      display: flex;
      flex-wrap: wrap;
      gap: var(--bx-space-2);
      margin-block-start: var(--bx-space-3);
    }
    .page-pictures img {
      inline-size: 7rem;
      block-size: 5rem;
      object-fit: contain;
    }
    .page-list {
      display: grid;
      gap: var(--bx-space-2);
      margin-block-start: var(--bx-space-4);
    }
    .page-list a {
      display: block;
      color: var(--bx-accent);
    }
    .page-list img {
      inline-size: 4rem;
      block-size: 3rem;
      object-fit: cover;
    }
  `,
})
export class BlueprintPage {
  /** The blueprint's id, from the address; none lists the blueprints. */
  readonly blueprint = input('');

  protected readonly columns = COLUMNS;
  protected readonly readColumns = READ_COLUMNS;
  protected readonly page = signal<PageData | null>(null);
  protected readonly links = signal<BlueprintLink[]>([]);
  protected readonly rows = signal<readonly PartsRow[]>([]);
  protected readonly notes = signal('');
  protected readonly errors = signal<string[]>([]);
  protected readonly notices = signal<string[]>([]);
  protected readonly saving = signal(false);
  protected readonly asking = signal(false);
  protected readonly askingEmpty = signal(false);
  protected readonly large = signal<PagePicture | null>(null);
  protected readonly enlarged = signal(false);
  // The addresses of the pictures the browser could not show.
  protected readonly failed = signal<ReadonlySet<string>>(new Set());
  private readonly saved = signal(false);
  private readonly opened = signal<readonly PartsRow[]>([]);
  // Cells whose text is not in the rows: a half-typed number, a wrong link.
  private readonly unread = signal<string[]>([]);
  private readonly typed = signal(0);
  private readonly added = signal(0);
  private leaving: ((leave: boolean) => void) | undefined;
  private readonly http = inject(HttpClient);
  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  private readonly changed = computed(() => {
    const page = this.page();
    return page !== null && (this.rows() !== this.opened() || this.notes() !== page.notes || this.unread().length > 0);
  });
  protected readonly note = computed(() =>
    this.saving()
      ? 'Saving'
      : this.changed()
        ? `Not saved yet${this.added() ? `, ${count(this.added(), 'row')} pasted` : ''}`
        : this.saved()
          ? 'Saved'
          : '',
  );
  protected readonly detail = computed(() => {
    const page = this.page();
    if (!page) return '';
    return `${count(page.parts, 'part')}, ${count(page.files, 'file')}, saved ${WHEN.format(new Date(page.saved))}`;
  });
  protected readonly cost = computed(() => toCost(this.rows(), this.page()?.fpvbuddy));
  protected readonly missing = computed(() => {
    const page = this.page();
    return page && missingLine(page, this.rows().filter(({ part }) => part.trim()).length, this.cost());
  });
  protected readonly printed = computed(() => this.rows().some(({ part }) => PART_REF.test(part.trim())));
  private readonly narrow = signal(false);
  protected readonly boards = computed(() => {
    const drawing = this.page()?.drawing;
    return drawing && drawingBoards(drawing, this.narrow());
  });
  protected readonly readRows = computed(() =>
    this.rows().map(
      ({ part, quantity, supplier, link, owned, count, price = '', seen = '', checked, category = '' }, i) => ({
        id: String(i),
        cells: {
          part,
          quantity: String(quantity ?? ''),
          supplier,
          link,
          owned: owned ? 'Yes' : 'No',
          count: String(count ?? ''),
          price,
          seen: isDay(seen) && isOld(seen, new Date()) ? `${seen} (older than 90 days)` : seen,
          checked: price === '' ? '' : checked ? 'Yes' : 'No, a guess',
          category,
        },
      }),
    ),
  );

  constructor() {
    effect((onCleanup) => {
      const id = this.blueprint();
      this.page.set(null);
      this.errors.set([]);
      this.saved.set(false);
      const error = (e: HttpErrorResponse) => this.errors.set(reasons(e));
      const request = id
        ? this.http
            .get<PageData>(`${API}/${encodeURIComponent(id)}`)
            .subscribe({ next: (page) => this.show(page), error })
        : this.http.get<BlueprintLink[]>(API).subscribe({ next: (links) => this.links.set(links), error });
      onCleanup(() => request.unsubscribe());
    });
    afterRenderEffect(() => {
      this.rows();
      this.typed();
      this.unread.set(this.unreadCells());
    });
    // The specs' DOM has no matchMedia.
    const phone = window.matchMedia?.('(max-width: 48rem)');
    const measure = () => this.narrow.set(phone?.matches ?? false);
    measure();
    phone?.addEventListener('change', measure);
    inject(DestroyRef).onDestroy(() => phone?.removeEventListener('change', measure));
    this.element.addEventListener('input', () => this.typed.update((n) => n + 1));
    // Before Bricks' own paste: Owned takes a count here, headings may be Italian, and a removed part comes back.
    this.element.addEventListener('paste', (event) => this.paste(event), true);
  }

  protected fail(src: string): void {
    this.failed.update((failed) => new Set(failed).add(src));
  }

  private show(page: PageData): void {
    this.failed.set(new Set());
    this.page.set(page);
    this.notices.set(page.notices ?? []);
    const rows = fromSaved(page.rows);
    this.opened.set(rows);
    this.rows.set(rows);
    this.added.set(0);
    this.notes.set(page.notes);
  }

  protected enlarge(picture: PagePicture): void {
    this.large.set(picture);
    this.enlarged.set(true);
  }

  protected edit(rows: readonly EditRow[]): void {
    this.rows.update((old) => edited(rows, old));
  }

  private paste(event: ClipboardEvent): void {
    const page = this.page();
    const text = (event.clipboardData?.getData('text/plain') ?? '').replace(/\r?\n$/, '');
    if (!page || !/[\t\n]/.test(text) || !(event.target as Element).closest('bx-edit-table')) return;
    event.preventDefault();
    event.stopPropagation();
    const { rows, errors } = pasted(text, this.rows(), page.rows);
    this.errors.set(errors);
    if (errors.length) return;
    this.added.set(rows.length);
    this.rows.update((old) => [...old, ...rows]);
  }

  private unreadCells(): string[] {
    const cells = [...this.element.querySelectorAll<HTMLInputElement>('bx-edit-table input')];
    return cells.flatMap((cell) => {
      const name = cell.getAttribute('aria-label');
      if (cell.validity.badInput) return [`${name}: not a number, so nothing was saved`];
      return cell.getAttribute('aria-invalid') === 'true' ? [`Correct the marked link, then save: ${name}`] : [];
    });
  }

  protected save(): void {
    const page = this.page();
    if (!page || this.saving()) return;
    // These stay in their cells and never reach the rows: saving now would keep the old values without a word.
    const unread = this.unreadCells();
    if (unread.length) {
      this.errors.set(unread);
      return;
    }
    if (page.rows.length > 0 && this.rows().length === 0) this.askingEmpty.set(true);
    else this.send();
  }

  protected send(): void {
    const page = this.page();
    if (!page) return;
    this.askingEmpty.set(false);
    const rows = toSave(this.rows(), page.rows);
    const body: PageSave = { version: page.version, base: page.base, notes: this.notes(), rows };
    this.saving.set(true);
    this.errors.set([]);
    this.http.put<PageData>(`${API}/${encodeURIComponent(page.blueprint)}`, body).subscribe({
      next: (next) => {
        this.saving.set(false);
        this.saved.set(true);
        this.show(next);
      },
      error: (e: HttpErrorResponse) => {
        this.saving.set(false);
        this.errors.set(reasons(e));
        // The files are written: what is on the page is saved, and leaving it loses nothing.
        if ((e.error as PageError | null)?.saved) {
          this.opened.set(this.rows());
          this.page.update((now) => now && { ...now, notes: this.notes() });
          this.saved.set(true);
        }
      },
    });
  }

  /** Whether the page may be left: at once when all is saved, else as the owner answers. */
  leave(): boolean | Promise<boolean> {
    if (!this.changed()) return true;
    this.answer(false);
    this.asking.set(true);
    return new Promise((resolve) => (this.leaving = resolve));
  }

  protected answer(leave: boolean): void {
    this.leaving?.(leave);
    this.leaving = undefined;
    this.asking.set(false);
  }

  protected keepUnsaved(event: Event): void {
    if (this.changed()) event.preventDefault();
  }
}

/** What went wrong, one line each: the service's own words, or that it did not answer. */
function reasons(e: HttpErrorResponse): string[] {
  const said = (e.error as { error?: unknown } | null)?.error;
  return typeof said === 'string'
    ? said.split('\n')
    : ['Could not reach the blueprint service. Start it again with npm run app -- start, then try once more.'];
}
