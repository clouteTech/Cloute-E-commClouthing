import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideArrowRight } from '@lucide/angular';
import { Category } from '../../../core/models/category.model';

/** Circular photo card for a category: photograph, name, short description and a View Collection link. */
@Component({
  selector: 'app-category-card',
  imports: [RouterLink, LucideArrowRight],
  host: { class: 'block h-full' },
  template: `
    @let item = category();
    <a [routerLink]="['/collections', item.id]" class="group flex h-full flex-col items-center text-center" [attr.data-testid]="'category-' + item.id">
      <!-- Outer circle: lift and shadow. Inner circle: clip-path, which (unlike overflow + border-radius) still clips while the photo is zooming. -->
      <span class="block aspect-square w-full max-w-[210px] rounded-full shadow-[0_8px_24px_rgba(31,26,28,0.15)] transition duration-300 group-hover:-translate-y-1 group-hover:shadow-[0_14px_30px_rgba(31,26,28,0.22)]">
        <span class="relative block size-full overflow-hidden rounded-full border-4 border-white bg-section [clip-path:circle(50%)] [isolation:isolate]">
          <!-- Absolute, so a portrait photo cannot stretch the square into an oval: every circle is the same size. -->
          <img [src]="item.image" [alt]="item.name" loading="lazy" class="absolute inset-0 size-full object-cover transition duration-500 group-hover:scale-105" [class]="item.id === 'jewellery' ? 'object-center origin-center' : 'object-top origin-top'" />
        </span>
      </span>
      <span class="mt-4 font-display text-lg font-bold leading-tight">{{ item.name }}</span>
      <span class="mt-1 grow text-sm text-muted">{{ item.description }}</span>
      <span class="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-primary">View Collection <svg lucideArrowRight [size]="16" class="transition group-hover:translate-x-1"></svg></span>
    </a>
  `,
})
export class CategoryCardComponent {
  readonly category = input.required<Category>();
}
