import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideArrowRight } from '@lucide/angular';

/** Home hero: heading, two calls to action and a mosaic of real fashion photographs. */
@Component({
  selector: 'app-hero-banner',
  imports: [RouterLink, LucideArrowRight],
  templateUrl: './hero-banner.component.html',
  host: { class: 'block' },
})
export class HeroBannerComponent {
  protected readonly photos = [
    { src: '/assets/images/fashion/saree.webp', alt: 'Woman wearing a crimson silk saree with gold zari', class: 'row-span-2' },
    { src: '/assets/images/fashion/gown.webp', alt: 'Woman wearing a red satin evening gown', class: 'row-span-2 mt-8' },
    { src: '/assets/images/fashion/kurta-set.webp', alt: 'Woman wearing a blue embroidered kurta set', class: 'row-span-2 hidden sm:block' },
  ];
}
