import { TestBed } from '@angular/core/testing';
import type { PagePicture } from '../../../src/page-types';
import { PictureGallery } from './picture-gallery';

const PICTURES: PagePicture[] = [
  { src: '/api/blueprints/trail-rover/2/images/front.png', text: 'The front' },
  { src: '/api/blueprints/trail-rover/2/images/side.png', text: 'The side' },
  { src: '/api/blueprints/trail-rover/2/images/top.png', text: 'The top' },
];

function mockDialogs(element: HTMLElement): void {
  for (const dialog of element.querySelectorAll('dialog')) {
    dialog.showModal = () => dialog.setAttribute('open', '');
    dialog.close = () => {
      if (!dialog.hasAttribute('open')) return;
      dialog.removeAttribute('open');
      dialog.dispatchEvent(new Event('close'));
    };
  }
}

function pointer(type: string, clientX: number, clientY: number, pointerType = 'touch', pointerId = 1): MouseEvent {
  return Object.assign(new MouseEvent(type, { bubbles: true, clientX, clientY }), { pointerType, pointerId });
}

function swipe(
  target: HTMLElement,
  from: [number, number],
  to: [number, number],
  pointerType = 'touch',
  pointerId = 1,
): void {
  target.dispatchEvent(pointer('pointerdown', from[0], from[1], pointerType, pointerId));
  target.dispatchEvent(pointer('pointerup', to[0], to[1], pointerType, pointerId));
}

describe('PictureGallery', () => {
  async function setup(
    pictures: readonly PagePicture[] = PICTURES,
    at: PagePicture | null = PICTURES[1]!,
    failed: ReadonlySet<string> = new Set(),
    open = true,
  ) {
    const fixture = TestBed.createComponent(PictureGallery);
    fixture.componentRef.setInput('pictures', pictures);
    fixture.componentRef.setInput('failed', failed);
    await fixture.whenStable();
    const element: HTMLElement = fixture.nativeElement;
    mockDialogs(element);
    if (at) fixture.componentRef.setInput('picture', at);
    if (open) fixture.componentRef.setInput('open', true);
    await fixture.whenStable();
    return { fixture, element };
  }

  const buttons = (element: HTMLElement) =>
    [...element.querySelectorAll('button')].map((b) => b.textContent?.trim() ?? '');
  const button = (element: HTMLElement, name: string) =>
    [...element.querySelectorAll('button')].find((b) => b.textContent?.trim() === name);
  const live = (element: HTMLElement) =>
    element.querySelector('[aria-live="polite"]')?.textContent?.replace(/\s+/g, ' ').trim();
  const shown = (element: HTMLElement) => element.querySelector('img')?.getAttribute('src');

  it('steps through pictures in order, wraps at both ends, announces position and keeps focus', async () => {
    const { fixture, element } = await setup();
    expect(shown(element)).toBe(PICTURES[1]!.src);
    expect(live(element)).toBe('The side 2 of 3');
    expect(buttons(element)).toEqual(['Previous picture', 'Next picture', 'Close']);

    const next = button(element, 'Next picture')!;
    next.focus();
    next.click();
    await fixture.whenStable();
    expect(shown(element)).toBe(PICTURES[2]!.src);
    expect(live(element)).toBe('The top 3 of 3');
    expect(document.activeElement).toBe(next);

    next.click();
    await fixture.whenStable();
    expect(shown(element)).toBe(PICTURES[0]!.src);
    expect(live(element)).toBe('The front 1 of 3');
    expect(document.activeElement).toBe(next);

    const prev = button(element, 'Previous picture')!;
    prev.focus();
    prev.click();
    await fixture.whenStable();
    expect(shown(element)).toBe(PICTURES[2]!.src);
    expect(live(element)).toBe('The top 3 of 3');
    expect(document.activeElement).toBe(prev);

    button(element, 'Close')!.click();
    await fixture.whenStable();
    expect(fixture.componentInstance.open()).toBe(false);
    expect(element.querySelector('dialog[open]')).toBeNull();
  });

  it('uses ArrowLeft and ArrowRight only while open and without modifier keys', async () => {
    const { fixture, element } = await setup();
    const press = (key: string, mods: Partial<KeyboardEventInit> = {}) => {
      const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...mods });
      document.dispatchEvent(event);
      return event;
    };

    expect(press('ArrowRight').defaultPrevented).toBe(true);
    await fixture.whenStable();
    expect(shown(element)).toBe(PICTURES[2]!.src);

    expect(press('ArrowRight').defaultPrevented).toBe(true);
    await fixture.whenStable();
    expect(shown(element)).toBe(PICTURES[0]!.src);

    expect(press('ArrowLeft').defaultPrevented).toBe(true);
    await fixture.whenStable();
    expect(shown(element)).toBe(PICTURES[2]!.src);

    for (const mods of [{ altKey: true }, { ctrlKey: true }, { metaKey: true }, { shiftKey: true }]) {
      expect(press('ArrowLeft', mods).defaultPrevented).toBe(false);
      await fixture.whenStable();
      expect(shown(element)).toBe(PICTURES[2]!.src);
    }

    button(element, 'Close')!.click();
    await fixture.whenStable();
    expect(press('ArrowLeft').defaultPrevented).toBe(false);
    expect(press('ArrowRight').defaultPrevented).toBe(false);
    await fixture.whenStable();
    expect(shown(element)).toBe(PICTURES[2]!.src);
  });

  it('steps on horizontal touch swipes only, ignoring short, diagonal, mouse and multi-touch drags', async () => {
    const { fixture, element } = await setup();
    const img = element.querySelector<HTMLImageElement>('img')!;

    swipe(img, [200, 100], [152, 100]);
    await fixture.whenStable();
    expect(shown(element)).toBe(PICTURES[2]!.src);

    swipe(img, [100, 100], [148, 100]);
    await fixture.whenStable();
    expect(shown(element)).toBe(PICTURES[1]!.src);

    // Too short, too vertical, mouse, pen or cancelled: stay put.
    swipe(img, [200, 100], [153, 100]);
    swipe(img, [200, 100], [140, 150]);
    swipe(img, [200, 100], [100, 100], 'mouse');
    swipe(img, [200, 100], [100, 100], 'pen');
    img.dispatchEvent(pointer('pointerdown', 200, 100));
    img.dispatchEvent(pointer('pointercancel', 100, 100));
    img.dispatchEvent(pointer('pointerup', 100, 100));
    // Pinch-zoom (second touch arrives before first ends): stay put.
    img.dispatchEvent(pointer('pointerdown', 200, 100, 'touch', 1));
    img.dispatchEvent(pointer('pointerdown', 220, 100, 'touch', 2));
    img.dispatchEvent(pointer('pointerup', 100, 100, 'touch', 1));
    img.dispatchEvent(pointer('pointerup', 120, 100, 'touch', 2));
    await fixture.whenStable();
    expect(shown(element)).toBe(PICTURES[1]!.src);

    // A single-finger swipe still works after a multi-touch gesture.
    swipe(img, [200, 100], [100, 105]);
    await fixture.whenStable();
    expect(shown(element)).toBe(PICTURES[2]!.src);
  });

  it('skips failed pictures, advances when the open one fails, and closes when none is left', async () => {
    const { fixture, element } = await setup(PICTURES, PICTURES[0]!, new Set([PICTURES[1]!.src]));
    const broken: string[] = [];
    fixture.componentInstance.pictureFailed.subscribe((src) => broken.push(src));

    expect(live(element)).toBe('The front 1 of 2');
    button(element, 'Next picture')!.click();
    await fixture.whenStable();
    expect(shown(element)).toBe(PICTURES[2]!.src);
    expect(live(element)).toBe('The top 2 of 2');

    // The last remaining picture after front fails while open: wraps to front and hides navigation buttons.
    element.querySelector('img')!.dispatchEvent(new Event('error'));
    await fixture.whenStable();
    expect(broken).toEqual([PICTURES[2]!.src]);
    expect(shown(element)).toBe(PICTURES[0]!.src);
    expect(live(element)).toBe('The front 1 of 1');
    expect(buttons(element)).toEqual(['Close']);

    // When the final picture fails too, the dialog closes.
    element.querySelector('img')!.dispatchEvent(new Event('error'));
    await fixture.whenStable();
    expect(broken).toEqual([PICTURES[2]!.src, PICTURES[0]!.src]);
    expect(fixture.componentInstance.open()).toBe(false);
    expect(element.querySelector('dialog[open]')).toBeNull();
  });

  it('shows no navigation buttons and ignores keys and swipes for a single picture', async () => {
    const { fixture, element } = await setup([PICTURES[0]!], PICTURES[0]!);
    expect(buttons(element)).toEqual(['Close']);
    expect(live(element)).toBe('The front 1 of 1');

    const event = new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true });
    document.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(false);
    swipe(element.querySelector<HTMLImageElement>('img')!, [200, 100], [100, 100]);
    await fixture.whenStable();
    expect(shown(element)).toBe(PICTURES[0]!.src);
  });
});
