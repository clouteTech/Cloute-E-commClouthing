/** Pages login never sends the customer back to: they open these themselves. */
const NOT_AFTER_LOGIN = /^\/(login|register|checkout|cart|shopping-bag)(?=$|[/?#])/;

/** Only follows in-app paths after login, so a crafted returnUrl cannot send users to another site. */
export function safeReturnUrl(url: string | null): string {
  return url && url.startsWith('/') && !url.startsWith('//') && !NOT_AFTER_LOGIN.test(url) ? url : '/';
}
