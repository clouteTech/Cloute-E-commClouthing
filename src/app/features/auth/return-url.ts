/** Only follows in-app paths after login, so a crafted returnUrl cannot send users to another site. */
export function safeReturnUrl(url: string | null): string {
  return url && url.startsWith('/') && !url.startsWith('//') && !url.startsWith('/login') && !url.startsWith('/register') ? url : '/';
}
