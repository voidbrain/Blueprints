import { Component, computed, input, linkedSignal, model, output } from '@angular/core';
import { BxButton, BxDialog } from '@voidbrain/bricks/components';
import type { PagePicture } from '../../../src/page-types';

const SWIPE_PX = 48;
const SWIPE_RATIO = 1.5;

// A blueprint's pictures viewed large in a dialog (F-031-T06), stepping in order around both ends by button, arrow
// keys or touch swipe. Pictures that could not be shown are skipped; if the open one fails, it moves on or closes.
@Component({
  selector: 'bp-picture-gallery',
  imports: [BxButton, BxDialog],
  host: {
    '(document:keydown)': 'onKey($event)',
    '(document:pointerup)': 'swipeEnd($event)',
    '(document:pointercancel)': 'swipeCancel($event)',
  },
  template: `
    <bx-dialog class="page-large" [dismissible]="true" [heading]="active()?.text ?? ''" [(open)]="open">
      @if (active(); as current) {
        <figure class="gallery-figure">
          <img
            class="gallery-picture"
            [src]="current.src"
            [alt]="current.text"
            (error)="onError(current)"
            (pointerdown)="swipeStart($event)"
            (pointerup)="swipeEnd($event)"
            (pointercancel)="swipeCancel($event)"
          />
          <figcaption class="gallery-caption" aria-live="polite" aria-atomic="true">
            <span>{{ current.text }}</span>&ngsp;<span class="gallery-count">{{ position() }}</span>
          </figcaption>
        </figure>
      }
      @if (shown().length > 1) {
        <ng-container bx-dialog-actions>
          <bx-button (pressed)="step(-1)">Previous picture</bx-button>
          <bx-button (pressed)="step(1)">Next picture</bx-button>
        </ng-container>
      }
      <bx-button bx-dialog-actions (pressed)="close()">Close</bx-button>
    </bx-dialog>
  `,
  styles: `
    .page-large {
      --bx-dialog-width: 72rem;
    }
    .gallery-figure {
      display: grid;
      gap: var(--bx-space-2);
      margin: 0;
    }
    .gallery-picture {
      display: block;
      inline-size: 100%;
      block-size: min(38rem, 60vh);
      object-fit: contain;
      touch-action: pan-y pinch-zoom;
    }
    .gallery-caption {
      display: flex;
      flex-wrap: wrap;
      align-items: baseline;
      justify-content: space-between;
      gap: var(--bx-space-2);
      overflow-wrap: anywhere;
    }
    .gallery-count {
      color: var(--bx-text-muted);
      font-size: var(--bx-font-size-sm);
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
    }
  `,
})
export class PictureGallery {
  readonly pictures = input.required<readonly PagePicture[]>();
  /** Addresses of pictures the browser could not show. */
  readonly failed = input<ReadonlySet<string>>(new Set());
  readonly picture = model<PagePicture | null>(null);
  readonly open = model(false);
  /** Emits the address of a picture that failed to load while shown large. */
  readonly pictureFailed = output<string>();

  private readonly unavailable = linkedSignal(() => new Set(this.failed()));
  protected readonly shown = computed(() => this.pictures().filter((p) => !this.unavailable().has(p.src)));
  protected readonly index = computed(() => {
    const current = this.picture();
    return current ? this.shown().findIndex((p) => p.src === current.src) : -1;
  });
  protected readonly active = computed(() => {
    const at = this.index();
    return at >= 0 ? this.shown()[at]! : null;
  });
  protected readonly position = computed(() => {
    const at = this.index();
    return at >= 0 ? `${at + 1} of ${this.shown().length}` : '';
  });

  private swipe: { id: number; x: number; y: number } | null = null;
  private readonly touches = new Set<number>();

  protected step(delta: -1 | 1): void {
    const list = this.shown();
    const at = this.index();
    if (list.length < 2 || at < 0) return;
    this.picture.set(list[(at + delta + list.length) % list.length]!);
  }

  protected close(): void {
    this.open.set(false);
  }

  protected onKey(event: KeyboardEvent): void {
    if (!this.open() || this.shown().length < 2 || event.defaultPrevented) return;
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    this.step(event.key === 'ArrowRight' ? 1 : -1);
  }

  protected onError(broken: PagePicture): void {
    if (!this.open()) return;
    const at = this.index();
    this.unavailable.update((set) => new Set(set).add(broken.src));
    this.pictureFailed.emit(broken.src);
    const rest = this.shown();
    if (rest.length === 0) {
      this.picture.set(null);
      this.open.set(false);
      return;
    }
    this.picture.set(rest[(at < 0 ? 0 : at) % rest.length]!);
  }

  protected swipeStart(event: PointerEvent): void {
    if (event.pointerType !== 'touch' || !this.open() || this.shown().length < 2) return;
    this.touches.add(event.pointerId);
    // A second finger means pinch-zoom, not a swipe.
    this.swipe = this.touches.size === 1 ? { id: event.pointerId, x: event.clientX, y: event.clientY } : null;
  }

  protected swipeEnd(event: PointerEvent): void {
    if (event.pointerType !== 'touch') return;
    this.touches.delete(event.pointerId);
    const start = this.swipe;
    if (!start || start.id !== event.pointerId) return;
    this.swipe = null;
    if (!this.open() || this.shown().length < 2) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (Math.abs(dx) < SWIPE_PX || Math.abs(dx) < Math.abs(dy) * SWIPE_RATIO) return;
    this.step(dx < 0 ? 1 : -1);
  }

  protected swipeCancel(event: PointerEvent): void {
    if (event.pointerType !== 'touch') return;
    this.touches.delete(event.pointerId);
    if (this.swipe?.id === event.pointerId) this.swipe = null;
  }
}
