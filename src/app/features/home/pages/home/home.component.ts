import { Component, computed, inject } from '@angular/core';
import { ProductService } from '../../../../core/services/product.service';
import { HeroBannerComponent } from '../../components/hero-banner/hero-banner.component';
import { ProductCategoriesComponent } from '../../components/product-categories/product-categories.component';
import { ProductShowcaseComponent } from '../../components/product-showcase/product-showcase.component';
import { PromotionalBannersComponent } from '../../components/promotional-banners/promotional-banners.component';
import { ShoppingBenefitsComponent } from '../../components/shopping-benefits/shopping-benefits.component';

@Component({
  selector: 'app-home',
  imports: [HeroBannerComponent, ProductCategoriesComponent, ProductShowcaseComponent, PromotionalBannersComponent, ShoppingBenefitsComponent],
  templateUrl: './home.component.html',
})
export class HomeComponent {
  protected readonly products = inject(ProductService);
  /** Home shows a tidy two rows of each. The listing pages show everything. */
  protected readonly featured = computed(() => this.products.trending().slice(0, 12));
  protected readonly newest = computed(() => this.products.newArrivals().slice(0, 6));
}
