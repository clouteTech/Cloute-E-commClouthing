import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideArrowRight } from '@lucide/angular';
import { Category } from '../../../core/models/category.model';

<<<<<<< HEAD
/** Circular photo card for a category: photograph, name, short description and a View Collection link. */
=======
/** Circular photo card for a category: photograph, name, short description and a Shop Now link. */
>>>>>>> ace55ef7a90eb12cdc3c487b43bd454586f34502
@Component({
  selector: 'app-category-card',
  imports: [RouterLink, LucideArrowRight],
  host: { class: 'block h-full' },
  template: `
    @let item = category();
<<<<<<< HEAD
    <a [routerLink]="['/collections', item.id]" class="group flex h-full flex-col items-center text-center" [attr.data-testid]="'category-' + item.id">
=======
    <a [routerLink]="['/shop', item.id]" class="group flex h-full flex-col items-center text-center" [attr.data-testid]="'category-' + item.id">
>>>>>>> ace55ef7a90eb12cdc3c487b43bd454586f34502
      <span class="block aspect-square w-full max-w-[210px] overflow-hidden rounded-full border-4 border-white bg-section shadow-[0_8px_24px_rgba(31,26,28,0.15)] transition duration-300 group-hover:-translate-y-1 group-hover:shadow-[0_14px_30px_rgba(31,26,28,0.22)]">
        <img [src]="item.image" [alt]="item.name" loading="lazy" class="size-full rounded-full object-cover transition duration-500 group-hover:scale-110" [style.object-position]="item.id === 'jewellery' ? 'center' : 'center 15%'" />
      </span>
      <span class="mt-4 font-display text-lg font-bold leading-tight">{{ item.name }}</span>
      <span class="mt-1 grow text-sm text-muted">{{ item.description }}</span>
<<<<<<< HEAD
      <span class="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-primary">View Collection <svg lucideArrowRight [size]="16" class="transition group-hover:translate-x-1"></svg></span>
=======
      <span class="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-primary">Shop Now <svg lucideArrowRight [size]="16" class="transition group-hover:translate-x-1"></svg></span>
>>>>>>> ace55ef7a90eb12cdc3c487b43bd454586f34502
    </a>
  `,
})
export class CategoryCardComponent {
  readonly category = input.required<Category>();
}
