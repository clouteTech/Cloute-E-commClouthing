import { Component } from '@angular/core';
import { LucideDynamicIcon, LucideHeadphones, LucideShieldCheck, LucideTruck, LucideUndo2 } from '@lucide/angular';

@Component({
  selector: 'app-shopping-benefits',
  imports: [LucideDynamicIcon],
  templateUrl: './shopping-benefits.component.html',
  host: { class: 'block' },
})
export class ShoppingBenefitsComponent {
  protected readonly benefits = [
    { title: 'Free Shipping', text: 'Local orders over ₹500', icon: LucideTruck.icon },
    { title: 'Secure Payment', text: '100% secure checkout', icon: LucideShieldCheck.icon },
    { title: '24/7 Support', text: "We're here to help", icon: LucideHeadphones.icon },
    { title: 'Easy Returns', text: '30-day return policy', icon: LucideUndo2.icon },
  ];
}
