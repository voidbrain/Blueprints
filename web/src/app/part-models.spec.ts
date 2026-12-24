import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import type { PageModel } from '../../../src/page-types';
import { PartModels } from './part-models';

const MODELS: PageModel[] = [
  { part: 'arm@1', name: 'Arm', files: [{ name: 'arm.stl', src: '/models/a' }] },
  {
    part: 'lid@2',
    name: 'Lid',
    files: [
      { name: 'lid-top.stl', src: '/models/b' },
      { name: 'lid-rim.stl', src: '/models/c' },
    ],
    problem: 'lid-pin.stl is not in the files folder.',
  },
  { part: 'foot@1', name: 'Foot', files: [], problem: 'No 3D file is stored for this part.' },
];

describe('PartModels', () => {
  let http: HttpTestingController;
  let element: HTMLElement;
  beforeEach(async () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(PartModels);
    fixture.componentRef.setInput('models', MODELS);
    element = fixture.nativeElement;
    await fixture.whenStable();
  });
  // Nothing loads that nobody opened.
  afterEach(() => http.verify());
  const press = (name: string) => {
    element.querySelector<HTMLButtonElement>(`[aria-label="${name}"]`)!.click();
    TestBed.tick();
  };
  // An ArrayBuffer of this DOM, which the test client asks for.
  const bytes = (text: string) => {
    const encoded = new TextEncoder().encode(text);
    const buffer = new ArrayBuffer(encoded.length);
    new Uint8Array(buffer).set(encoded);
    return buffer;
  };

  it('names every printed part and says which files are missing', () => {
    const items = [...element.querySelectorAll('li')].map((li) => ({
      name: li.querySelector('span')?.textContent?.trim().replace(/\s+/g, ' '),
      buttons: [...li.querySelectorAll('button')].map((button) => button.textContent?.trim()),
      problem: li.querySelector('p')?.textContent,
    }));
    expect(items).toEqual([
      { name: 'Arm arm@1', buttons: ['Show in 3D'], problem: undefined },
      { name: 'Lid lid@2', buttons: ['lid-top.stl', 'lid-rim.stl'], problem: MODELS[1]!.problem },
      { name: 'Foot foot@1', buttons: [], problem: MODELS[2]!.problem },
    ]);
    expect(element.querySelector('bx-model-viewer')).toBeNull();
  });

  it('opens one part at a time and closes it again', () => {
    press('Show in 3D: Arm, arm.stl');
    const first = http.expectOne('/models/a');
    expect(element.textContent).toContain('Opening arm.stl');
    press('Show in 3D: Lid, lid-rim.stl');
    expect(first.cancelled).toBe(true);
    http.expectOne('/models/c').flush(bytes('solid'));
    TestBed.tick();
    expect(element.querySelectorAll('[aria-expanded="true"]').length).toBe(1);
    press('Close Lid, lid-rim.stl');
    expect(element.querySelector('[aria-expanded="true"]')).toBeNull();
    expect(element.textContent).not.toContain('Opening');
  });

  it('says once why no part can be shown', async () => {
    const fixture = TestBed.createComponent(PartModels);
    fixture.componentRef.setInput('models', [{ part: 'arm@1', name: 'Arm', files: [] }]);
    fixture.componentRef.setInput('unreadable', 'The files folder cannot be read.');
    await fixture.whenStable();
    const all: HTMLElement = fixture.nativeElement;
    expect([...all.querySelectorAll('p')].map((p) => p.textContent)).toEqual(['The files folder cannot be read.']);
  });

  it("says the service's own words about a damaged file, and when it does not answer", () => {
    press('Show in 3D: Arm, arm.stl');
    http
      .expectOne('/models/a')
      .flush(bytes('{"error":"arm.stl is damaged."}'), { status: 409, statusText: 'Conflict' });
    TestBed.tick();
    expect(element.querySelector('[role="alert"]')?.textContent).toBe('arm.stl is damaged.');
    press('Close Arm, arm.stl');
    press('Show in 3D: Arm, arm.stl');
    http.expectOne('/models/a').error(new ProgressEvent('error'));
    TestBed.tick();
    expect(element.querySelector('[role="alert"]')?.textContent).toContain('did not answer');
  });
});
