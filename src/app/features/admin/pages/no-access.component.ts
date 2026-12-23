import { Component } from '@angular/core';

@Component({
  selector: 'app-no-access',
  template: `<section class="admin-card"><h1 class="text-xl font-bold">No access</h1><p class="mt-1 text-sm text-muted">Your role has no permission for any admin page. Ask a Super Admin to update it.</p></section>`,
})
export class NoAccessComponent {}
