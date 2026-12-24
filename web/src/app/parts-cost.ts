import { Component, computed, input } from '@angular/core';
import { BxStat } from '@voidbrain/bricks/components';
import { costOf, type CostRow } from '../../../src/costs';

// What the bought parts cost (F-031-T03), from the rows as they stand in the table: two totals for each currency, and
// in words what the totals leave out and which prices are not sure.
@Component({
  selector: 'bp-parts-cost',
  imports: [BxStat],
  template: `
    @for (total of cost().totals; track total.currency) {
      <div class="cost-totals">
        <bx-stat label="All bought parts" [value]="money(total.all, total.currency)" />
        <bx-stat label="Still to buy" [value]="money(total.toBuy, total.currency)" />
      </div>
    }
    <ul>
      @for (line of lines(); track line) {
        <li>{{ line }}</li>
      }
    </ul>
  `,
  styles: `
    :host {
      display: grid;
      gap: var(--bx-space-2);
      margin-block-end: var(--bx-space-3);
    }
    .cost-totals {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 14rem));
      gap: var(--bx-space-2);
    }
    ul {
      margin: 0;
      padding: 0;
      list-style: none;
      color: var(--bx-text-muted);
      font-size: var(--bx-font-size-sm);
    }
  `,
})
export class PartsCost {
  /** The bought rows of the list. */
  readonly rows = input.required<CostRow[]>();
  /** Whether the list has printed parts, which have no price. */
  readonly printed = input(false);

  protected readonly cost = computed(() => costOf(this.rows(), new Date()));
  protected readonly lines = computed(() => {
    const { totals, withoutPrice, guesses, olderThan90Days, inFpvBuddy } = this.cost();
    const n = withoutPrice.length;
    const some = totals.length > 0;
    return [
      !some && n > 0 && 'No prices yet.',
      totals.length > 1 && 'Each currency has its own totals: they are not added up.',
      some &&
        n > 0 &&
        `${n} ${n === 1 ? 'part has' : 'parts have'} no price and ${n === 1 ? 'is' : 'are'} not in the totals.`,
      guesses.length > 0 && `A guess, not checked: ${guesses.join(', ')}.`,
      olderThan90Days.length > 0 && `Price older than 90 days: ${olderThan90Days.join(', ')}.`,
      inFpvBuddy.length > 0 && `Not in the totals, because their price belongs in FPVBuddy: ${inFpvBuddy.join(', ')}.`,
      some && this.printed() && 'Printed parts are not counted.',
    ].filter((line) => line !== false);
  });

  protected money(amount: number, currency: string): string {
    return new Intl.NumberFormat('en-GB', { style: 'currency', currency }).format(amount);
  }
}
