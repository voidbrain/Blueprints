import { HttpClient, type HttpErrorResponse } from '@angular/common/http';
import { Component, computed, effect, ElementRef, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { BxButton, BxCard, BxEditTable, BxMarkdownEditor, type EditColumn } from '@voidbrain/bricks/components';
import { BxDataTable, BxEmptyState, BxStatusRow, type TableColumn } from '@voidbrain/bricks/patterns';
import type { BlueprintLink, PageData, PageRow, PageSave } from '../../../src/page-types';

const API = '/api/blueprints';
const COLUMNS: EditColumn[] = [
  { key: 'part', label: 'Part', type: 'text' },
  { key: 'quantity', label: 'Qty', type: 'number' },
  { key: 'supplier', label: 'Supplier', type: 'text' },
  { key: 'link', label: 'Link', type: 'link' },
  { key: 'owned', label: 'Owned', type: 'yes-no' },
];
const READ_COLUMNS: TableColumn[] = COLUMNS.map(({ key, label, type }) =>
  type === 'number' ? { id: key, label, align: 'end' } : { id: key, label },
);
const WHEN = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short' });
const count = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

// One blueprint's page (F-004-T01): its parts list, edited in place or pasted from a spreadsheet, and its notes in
// Markdown. Without a blueprint it lists the ones to open. Files and the Clay board are later steps of F-004.
@Component({
  selector: 'bp-blueprint-page',
  imports: [BxButton, BxCard, BxDataTable, BxEditTable, BxEmptyState, BxMarkdownEditor, BxStatusRow, RouterLink],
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
        <bx-card heading="Bill of materials">
          @if (page.status === 'draft') {
            <p class="page-hint">
              Write a printed part as its id and revision, such as frame-plate&#64;1. Paste rows from a spreadsheet into
              any cell, in the order of the columns.
            </p>
            <bx-edit-table caption="Parts" [columns]="columns" [(rows)]="rows" />
          } @else {
            <bx-data-table label="Parts" [columns]="readColumns" [rows]="readRows()" />
          }
        </bx-card>
        <bx-card heading="Notes">
          @if (page.status === 'draft') {
            <bx-markdown-editor label="Notes in Markdown" [(value)]="notes" />
          } @else {
            <p class="page-notes">{{ page.notes || 'No notes.' }}</p>
          }
        </bx-card>
      </div>
    } @else {
      <h1 class="page-title">Blueprint</h1>
      @if (errors().length) {
        <bx-empty-state title="Could not open the blueprint" [hint]="errors().join(' ')" />
      } @else if (!blueprint()) {
        <bx-empty-state title="No blueprint open" hint="Pick a blueprint to see its parts list, files and notes." />
        <ul class="page-list">
          @for (link of links(); track link.blueprint) {
            <li>
              <a [routerLink]="['/b', link.blueprint]">{{ link.name }}</a>
            </li>
          }
        </ul>
      }
    }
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
    .page-errors {
      margin: 0 0 var(--bx-space-3);
      padding-inline-start: var(--bx-space-5);
      color: var(--bx-danger);
    }
    .page-notes {
      margin: 0;
      white-space: pre-wrap;
    }
    .page-list a {
      color: var(--bx-accent);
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
  protected readonly rows = signal<readonly PageRow[]>([]);
  protected readonly notes = signal('');
  protected readonly errors = signal<string[]>([]);
  protected readonly saving = signal(false);
  private readonly saved = signal(false);
  private readonly http = inject(HttpClient);
  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  private readonly changed = computed(() => {
    const page = this.page();
    return page !== null && (this.rows() !== page.rows || this.notes() !== page.notes);
  });
  protected readonly note = computed(() =>
    this.saving() ? 'Saving' : this.changed() ? 'Not saved yet' : this.saved() ? 'Saved' : '',
  );
  protected readonly detail = computed(() => {
    const page = this.page();
    if (!page) return '';
    return `${count(page.parts, 'part')}, ${count(page.files, 'file')}, saved ${WHEN.format(new Date(page.saved))}`;
  });
  protected readonly readRows = computed(() =>
    this.rows().map(({ part, quantity, supplier, link, owned }, i) => ({
      id: String(i),
      cells: { part, quantity: String(quantity ?? ''), supplier, link, owned: owned ? 'Yes' : 'No' },
    })),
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
  }

  private show(page: PageData): void {
    this.page.set(page);
    this.rows.set(page.rows);
    this.notes.set(page.notes);
  }

  protected save(): void {
    const page = this.page();
    if (!page || this.saving()) return;
    // A wrong link stays in its cell and never reaches the rows: saving now would keep the old one without a word.
    if (this.element.querySelector('bx-edit-table [aria-invalid="true"]')) {
      this.errors.set(['Correct the marked link, then save.']);
      return;
    }
    const body: PageSave = { version: page.version, base: page.base, notes: this.notes(), rows: [...this.rows()] };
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
      },
    });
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
    : ['Could not reach the blueprint service. Start it with npm run page, then reload.'];
}
