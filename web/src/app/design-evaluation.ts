import { Component, input } from '@angular/core';
import type { PageEvaluation } from '../../../src/page-types';

// What is known about whether a version works (F-031-T04), as its designer wrote it. Measured and assumed are told
// apart by their headings, never by colour alone.
@Component({
  selector: 'bp-design-evaluation',
  template: `
    @let known = evaluation();
    <p class="evaluation-verdict">{{ known.verdict }}</p>
    <div class="evaluation-lists">
      @for (list of lists; track list.key) {
        <section>
          <h3>{{ list.heading }}</h3>
          @if (known[list.key].length) {
            <ul>
              @for (line of known[list.key]; track $index) {
                <li>{{ line }}</li>
              }
            </ul>
          } @else {
            <p>{{ list.none }}</p>
          }
        </section>
      }
      <section>
        <h3>Next test</h3>
        @if (known.next; as next) {
          <p>{{ next.test }}</p>
          <p>Passes when: {{ next.pass }}</p>
        } @else {
          <p>No next test is written down.</p>
        }
      </section>
    </div>
  `,
  styles: `
    .evaluation-verdict {
      margin: 0 0 var(--bx-space-4);
      font-size: var(--bx-font-size-lg);
    }
    .evaluation-lists {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(18rem, 100%), 1fr));
      gap: var(--bx-space-4);
    }
    h3 {
      margin: 0 0 var(--bx-space-1);
      font-size: var(--bx-font-size-md);
    }
    p,
    ul {
      margin: 0;
      overflow-wrap: anywhere;
    }
    ul {
      padding-inline-start: var(--bx-space-5);
    }
  `,
})
export class DesignEvaluation {
  readonly evaluation = input.required<PageEvaluation>();

  protected readonly lists = [
    { key: 'measured', heading: 'Measured', none: 'Nothing has been measured yet.' },
    { key: 'assumed', heading: 'Only assumed, not measured', none: 'Nothing is only assumed.' },
    { key: 'stops', heading: 'What would stop it', none: 'Nothing is known that would stop it.' },
  ] as const;
}
