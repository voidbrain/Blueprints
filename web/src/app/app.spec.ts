import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { App } from './app';
import { routes } from './app.routes';

describe('App shell', () => {
  beforeEach(() =>
    TestBed.configureTestingModule({
      imports: [App],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter(routes)],
    }),
  );

  it('shows the product name and the blueprint page inside one main landmark', async () => {
    const fixture = TestBed.createComponent(App);
    await TestBed.inject(Router).navigateByUrl('/');
    await fixture.whenStable();
    const element: HTMLElement = fixture.nativeElement;
    expect(element.querySelector('header')?.textContent).toContain('Blueprints');
    expect(element.querySelectorAll('main').length).toBe(1);
    expect(element.querySelector('main h1')?.textContent).toBe('Blueprint');
    expect(element.querySelector('main bx-empty-state')).not.toBeNull();
  });

  it('tells the service at once and each minute that a visible page is in use, and says when it has stopped', async () => {
    vi.useFakeTimers();
    const visible = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('visible');
    try {
      const fixture = TestBed.createComponent(App);
      const http = TestBed.inject(HttpTestingController);
      const alert = () => (fixture.nativeElement as HTMLElement).querySelector('bx-alert')?.textContent;
      http.expectOne({ method: 'POST', url: '/app/ping' }).flush({});
      vi.advanceTimersByTime(60_000);
      http.expectOne({ method: 'POST', url: '/app/ping' }).flush({});

      visible.mockReturnValue('hidden');
      vi.advanceTimersByTime(300_000);
      http.expectNone('/app/ping');

      visible.mockReturnValue('visible');
      document.dispatchEvent(new Event('visibilitychange'));
      http.expectOne('/app/ping').error(new ProgressEvent('error'));
      fixture.detectChanges();
      expect(alert()).toContain('Blueprints has stopped');

      vi.advanceTimersByTime(60_000);
      http.expectOne('/app/ping').flush({});
      fixture.detectChanges();
      expect(alert()).toBeUndefined();

      fixture.destroy();
      vi.advanceTimersByTime(60_000);
      http.expectNone('/app/ping');
    } finally {
      visible.mockRestore();
      vi.useRealTimers();
    }
  });

  it('sends an unknown path to the blueprint page', async () => {
    const fixture = TestBed.createComponent(App);
    const router = TestBed.inject(Router);
    await router.navigateByUrl('/no-such-page');
    await fixture.whenStable();
    expect(router.url).toBe('/');
  });
});
