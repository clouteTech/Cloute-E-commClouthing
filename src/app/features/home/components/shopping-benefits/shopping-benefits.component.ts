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
    { title: 'Fast Delivery', text: 'From our Bangalore and Chennai warehouses', icon: LucideTruck.icon },
    { title: 'Secure Payment', text: '100% secure checkout', icon: LucideShieldCheck.icon },
    { title: 'Customer Support', text: "We're here to help", icon: LucideHeadphones.icon },
    { title: 'Easy Returns & Exchange', text: 'Within 5 days of delivery', icon: LucideUndo2.icon },
  ];
}
