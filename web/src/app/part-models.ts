import { HttpClient, type HttpErrorResponse } from '@angular/common/http';
import { Component, inject, input, signal } from '@angular/core';
import { BxButton } from '@voidbrain/bricks/components';
import { BxModelViewer } from '@voidbrain/bricks/model-viewer';
import type { Subscription } from 'rxjs';
import type { PageModel } from '../../../src/page-types';

type ModelFile = PageModel['files'][number];

// A version's printed parts in 3D (F-031-T02), one open at a time. The viewer and the file load when a part is opened.
@Component({
  selector: 'bp-part-models',
  imports: [BxButton, BxModelViewer],
  template: `
    @if (unreadable()) {
      <p class="models-quiet">{{ unreadable() }}</p>
    }
    <ul>
      @for (model of models(); track model.part) {
        <li>
          <div class="models-part">
            <span>
              {{ model.name }} <span class="models-quiet">{{ model.part }}</span>
            </span>
            @for (file of model.files; track file.src) {
              <bx-button
                size="sm"
                [ariaLabel]="(isOpen(model, file) ? 'Close ' : 'Show in 3D: ') + model.name + ', ' + file.name"
                [expanded]="isOpen(model, file)"
                (pressed)="toggle(model, file)"
              >
                {{ isOpen(model, file) ? 'Close' : model.files.length > 1 ? file.name : 'Show in 3D' }}
              </bx-button>
            }
          </div>
          @if (model.problem) {
            <p class="models-quiet">{{ model.problem }}</p>
          }
          @if (open(); as opened) {
            @if (opened.part === model.part) {
              @if (data(); as bytes) {
                @defer (on immediate) {
                  <bx-model-viewer [label]="model.name + ' in 3D'" [fileName]="opened.file.name" [data]="bytes" />
                } @loading {
                  <p class="models-quiet">Opening {{ opened.file.name }}</p>
                } @error {
                  <p class="models-problem" role="alert">The 3D viewer did not load. Reload the page, then try again.</p>
                }
              } @else if (problem()) {
                <p class="models-problem" role="alert">{{ problem() }}</p>
              } @else {
                <p class="models-quiet" role="status">Opening {{ opened.file.name }}</p>
              }
            }
          }
        </li>
      }
    </ul>
  `,
  styles: `
    ul {
      display: grid;
      gap: var(--bx-space-3);
      margin: 0;
      padding: 0;
      list-style: none;
    }
    .models-part {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--bx-space-2);
    }
    .models-part > :first-child {
      flex: 1 1 12rem;
      min-inline-size: 0;
      overflow-wrap: anywhere;
    }
    .models-quiet {
      margin: var(--bx-space-1) 0 0;
      color: var(--bx-text-muted);
      font-size: var(--bx-font-size-sm);
    }
    .models-problem {
      margin: var(--bx-space-1) 0 0;
      color: var(--bx-danger);
    }
    /* Room above and below on a phone, where a finger on the model turns it instead of scrolling. */
    bx-model-viewer {
      block-size: min(28rem, 60vh);
      margin-block-start: var(--bx-space-2);
    }
  `,
})
export class PartModels {
  readonly models = input.required<readonly PageModel[]>();
  /** Why none of their files can be shown. */
  readonly unreadable = input<string>();

  protected readonly open = signal<{ part: string; file: ModelFile } | null>(null);
  protected readonly data = signal<ArrayBuffer | null>(null);
  protected readonly problem = signal('');
  private request: Subscription | undefined;
  private readonly http = inject(HttpClient);

  protected isOpen(model: PageModel, file: ModelFile): boolean {
    const open = this.open();
    return open?.part === model.part && open.file.src === file.src;
  }

  protected toggle(model: PageModel, file: ModelFile): void {
    const close = this.isOpen(model, file);
    this.request?.unsubscribe();
    this.data.set(null);
    this.problem.set('');
    this.open.set(close ? null : { part: model.part, file });
    if (close) return;
    this.request = this.http.get(file.src, { responseType: 'arraybuffer' }).subscribe({
      next: (data) => this.data.set(data),
      error: (e: HttpErrorResponse) => this.problem.set(reason(e, file.name)),
    });
  }
}

/** The service's own words, which come as bytes like the file would; else that it did not answer. */
function reason(e: HttpErrorResponse, name: string): string {
  try {
    const { error } = JSON.parse(new TextDecoder().decode(e.error as ArrayBuffer)) as { error?: unknown };
    if (typeof error === 'string') return error;
  } catch {
    // no words from the service
  }
  return `Could not open ${name}: the blueprint service did not answer.`;
}
