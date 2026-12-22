import { Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { LucideSearch } from '@lucide/angular';
import { NavigationService } from '../../../core/services/navigation.service';
import { ProductService } from '../../../core/services/product.service';

@Component({
  selector: 'app-search-bar',
  imports: [LucideSearch],
  templateUrl: './search-bar.component.html',
  host: { class: 'block' },
})
export class SearchBarComponent {
  protected readonly products = inject(ProductService);
  private readonly navigation = inject(NavigationService);
  private readonly router = inject(Router);

  protected onInput(event: Event): void {
    const term = (event.target as HTMLInputElement).value;
    this.products.searchTerm.set(term);
    if (term.trim()) this.showResults();
  }

  protected submit(event: Event): void {
    event.preventDefault();
    this.showResults();
  }

  private showResults(): void {
<<<<<<< HEAD
    if (!/^\/(shop|new-arrivals|collections\/)/.test(this.navigation.activePath())) {
=======
    if (!/^\/(shop|new-arrivals)/.test(this.navigation.activePath())) {
>>>>>>> ace55ef7a90eb12cdc3c487b43bd454586f34502
      void this.router.navigate(['/shop']);
    }
  }
}
