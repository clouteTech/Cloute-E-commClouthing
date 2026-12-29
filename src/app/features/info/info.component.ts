import { Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';

type Topic = 'help' | 'returns' | 'shipping' | 'privacy' | 'terms';

const CONTENT: Record<Topic, { title: string; items: { heading: string; text: string }[] }> = {
  help: {
    title: 'Help Center',
    items: [
      { heading: 'How do I add a product to my cart?', text: 'Use the cart button on any product card or on the product page.' },
      { heading: 'How do I save a product for later?', text: 'Tap the heart icon. Saved items appear on your wishlist.' },
      { heading: 'How do I choose my size?', text: 'Open a clothing product and use the Size guide link beside the size options.' },
    ],
  },
  returns: {
    title: 'Returns & Refunds',
    items: [
      { heading: '5-day returns and exchanges', text: 'Unused products with tags and original packaging can be returned within 5 days of delivery. Clothing can also be exchanged for another size or colour, subject to stock.' },
      { heading: 'How to request', text: 'Open My Orders, choose the order and select Return or Exchange.' },
      { heading: 'Refunds', text: 'Refunds go back to the original payment method after the item is checked.' },
    ],
  },
  shipping: {
    title: 'Shipping Policy',
    items: [
      { heading: 'Delivery charges', text: 'Charges depend on the distance to your pincode, from ₹40 nearby to ₹230 for the longest distances. Check your pincode on any product page.' },
      { heading: 'Free shipping', text: 'Orders of ₹500 or more are delivered free within about 150 km of our warehouse.' },
      { heading: 'Delivery time', text: 'From 1 to 7 days, depending on distance. Some locations are not serviced yet.' },
    ],
  },
  terms: {
    title: 'Terms & Conditions',
    items: [
      { heading: 'Orders', text: 'An order is confirmed once online payment (UPI, card or net banking) is accepted and stock is available. Prices include applicable taxes.' },
      { heading: 'Returns', text: 'Returns and exchanges follow the Return & Exchange Policy: 5 days from delivery, unused and with tags.' },
      { heading: 'Accounts', text: 'Keep your sign-in details private. You are responsible for activity on your account.' },
      { heading: 'Product images', text: 'Colours may look slightly different on different screens.' },
    ],
  },
  privacy: {
    title: 'Privacy Policy',
    items: [
      { heading: 'What the store keeps', text: 'Your account, addresses, orders and wishlist are saved on the store server and shown only to your account. Administrators can see orders.' },
      { heading: 'In your browser', text: 'Your cart, sign-in session, checked pincode and theme are kept in this browser.' },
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
