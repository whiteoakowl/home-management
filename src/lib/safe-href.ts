/** Only a path inside this app ("/calendar"), never another site ("//x.com", "/\x.com"). Anything else becomes "/". */
export const safeHref = (href?: string | null) => (href && /^\/(?![/\\])/.test(href) ? href : "/");
