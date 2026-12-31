import { Component, computed, inject, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { SITE } from '../../../core/config/site.config';
import { POLICY_LINKS, QUICK_LINKS, SHOP_LINKS } from '../../../core/data/navigation.data';
import { ProductService } from '../../../core/services/product.service';
import { ToastService } from '../../../core/services/toast.service';
import { EMAIL_PATTERN } from '../../../core/utils/validators';

@Component({
  selector: 'app-footer',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './footer.component.html',
  styleUrl: './footer.component.css',
  host: { class: 'block' },
})
export class FooterComponent {
  private readonly toast = inject(ToastService);

  protected readonly quickLinks = QUICK_LINKS;
  private readonly catalogue = inject(ProductService);
  /** Follows Category Management, so a new category shows here at once. */
  protected readonly shopLinks = computed(() => [
    SHOP_LINKS[0],
    ...this.catalogue.categories().map((c) => ({ label: c.navLabel, path: `/collections/${c.id}` })),
  ]);
  protected readonly policyLinks = POLICY_LINKS;
  protected readonly site = SITE;
  protected readonly socials = [
    { name: 'Facebook', icon: 'facebook', url: 'https://www.facebook.com' },
    { name: 'Instagram', icon: 'instagram', url: 'https://www.instagram.com' },
    { name: 'YouTube', icon: 'youtube', url: 'https://www.youtube.com' },
  ];

  protected readonly email = new FormControl('', {
    nonNullable: true,
    validators: [Validators.required, Validators.pattern(EMAIL_PATTERN)],
  });
  protected readonly attempted = signal(false);

  protected subscribe(event: Event): void {
    event.preventDefault();
    this.attempted.set(true);
    if (this.email.invalid) return;
    this.toast.success('Thanks for subscribing to our newsletter');
    this.email.reset();
    this.attempted.set(false);
  }
}
