import { Component, DestroyRef, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideArrowRight, LucideChevronLeft, LucideChevronRight } from '@lucide/angular';

interface Slide {
  eyebrow: string;
  title: [string, string];
  text: string;
  cta: string;
  category: string | null;
  image: string;
}

const AUTOPLAY_MS = 6000;

@Component({
  selector: 'app-hero-banner',
  imports: [RouterLink, LucideArrowRight, LucideChevronLeft, LucideChevronRight],
  templateUrl: './hero-banner.component.html',
  host: {
    class: 'block',
    '(mouseenter)': 'paused = true',
    '(mouseleave)': 'paused = false',
    '(focusin)': 'paused = true',
    '(focusout)': 'paused = false',
  },
})
export class HeroBannerComponent {
  protected readonly slides: Slide[] = [
    { eyebrow: 'New in at CLOUTE', title: ['Live Better,', 'Shop Smarter'], text: 'Discover premium products for your everyday life.', cta: 'Explore Now', category: null, image: '/assets/images/banners/hero-living-room.webp' },
    { eyebrow: 'Kitchen favourites', title: ['Cook Fresh,', 'Serve in Style'], text: 'Everyday essentials that make your kitchen a joy.', cta: 'Shop Kitchen', category: 'kitchen', image: '/assets/images/banners/hero-kitchen.webp' },
    { eyebrow: 'Home & Living', title: ['Cosy Corners,', 'Made Yours'], text: 'Warm accents for calm evenings at home.', cta: 'Shop Home', category: 'home-living', image: '/assets/images/banners/hero-cosy-home.webp' },
  ];

  readonly index = signal(0);
  protected paused = false;

  constructor() {
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!reducedMotion) {
      const timer = setInterval(() => {
        if (!this.paused) this.move(1);
      }, AUTOPLAY_MS);
      inject(DestroyRef).onDestroy(() => clearInterval(timer));
    }
  }

  protected move(step: number): void {
    this.index.update((i) => (i + step + this.slides.length) % this.slides.length);
  }
}
