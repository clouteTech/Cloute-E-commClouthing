import { Component, input, model } from '@angular/core';
import { ACTIONS, ALL_PERMISSIONS, Action, EXTRA_PERMISSIONS, MODULES } from '../../../core/accounts/account.model';

@Component({
  selector: 'app-permission-matrix',
  template: `
    <div class="mb-3 flex flex-wrap items-start justify-between gap-3">
      <div>
        <h2 class="admin-card-title">Permission Management</h2>
        <p class="text-xs text-muted">Unchecked permissions are restricted. Create, Edit and Delete include View.</p>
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
        <thead><tr><th>Admin Module</th>@for (action of actions; track action) { <th class="text-center capitalize">{{ action }}</th> }</tr></thead>
        <tbody>
          @for (module of modules; track module.key) {
            <tr>
              <th scope="row" class="border-b border-line !bg-transparent !text-[13px] !font-normal !text-ink">{{ module.label }}</th>
              @for (action of actions; track action) {
                <td class="text-center">
                  @if (module.actions.includes(action)) {
                    <input type="checkbox" class="size-4 accent-(--primary)" [attr.aria-label]="action + ' ' + module.label" [disabled]="readonly()" [checked]="selected().includes(module.key + ':' + action)" (change)="toggleCell(module.key, action)" />
                  } @else { <span class="text-muted">–</span> }
                </td>
              }
            </tr>
          }
        </tbody>
      </table>
    </div>
    <fieldset class="mt-4" [disabled]="readonly()">
      <legend class="form-label">Additional permissions</legend>
      <div class="mt-1 grid gap-2 sm:grid-cols-3">
        @for (extra of extras; track extra.key) {
          <label class="flex items-center gap-2 text-[13px]"><input type="checkbox" class="size-4 accent-(--primary)" [checked]="selected().includes(extra.key)" (change)="toggle(extra.key)" />{{ extra.label }}</label>
        }
      </div>
    </fieldset>
  `,
  host: { class: 'admin-card block' },
})
export class PermissionMatrixComponent {
  readonly selected = model.required<string[]>();
  readonly readonly = input(false);

  protected readonly modules = MODULES;
  protected readonly actions = ACTIONS;
  protected readonly extras = EXTRA_PERMISSIONS;

  protected toggle(key: string): void {
    this.selected.update((list) => (list.includes(key) ? list.filter((k) => k !== key) : [...list, key]));
  }

  protected toggleCell(module: string, action: Action): void {
    const key = `${module}:${action}`;
    const view = `${module}:view`;
    this.selected.update((list) => {
      if (list.includes(key)) return list.filter((k) => (action === 'view' ? !k.startsWith(`${module}:`) : k !== key));
      return [...new Set([...list, key, view])];
    });
  }

  protected selectAll(): void {
    this.selected.set([...ALL_PERMISSIONS]);
  }
}
