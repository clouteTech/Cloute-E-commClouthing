import { Component } from '@angular/core';
import { BrandPartnersComponent } from '../../components/brand-partners/brand-partners.component';
import { HeroBannerComponent } from '../../components/hero-banner/hero-banner.component';
import { ProductCategoriesComponent } from '../../components/product-categories/product-categories.component';
import { PromotionalBannersComponent } from '../../components/promotional-banners/promotional-banners.component';
import { ShoppingBenefitsComponent } from '../../components/shopping-benefits/shopping-benefits.component';
import { TrendingProductsComponent } from '../../components/trending-products/trending-products.component';

@Component({
  selector: 'app-home',
  imports: [
    HeroBannerComponent, ShoppingBenefitsComponent, ProductCategoriesComponent,
    TrendingProductsComponent, PromotionalBannersComponent, BrandPartnersComponent,
  ],
  templateUrl: './home.component.html',
})
export class HomeComponent {}
