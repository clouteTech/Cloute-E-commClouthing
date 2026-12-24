import { Component, DestroyRef, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideArrowRight, LucideChevronLeft, LucideChevronRight, LucidePause, LucidePlay } from '@lucide/angular';

interface HeroSlide {
  src: string;
  alt: string;
  eyebrow: string;
  title: string;
  link: string;
  position: string;
  /**
   * Mirrors the photo, so a model who stands on the left ends up on the right, clear of the text.
   * The text itself always sits in the same place on every slide.
   */
  mirror?: boolean;
}

const SLIDE_MS = 4500;

/** Home hero: heading, calls to action and an slideshow of featured collections that moves every few seconds until paused. */
@Component({
  selector: 'app-hero-banner',
  imports: [RouterLink, LucideArrowRight, LucideChevronLeft, LucideChevronRight, LucidePause, LucidePlay],
  templateUrl: './hero-banner.component.html',
  host: { class: 'block' },
})
export class HeroBannerComponent {
  protected readonly slides: readonly HeroSlide[] = [
    { src: '/assets/images/hero/kurta.webp', alt: 'Woman wearing a red embroidered kurta with a printed dupatta', eyebrow: 'Kurta Sets', title: 'Handcrafted Cotton Kurtas & Dupattas', link: '/collections/kurtas-sets', position: 'object-[60%_30%]' },
    { src: '/assets/images/hero/bridal-jewellery.webp', alt: 'Gold bridal necklace, earrings, maang tikka and bangles with pearls and rubies on red velvet', eyebrow: 'Bridal Jewellery', title: 'Gold, Pearl & Ruby Bridal Sets', link: '/collections/jewellery', position: 'object-center' },
    { src: '/assets/images/hero/blue-saree.webp', alt: 'Woman wearing a royal blue silk saree with a gold and red border', eyebrow: 'Silk Sarees', title: 'Royal Blue Silk Sarees', link: '/collections/sarees', position: 'object-[20%_30%]', mirror: true },
    { src: '/assets/images/hero/mermaid-gown.webp', alt: 'Woman in an embellished aqua ombre mermaid gown on a beach', eyebrow: 'Dresses & Gowns', title: 'Embellished Evening & Party Gowns', link: '/collections/dresses-gowns', position: 'object-top' },
    { src: '/assets/images/hero/casual-outfit.webp', alt: 'Woman in a black shirt, jeans, belt and brown hat', eyebrow: 'Casual Outfits', title: 'Everyday Smart-Casual Looks', link: '/collections/casual-wear', position: 'object-top' },
  ];
  protected readonly index = signal(0);
  /** Only the Pause button stops the slideshow. Hover and focus do not, so it keeps moving on its own. */
  protected readonly paused = signal(false);
  private timer?: ReturnType<typeof setInterval>;

  constructor() {
    this.start();
    inject(DestroyRef).onDestroy(() => clearInterval(this.timer));
  }

  protected go(i: number): void {
    this.index.set((i + this.slides.length) % this.slides.length);
    this.start(); // a manual change restarts the countdown
  }
  /** The slight zoom on the visible slide, kept mirrored for a mirrored photo. */
  protected transformOf(slide: HeroSlide, visible: boolean): string {
    const zoom = visible ? 1.02 : 1;
    return `scale(${slide.mirror ? -zoom : zoom}, ${zoom})`;
  }

  protected togglePause(): void {
    this.paused.update((p) => !p);
    this.start();
  }

  private start(): void {
    clearInterval(this.timer);
    if (!this.paused()) this.timer = setInterval(() => this.index.update((i) => (i + 1) % this.slides.length), SLIDE_MS);
  }
}
