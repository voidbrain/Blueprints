import type { CanDeactivateFn, Routes } from '@angular/router';
import { BlueprintPage } from './blueprint-page';

// Leaving with unsaved edits asks first (Back, a link); the browser asks when the tab closes or reloads.
const askToLeave: CanDeactivateFn<BlueprintPage> = (page) => page.leave();

// Main routes; the axe pass (web/e2e/axe.test.mjs) scans each one, so a new main page is added there too.
export const routes: Routes = [
  { path: '', component: BlueprintPage, title: 'Blueprint' },
  { path: 'b/:blueprint', component: BlueprintPage, title: 'Blueprint', canDeactivate: [askToLeave] },
  { path: '**', redirectTo: '' },
];
