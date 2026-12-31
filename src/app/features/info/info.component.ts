import { Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DELIVERY_ZONES } from '../../core/config/delivery-zones';

const { nearby, distant } = DELIVERY_ZONES;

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
      { heading: 'Delivery charges', text: `₹${nearby.charge} per order to ${nearby.label}, ₹${distant.charge} per order to other locations. There is no free delivery. The charge is shown in your bag and at checkout once you enter your pincode.` },
      { heading: 'Delivery time', text: 'Orders are dispatched from our Bangalore and Chennai warehouses. The delivery time depends on your pincode: check it on any product page, and the expected delivery date is shown at checkout.' },
      { heading: 'Pincodes we deliver to', text: 'We deliver to the pincodes our warehouses serve. If your pincode is not serviceable yet, delivery is not available there.' },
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
