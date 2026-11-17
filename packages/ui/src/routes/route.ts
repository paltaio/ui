/**
 * Stands in for an app's router on gallery pages: a plain primary click on a link inside the
 * element the handler is on calls `show` with the link's `href` in place of following it. Clicks
 * with a modifier, other buttons and clicks already handled go to the browser.
 */
export const route = (show: (href: string) => void) => (event: MouseEvent) => {
	if (event.button !== 0 || event.defaultPrevented) return;
	if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
	const link = event.target instanceof Element ? event.target.closest('a') : null;
	const href = link?.getAttribute('href');
	if (href == null) return;
	event.preventDefault();
	show(href);
};
