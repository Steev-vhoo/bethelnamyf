/**
 * Whether a page's visits are counted. Work in My area and the executive area
 * is not a visit to the public site, and an order's address is its buyer's
 * private link.
 */
export const isCounted = (path: string) => !/^\/(office|member|shop\/order)(\/|$)/.test(path);

/** An address as Vercel may see it: what follows a ? can hold an email address. */
export const plain = (address: string) => { const url = new URL(address); return url.origin + url.pathname; };
