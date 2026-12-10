import { Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';

type Topic = 'help' | 'returns' | 'shipping' | 'privacy';

const CONTENT: Record<Topic, { title: string; items: { heading: string; text: string }[] }> = {
  help: {
    title: 'Help Center',
    items: [
      { heading: 'How do I add a product to my cart?', text: 'Use the cart button on any product card or on the product page.' },
      { heading: 'How do I save a product for later?', text: 'Tap the heart icon. Saved items appear on your wishlist.' },
      { heading: 'How do I change the colour theme?', text: 'Use the palette button in the header.' },
    ],
  },
  returns: {
    title: 'Returns & Refunds',
    items: [
      { heading: '30-day returns', text: 'Unused products can be returned within 30 days of delivery.' },
      { heading: 'Refunds', text: 'Refunds go back to the original payment method after the item is checked.' },
    ],
  },
  shipping: {
    title: 'Shipping Policy',
    items: [
      { heading: 'Free shipping', text: 'Delivery is free on orders of ₹500 or more. Smaller orders pay ₹49.' },
      { heading: 'Delivery', text: 'Delivery dates are confirmed when an order is placed.' },
    ],
  },
  privacy: {
    title: 'Privacy Policy',
    items: [
      { heading: 'What this demo stores', text: 'Your cart, wishlist, orders, addresses, email and theme are saved only in this browser.' },
      { heading: 'What is sent', text: 'Nothing you enter is sent to a server. Clear your browser site data to remove it.' },
    ],
  },
};

/** One page shared by the customer-care routes. */
@Component({
  selector: 'app-info',
  imports: [RouterLink],
  templateUrl: './info.component.html',
})
export class InfoComponent {
  /** Bound from route data. */
  readonly topic = input<Topic>('help');
  protected readonly content = computed(() => CONTENT[this.topic()]);
}
