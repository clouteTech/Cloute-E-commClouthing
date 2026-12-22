import { Component, input, model } from '@angular/core';
import { ACTIONS, MODULES } from '../data/admin.model';

@Component({
  selector: 'app-permission-matrix',
  template: `
    <div class="mb-3 flex flex-wrap items-start justify-between gap-3">
      <div>
        <h2 class="admin-card-title">Permission Management</h2>
        <p class="text-xs text-muted">Unchecked permissions are restricted.</p>
      </div>
      @if (!readonly()) {
        <div class="flex gap-2">
          <button type="button" class="btn-cancel" (click)="selectAll()">Select All</button>
          <button type="button" class="btn-cancel" (click)="selected.set([])">Clear All</button>
        </div>
      }
    </div>
    <div class="overflow-x-auto">
      <table class="admin-table min-w-[420px]">
        <thead><tr><th>Module</th>@for (action of actions; track action) { <th class="text-center">{{ action }}</th> }</tr></thead>
        <tbody>
          @for (module of modules; track module) {
            <tr>
              <th scope="row" class="border-b border-line !bg-transparent !text-[13px] !font-normal !text-ink">{{ module }}</th>
              @for (action of actions; track action) {
                <td class="text-center">
                  <input type="checkbox" class="size-4 accent-(--primary)" [attr.aria-label]="action + ' ' + module" [disabled]="readonly()" [checked]="selected().includes(module + ':' + action)" (change)="toggle(module + ':' + action)" />
                </td>
              }
            </tr>
          }
        </tbody>
      </table>
    </div>
  `,
  host: { class: 'admin-card block' },
})
export class PermissionMatrixComponent {
  readonly selected = model.required<string[]>();
  readonly readonly = input(false);

  protected readonly modules = MODULES;
  protected readonly actions = ACTIONS;

  protected toggle(key: string): void {
    this.selected.update((list) => (list.includes(key) ? list.filter((k) => k !== key) : [...list, key]));
  }

  protected selectAll(): void {
    this.selected.set(MODULES.flatMap((m) => ACTIONS.map((a) => `${m}:${a}`)));
  }
}
