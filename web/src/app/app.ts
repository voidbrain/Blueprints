import { HttpClient } from '@angular/common/http';
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { BxAlert } from '@voidbrain/bricks/components';

const MINUTE = 60_000;

// The page shell: the product name and the routed page in one main landmark. While its tab is visible it tells the
// service each minute that it is in use (F-028-T01), so an open page is not stopped as idle.
@Component({
  selector: 'bp-root',
  imports: [BxAlert, RouterOutlet],
  template: `
    <header class="shell-header">
      <p class="shell-name">Blueprints</p>
    </header>
    <main class="shell-main">
      @if (stopped()) {
        <bx-alert class="shell-alert" tone="warn" announce="polite">
          Blueprints has stopped. Start it again with <code>npm run app -- start</code> and go on here: what you typed is
          still on this page, so do not reload it.
        </bx-alert>
      }
      <router-outlet />
    </main>
  `,
  styles: `
    :host {
      display: block;
      min-height: 100vh;
    }
    .shell-header {
      padding: var(--bx-space-3) var(--bx-space-5);
      border-bottom: 1px solid var(--bx-border);
    }
    .shell-name {
      margin: 0;
      font-weight: var(--bx-font-weight-bold);
    }
    .shell-main {
      padding: var(--bx-space-5);
    }
    .shell-alert {
      margin-bottom: var(--bx-space-4);
    }
  `,
})
export class App {
  protected readonly stopped = signal(false);
  private readonly http = inject(HttpClient);

  constructor() {
    const ping = () => {
      if (document.visibilityState !== 'visible') return;
      this.http.post('/app/ping', {}).subscribe({
        next: () => this.stopped.set(false),
        error: () => this.stopped.set(true),
      });
    };
    ping();
    const timer = setInterval(ping, MINUTE);
    document.addEventListener('visibilitychange', ping);
    inject(DestroyRef).onDestroy(() => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', ping);
    });
  }
}
