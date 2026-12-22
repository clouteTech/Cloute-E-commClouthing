<<<<<<< HEAD
import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideArrowRight } from '@lucide/angular';

/** Home hero: heading, two calls to action and a mosaic of real fashion photographs. */
@Component({
  selector: 'app-hero-banner',
  imports: [RouterLink, LucideArrowRight],
=======
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideArrowRight, LucideChevronLeft, LucideChevronRight } from '@lucide/angular';

interface HeroSlide {
  src: string;
  alt: string;
  eyebrow: string;
  title: string;
  link: string;
  position: string;
  /** Puts the text on the right when the model stands on the left of the photo. */
  right: boolean;
}

const SLIDE_MS = 4500;

/** Home hero: heading, calls to action and an automatically moving slideshow of featured collections. */
@Component({
  selector: 'app-hero-banner',
  imports: [RouterLink, LucideArrowRight, LucideChevronLeft, LucideChevronRight],
>>>>>>> ace55ef7a90eb12cdc3c487b43bd454586f34502
  templateUrl: './hero-banner.component.html',
  host: { class: 'block' },
})
export class HeroBannerComponent {
<<<<<<< HEAD
  protected readonly photos = [
    { src: '/assets/images/fashion/saree.webp', alt: 'Woman wearing a crimson silk saree with gold zari', class: 'row-span-2' },
    { src: '/assets/images/fashion/gown.webp', alt: 'Woman wearing a red satin evening gown', class: 'row-span-2 mt-8' },
    { src: '/assets/images/fashion/kurta-set.webp', alt: 'Woman wearing a blue embroidered kurta set', class: 'row-span-2 hidden sm:block' },
  ];
=======
  protected readonly slides: readonly HeroSlide[] = [
    { src: '/assets/images/hero/kurta.webp', alt: 'Woman wearing a red embroidered kurta with a printed dupatta', eyebrow: 'Kurta Sets', title: 'Handcrafted Cotton Kurtas & Dupattas', link: '/shop/kurtas-sets', position: 'object-[60%_30%]', right: false },
    { src: '/assets/images/hero/bridal-jewellery.webp', alt: 'Gold bridal necklace, earrings, maang tikka and bangles with pearls and rubies on red velvet', eyebrow: 'Bridal Jewellery', title: 'Gold, Pearl & Ruby Bridal Sets', link: '/shop/jewellery', position: 'object-center', right: false },
    { src: '/assets/images/hero/blue-saree.webp', alt: 'Woman wearing a royal blue silk saree with a gold and red border', eyebrow: 'Silk Sarees', title: 'Royal Blue Silk Sarees', link: '/shop/sarees', position: 'object-[20%_30%]', right: true },
    { src: '/assets/images/hero/mermaid-gown.webp', alt: 'Woman in an embellished aqua ombre mermaid gown on a beach', eyebrow: 'Dresses & Gowns', title: 'Embellished Evening & Party Gowns', link: '/shop/dresses-gowns', position: 'object-top', right: false },
    { src: '/assets/images/hero/casual-outfit.webp', alt: 'Woman in a black shirt, jeans, belt and brown hat', eyebrow: 'Casual Outfits', title: 'Everyday Smart-Casual Looks', link: '/shop/casual-wear', position: 'object-top', right: false },
  ];
  protected readonly index = signal(0);
  private paused = false;
  private timer?: ReturnType<typeof setInterval>;

  constructor() {
    const reduce = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!reduce) this.start();
    inject(DestroyRef).onDestroy(() => clearInterval(this.timer));
  }

  protected go(i: number): void {
    this.index.set((i + this.slides.length) % this.slides.length);
    this.start(); // a manual change restarts the countdown
  }
  protected hold(on: boolean): void {
    this.paused = on;
  }

  private start(): void {
    clearInterval(this.timer);
    this.timer = setInterval(() => !this.paused && this.index.update((i) => (i + 1) % this.slides.length), SLIDE_MS);
  }
>>>>>>> ace55ef7a90eb12cdc3c487b43bd454586f34502
}
