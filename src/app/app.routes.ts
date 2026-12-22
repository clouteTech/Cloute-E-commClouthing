import { Routes } from '@angular/router';
import { HomeComponent } from './features/home/pages/home/home.component';
<<<<<<< HEAD
import { adminGuard, authGuard, checkoutGuard, guestGuard } from './core/guards/auth.guard';
=======
import { adminGuard, authGuard, guestGuard } from './core/guards/auth.guard';
>>>>>>> ace55ef7a90eb12cdc3c487b43bd454586f34502

const account = () => import('./features/account/account.component').then((m) => m.AccountComponent);
const guarded = { canActivate: [authGuard] };
const info = () => import('./features/info/info.component').then((m) => m.InfoComponent);

export const routes: Routes = [
  { path: '', component: HomeComponent, title: "CLOUTE | Women's Fashion & Jewellery" },
  { path: 'new-arrivals', title: 'New Arrivals | CLOUTE', data: { onlyNew: true }, loadComponent: () => import('./features/shop/shop.component').then((m) => m.ShopComponent) },
<<<<<<< HEAD
  { path: 'collections', title: 'Collections | CLOUTE', loadComponent: () => import('./features/collections/collections-page.component').then((m) => m.CollectionsPageComponent) },
  { path: 'collections/:category', title: 'Collection | CLOUTE', loadComponent: () => import('./features/shop/shop.component').then((m) => m.ShopComponent) },
  { path: 'categories', redirectTo: 'collections' },
  { path: 'shop/:category', redirectTo: 'collections/:category' },
  { path: 'shop', title: "Shop Women's Fashion | CLOUTE", loadComponent: () => import('./features/shop/shop.component').then((m) => m.ShopComponent) },
=======
  { path: 'shop/:category', title: 'Shop | CLOUTE', loadComponent: () => import('./features/shop/shop.component').then((m) => m.ShopComponent) },
  { path: 'shop', title: "Shop Women's Fashion | CLOUTE", loadComponent: () => import('./features/shop/shop.component').then((m) => m.ShopComponent) },
  { path: 'categories', title: 'Categories | CLOUTE', loadComponent: () => import('./features/categories/categories-page.component').then((m) => m.CategoriesPageComponent) },
>>>>>>> ace55ef7a90eb12cdc3c487b43bd454586f34502
  { path: 'product/:id', title: 'Product | CLOUTE', loadComponent: () => import('./features/product-details/product-details.component').then((m) => m.ProductDetailsComponent) },
  { path: 'cart', title: 'Shopping Bag | CLOUTE', loadComponent: () => import('./features/shopping-bag/shopping-bag.component').then((m) => m.ShoppingBagComponent) },
  { path: 'shopping-bag', redirectTo: 'cart' },
  { path: 'orders', ...guarded, title: 'My Orders | CLOUTE', loadComponent: () => import('./features/orders/orders.component').then((m) => m.OrdersComponent) },
  { path: 'my-returns', ...guarded, title: 'Returns & Refunds | CLOUTE', loadComponent: () => import('./features/returns/my-returns.component').then((m) => m.MyReturnsComponent) },
  { path: 'my-returns/new/:orderId', ...guarded, title: 'Return or Exchange | CLOUTE', loadComponent: () => import('./features/returns/return-request.component').then((m) => m.ReturnRequestComponent) },
  { path: 'my-returns/:id', ...guarded, title: 'Return Status | CLOUTE', loadComponent: () => import('./features/returns/return-detail.component').then((m) => m.ReturnDetailComponent) },
  { path: 'invoice/:orderId', ...guarded, title: 'Invoice | CLOUTE', loadComponent: () => import('./features/invoice/invoice.component').then((m) => m.InvoiceComponent) },
  { path: 'added-to-cart', title: 'Added to Cart | CLOUTE', loadComponent: () => import('./features/added-to-cart/added-to-cart.component').then((m) => m.AddedToCartComponent) },
<<<<<<< HEAD
  { path: 'checkout/verify', title: 'Verify Mobile | CLOUTE', loadComponent: () => import('./features/checkout/verify-mobile.component').then((m) => m.VerifyMobileComponent) },
  { path: 'checkout', canActivate: [checkoutGuard], title: 'Checkout | CLOUTE', loadComponent: () => import('./features/checkout/checkout.component').then((m) => m.CheckoutComponent) },
  { path: 'order-confirmation/:id', canActivate: [checkoutGuard], title: 'Order Confirmed | CLOUTE', loadComponent: () => import('./features/order-confirmation/order-confirmation.component').then((m) => m.OrderConfirmationComponent) },
=======
  { path: 'checkout', ...guarded, title: 'Checkout | CLOUTE', loadComponent: () => import('./features/checkout/checkout.component').then((m) => m.CheckoutComponent) },
  { path: 'order-confirmation/:id', ...guarded, title: 'Order Confirmed | CLOUTE', loadComponent: () => import('./features/order-confirmation/order-confirmation.component').then((m) => m.OrderConfirmationComponent) },
>>>>>>> ace55ef7a90eb12cdc3c487b43bd454586f34502
  { path: 'wishlist', ...guarded, title: 'Wishlist | CLOUTE', loadComponent: () => import('./features/wishlist/wishlist.component').then((m) => m.WishlistComponent) },
  { path: 'account', ...guarded, title: 'My Account | CLOUTE', loadComponent: account },
  { path: 'account/addresses', ...guarded, title: 'Saved Addresses | CLOUTE', loadComponent: account, data: { section: 'addresses' } },
  { path: 'account/payment-methods', ...guarded, title: 'Payment Methods | CLOUTE', loadComponent: account, data: { section: 'payment-methods' } },
  { path: 'account/settings', ...guarded, title: 'Settings | CLOUTE', loadComponent: account, data: { section: 'settings' } },
  { path: 'account/orders', pathMatch: 'full', redirectTo: '/orders' },
  { path: 'account/orders/:id/track', redirectTo: '/track-order/:id' },
  { path: 'login', title: 'Login | CLOUTE', canActivate: [guestGuard], loadComponent: () => import('./features/auth/login.component').then((m) => m.LoginComponent) },
  { path: 'register', title: 'Create Account | CLOUTE', canActivate: [guestGuard], loadComponent: () => import('./features/auth/register.component').then((m) => m.RegisterComponent) },
  { path: 'about', title: 'About | CLOUTE', loadComponent: () => import('./features/about/about.component').then((m) => m.AboutComponent) },
  { path: 'contact', title: 'Contact | CLOUTE', loadComponent: () => import('./features/contact/contact.component').then((m) => m.ContactComponent) },
  { path: 'help', title: 'Help Center | CLOUTE', loadComponent: info, data: { topic: 'help' } },
  { path: 'track-order', ...guarded, title: 'Track Order | CLOUTE', loadComponent: () => import('./features/order-tracking/order-tracking.component').then((m) => m.OrderTrackingComponent) },
<<<<<<< HEAD
  { path: 'track-order/:id', canActivate: [checkoutGuard], title: 'Track Order | CLOUTE', loadComponent: () => import('./features/order-tracking/order-tracking.component').then((m) => m.OrderTrackingComponent) },
=======
  { path: 'track-order/:id', ...guarded, title: 'Track Order | CLOUTE', loadComponent: () => import('./features/order-tracking/order-tracking.component').then((m) => m.OrderTrackingComponent) },
>>>>>>> ace55ef7a90eb12cdc3c487b43bd454586f34502
  { path: 'returns', title: 'Returns & Refunds | CLOUTE', loadComponent: info, data: { topic: 'returns' } },
  { path: 'shipping', title: 'Shipping Policy | CLOUTE', loadComponent: info, data: { topic: 'shipping' } },
  { path: 'terms', title: 'Terms & Conditions | CLOUTE', loadComponent: info, data: { topic: 'terms' } },
  { path: 'privacy', title: 'Privacy Policy | CLOUTE', loadComponent: info, data: { topic: 'privacy' } },
  { path: 'admin', canActivate: [adminGuard], loadChildren: () => import('./features/admin/admin.routes').then((m) => m.ADMIN_ROUTES) },
  { path: '**', redirectTo: '' },
];
