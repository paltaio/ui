import { flushSync, hydrate, mount, unmount, type ComponentProps } from 'svelte';
import { expect, onTestFinished, test } from 'vitest';
import { commands, page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { iconBot } from '../../icons/index.js';
import { Avatar } from '../../index.js';
import { markup } from '../shared.test.utils.js';
import { computed, near, rect, resolve, shownColors } from '../style.test.utils.js';
import AvatarHarness from './AvatarHarness.test.svelte';

const px = { xs: 16, sm: 20, md: 32, lg: 40 } as const;
const sizes = ['xs', 'sm', 'md', 'lg'] as const;
const dirs = ['ltr', 'rtl'] as const;

/** A 1x1 PNG. */
const pixel =
	'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
const broken = 'data:image/png,nope';

/** A URL of the 1x1 PNG that no image on the page has loaded yet. */
async function freshPixel() {
	const url = URL.createObjectURL(await (await fetch(pixel)).blob());
	onTestFinished(() => URL.revokeObjectURL(url));
	return url;
}

const avatars = () => [...document.querySelectorAll<HTMLElement>('[data-slot="avatar"]')];
const chip = () => document.querySelector<HTMLElement>('[data-slot="avatar-group-more"]');

/** The first text node in `node` that is not blank. */
function textIn(node: Element) {
	const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT, {
		acceptNode: (text) =>
			text.textContent?.trim() ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP
	});
	const text = walker.nextNode();
	if (!text?.parentElement) throw new Error('no text in the element');
	return text as Text & { parentElement: HTMLElement };
}

/** Whether `node` sits inside an `aria-hidden="true"` element within `root`. */
const hiddenWithin = (node: Element, root: Element) => {
	const hidden = node.closest('[aria-hidden="true"]');
	return hidden !== null && root.contains(hidden);
};

/**
 * Mounts an Avatar and flushes it in the same task, so the test reads its state before any
 * image event or frame.
 */
function mountNow(props: ComponentProps<typeof Avatar>) {
	const target = document.body.appendChild(document.createElement('div'));
	const app = mount(Avatar, { target, props });
	flushSync();
	onTestFinished(async () => {
		await unmount(app);
		target.remove();
	});
	const root = target.querySelector<HTMLElement>('[data-slot="avatar"]');
	if (!root) throw new Error('no avatar rendered');
	return root;
}

const center = (box: DOMRect) => ({ x: (box.left + box.right) / 2, y: (box.top + box.bottom) / 2 });

test('initials are the first letter of the first and the last word, uppercased after NFC, unless initials are given', async () => {
	const cases = [
		[{ name: 'ana' }, 'A'],
		[{ name: 'ana morales' }, 'AM'],
		[{ name: 'ana sofia morales' }, 'AM'],
		[{ name: 'e\u0301mile zola' }, '\u00c9Z'],
		[{ name: 'Ana Morales', initials: 'XY' }, 'XY']
	] as const;

	for (const [props, initials] of cases) {
		const { unmount } = await render(Avatar, props);

		expect(avatars()[0].textContent?.trim(), JSON.stringify(props)).toBe(initials);
		await unmount();
	}
});

test('at xs the initials are one whole character: the first letter of a name, or a whole emoji given as initials', async () => {
	const family = '\u{1f468}\u200d\u{1f469}\u200d\u{1f467}';
	const cases = [
		[{ name: 'ana morales' }, 'A'],
		[{ name: 'Ana Morales', initials: `${family}X` }, family]
	] as const;

	for (const [props, initials] of cases) {
		const { unmount } = await render(Avatar, { ...props, size: 'xs' });

		expect(avatars()[0].textContent?.trim(), JSON.stringify(props)).toBe(initials);
		await unmount();
	}
});

test('a name with no letters or digits shows an icon and no text, the given icon when there is one', async () => {
	const { rerender } = await render(Avatar, { name: '@ -' });
	const avatar = avatars()[0];

	expect(avatar.textContent?.trim()).toBe('');
	expect(avatar.querySelector('svg')).not.toBeNull();
	await rerender({ icon: iconBot });
	expect(avatar.querySelector('svg')?.innerHTML).toBe(markup(iconBot));
});

test('the avatar is an image named by its name, with an empty alt on its picture and hidden initials', async () => {
	await render(Avatar, { name: 'Ana Morales', src: pixel });
	await render(Avatar, { name: 'Lukas Becker' });
	const photo = page.getByRole('img', { name: 'Ana Morales', exact: true });
	const initials = page.getByRole('img', { name: 'Lukas Becker', exact: true });

	await expect.element(photo).toHaveAttribute('data-slot', 'avatar');
	await expect.element(initials).toHaveAttribute('data-slot', 'avatar');
	expect(photo.element().querySelector('img')?.getAttribute('alt')).toBe('');
	const text = textIn(initials.element());
	expect(text.textContent.trim()).toBe('LB');
	expect(hiddenWithin(text.parentElement, initials.element())).toBe(true);
});

test('a decorative avatar and one whose name is blank are hidden with no role, and the blank one shows an icon', async () => {
	await render(Avatar, { name: 'Ana Morales', decorative: true });
	await render(Avatar, { name: '   ' });
	const [decorative, blank] = avatars();

	for (const node of [decorative, blank]) {
		expect(node.getAttribute('aria-hidden')).toBe('true');
		expect(node.getAttribute('role')).toBeNull();
	}
	expect(blank.textContent?.trim()).toBe('');
	expect(blank.querySelector('svg')).not.toBeNull();
});

test('data-status and onStatusChange go from loading to loaded, and from loading again for a new src', async () => {
	const calls: string[] = [];
	const { rerender } = await render(Avatar, {
		name: 'Ana Morales',
		src: await freshPixel(),
		onStatusChange: (status) => calls.push(status)
	});
	const avatar = page.getByRole('img', { name: 'Ana Morales', exact: true });

	await expect.element(avatar).toHaveAttribute('data-status', 'loaded');
	expect(calls).toEqual(['loading', 'loaded']);

	await rerender({ src: await freshPixel() });
	await expect.poll(() => calls).toEqual(['loading', 'loaded', 'loading', 'loaded']);
	await expect.element(avatar).toHaveAttribute('data-status', 'loaded');
});

test('an image that fails ends in error, which removes the img and keeps the initials', async () => {
	const calls: string[] = [];
	await render(Avatar, {
		name: 'Ana Morales',
		src: broken,
		onStatusChange: (status) => calls.push(status)
	});
	const avatar = page.getByRole('img', { name: 'Ana Morales', exact: true });

	await expect.element(avatar).toHaveAttribute('data-status', 'error');
	expect(calls).toEqual(['loading', 'error']);
	expect(avatar.element().querySelector('img')).toBeNull();
	expect(avatar.element().textContent?.trim()).toBe('AM');
});

test('while loading, the img is laid out at opacity 0; once loaded it is at opacity 1 and the initials are gone', async () => {
	const avatar = mountNow({ name: 'Ana Morales', src: await freshPixel() });
	const loading = avatar.querySelector('img');

	expect(avatar.dataset.status).toBe('loading');
	expect(loading).not.toBeNull();
	expect(getComputedStyle(loading!).display).not.toBe('none');
	expect(getComputedStyle(loading!).opacity).toBe('0');

	await expect.poll(() => avatar.dataset.status).toBe('loaded');
	expect(getComputedStyle(avatar.querySelector('img')!).opacity).toBe('1');
	expect(avatar.textContent?.trim()).toBe('');
});

test('a loaded image with a natural width of 0, already in the cache when the avatar mounts, reports loaded', async () => {
	const svg = `data:image/svg+xml,${encodeURIComponent(
		'<svg xmlns="http://www.w3.org/2000/svg" width="0" height="0"><rect width="1" height="1"/></svg>'
	)}`;
	const preload = new Image();
	preload.src = svg;
	await preload.decode();
	const probe = document.createElement('img');
	probe.src = svg;
	expect(probe.complete && probe.naturalWidth === 0, 'loaded with no natural width').toBe(true);

	const avatar = mountNow({ name: 'Ana Morales', src: svg });

	await expect.poll(() => avatar.dataset.status).not.toBe('loading');
	expect(avatar.dataset.status).toBe('loaded');
});

test('after hydration over server HTML whose image already loaded or failed, with inline handlers stripped, the avatar reports loaded or error', async () => {
	const cases = [
		[await freshPixel(), 'load', 'loaded'],
		[broken, 'error', 'error']
	] as const;

	for (const [src, event, status] of cases) {
		const props = { name: 'Ana Morales', src };
		const html = await commands.serverRender('Avatar', props);
		const target = document.body.appendChild(document.createElement('div'));
		onTestFinished(() => target.remove());
		// A strict content security policy blocks inline event handlers.
		target.innerHTML = html.replaceAll(/ on(?:load|error)="[^"]*"/g, '');
		const img = target.querySelector('img');
		expect(img, status).not.toBeNull();
		await new Promise((resolve) => img!.addEventListener(event, resolve, { once: true }));

		const calls: string[] = [];
		const app = hydrate(Avatar, {
			target,
			props: { ...props, onStatusChange: (next) => calls.push(next) }
		});
		onTestFinished(() => unmount(app));
		const shown = () => target.querySelector('[data-slot="avatar"]')?.getAttribute('data-status');

		await expect.poll(shown, { message: status }).toBe(status);
		expect(calls.at(-1), status).toBe(status);
	}
});

test('the initials box is centered in the avatar at every size', async () => {
	await render(AvatarHarness, { view: 'sizes' });
	const all = avatars();

	expect(all.map((avatar) => avatar.dataset.size)).toEqual([...sizes]);
	for (const avatar of all) {
		const box = center(rect(avatar));
		const text = center(rect(textIn(avatar).parentElement));
		near(text.x, box.x, `${avatar.dataset.size} x`, 0.5);
		near(text.y, box.y, `${avatar.dataset.size} y`, 0.5);
	}
});

test('in a group each avatar starts a quarter of its size before the previous one ends, from the start side, and paints over it', async () => {
	const people = [{ name: 'Ana Morales' }, { name: 'Lukas Becker' }, { name: 'Marta Ruiz' }];

	for (const dir of dirs) {
		for (const size of sizes) {
			const what = `${dir} ${size}`;
			const { unmount } = await render(AvatarHarness, { view: 'group', dir, size, people });
			const all = avatars();

			expect(all, what).toHaveLength(3);
			for (let i = 1; i < all.length; i++) {
				const before = rect(all[i - 1]);
				const box = rect(all[i]);
				const quarter = px[size] / 4;
				near(box.width, px[size], `${what} width`, 0.5);
				if (dir === 'ltr') near(box.left, before.right - quarter, `${what} #${i} left`, 0.5);
				else near(box.right, before.left + quarter, `${what} #${i} right`, 0.5);
				const x = dir === 'ltr' ? (box.left + before.right) / 2 : (box.right + before.left) / 2;
				const hit = document.elementFromPoint(x, center(box).y);
				expect(hit?.closest('[data-slot="avatar"]'), `${what} #${i} on top`).toBe(all[i]);
			}
			await unmount();
		}
	}
});

test("a child's own size and variant give way to the group's", async () => {
	await render(AvatarHarness, {
		view: 'group',
		size: 'lg',
		variant: 'outline',
		people: [{ name: 'Ana Morales', size: 'xs', variant: 'soft' }]
	});
	const [avatar] = avatars();

	expect(avatar.dataset.size).toBe('lg');
	expect(avatar.dataset.variant).toBe('outline');
	near(rect(avatar).width, px.lg, 'width', 0.5);
});

test('with its image loaded, the ::after covers the avatar with a 1px inset edge in the image edge color of each variant', async () => {
	const edges = [
		['soft', 'var(--palta-color-border-subtle)'],
		['outline', 'var(--palta-color-border-default)']
	] as const;

	for (const [variant, color] of edges) {
		const { unmount } = await render(Avatar, { name: 'Ana Morales', src: pixel, variant });
		const avatar = page.getByRole('img', { name: 'Ana Morales', exact: true });
		await expect.element(avatar).toHaveAttribute('data-status', 'loaded');
		const after = getComputedStyle(avatar.element(), '::after');

		expect(after.position, variant).toBe('absolute');
		for (const side of ['top', 'right', 'bottom', 'left'] as const) {
			near(Number.parseFloat(after[side]), 0, `${variant} ${side}`, 0.5);
		}
		expect(after.boxShadow, variant).toBe(
			computed('box-shadow', `inset 0 0 0 1px ${color}`, avatar.element())
		);
		await unmount();
	}
});

test('in a group each avatar and the chip have a 2px ring and a base in the ring color, and a soft fallback has its tint over it as a gradient', async () => {
	const people = [{ name: 'Ana Morales', src: pixel }, { name: 'Lukas Becker' }];
	const tint = 'var(--palta-color-tone-neutral-tint)';

	for (const ring of [undefined, 'rgb(10, 20, 30)']) {
		const what = ring ?? 'default ring';
		const { unmount } = await render(AvatarHarness, {
			view: 'group',
			variant: 'soft',
			more: 3,
			people,
			ring
		});
		await expect
			.element(page.getByRole('img', { name: 'Ana Morales', exact: true }))
			.toHaveAttribute('data-status', 'loaded');
		const [photo, fallback] = avatars();
		const more = chip();
		expect(more, what).not.toBeNull();
		const color = ring ?? 'var(--palta-color-surface-canvas)';

		for (const node of [photo, fallback, more!]) {
			const style = getComputedStyle(node);
			const name = `${what} ${node.dataset.slot}`;
			expect(style.boxShadow, name).toBe(computed('box-shadow', `0 0 0 2px ${color}`, node));
			expect(style.backgroundColor, name).toBe(resolve(color, node));
		}
		for (const node of [fallback, more!]) {
			const image = getComputedStyle(node).backgroundImage;
			const name = `${what} ${node.dataset.slot}`;
			expect(image, name).toMatch(/^linear-gradient\(/);
			expect(new Set(shownColors(image)), name).toEqual(new Set([resolve(tint, node)]));
		}
		await unmount();
	}

	await render(AvatarHarness, { view: 'outside', people: [{ name: 'Lukas Becker' }] });
	const [outside] = avatars();
	expect(getComputedStyle(outside).backgroundColor).toBe(resolve(tint, outside));
});

test('more of 0.5 renders no chip', async () => {
	await render(AvatarHarness, { view: 'group', more: 0.5, people: [{ name: 'Ana Morales' }] });

	expect(avatars()).toHaveLength(1);
	expect(chip()).toBeNull();
});

test('a chip of 3 is as wide as it is tall, at the group size, at every size', async () => {
	for (const size of sizes) {
		const { unmount } = await render(AvatarHarness, {
			view: 'group',
			size,
			more: 3,
			people: [{ name: 'Ana Morales' }]
		});
		const more = chip();
		expect(more, size).not.toBeNull();
		const box = rect(more!);

		near(box.height, px[size], `${size} height`, 0.5);
		near(box.width, box.height, `${size} width`, 0.5);
		await unmount();
	}
});

test('a chip of 123 at xs keeps its text inside it', async () => {
	await render(AvatarHarness, {
		view: 'group',
		size: 'xs',
		more: 123,
		people: [{ name: 'Ana Morales' }]
	});
	const more = chip();
	expect(more).not.toBeNull();
	const text = textIn(more!);
	const range = document.createRange();
	range.selectNodeContents(text);
	const glyphs = range.getBoundingClientRect();
	const box = rect(more!);

	expect(text.textContent.trim()).toBe('+123');
	expect(glyphs.left, 'left').toBeGreaterThanOrEqual(box.left - 0.5);
	expect(glyphs.right, 'right').toBeLessThanOrEqual(box.right + 0.5);
	expect(glyphs.top, 'top').toBeGreaterThanOrEqual(box.top - 0.5);
	expect(glyphs.bottom, 'bottom').toBeLessThanOrEqual(box.bottom + 0.5);
});

test('more of 1234.5 in German shows +1.234, an image named "1.234 more" whose text is hidden', async () => {
	await render(AvatarHarness, {
		view: 'group',
		locale: 'de',
		more: 1234.5,
		people: [{ name: 'Ana Morales' }]
	});
	const more = page.getByRole('img', { name: '1.234 more', exact: true });

	await expect.element(more).toHaveAttribute('data-slot', 'avatar-group-more');
	const text = textIn(more.element());
	expect(more.element().textContent?.trim()).toBe('+1.234');
	expect(hiddenWithin(text.parentElement, more.element())).toBe(true);
});

test('a CountDot on a circle avatar has its center on the circle at 45 degrees toward the top end, at every size and in both directions', async () => {
	for (const dir of dirs) {
		for (const size of sizes) {
			const what = `${dir} ${size}`;
			const { unmount } = await render(AvatarHarness, {
				view: 'presence',
				dir,
				size,
				shape: 'circle',
				mark: 'dot'
			});
			const box = rect(avatars()[0]);
			const dot = center(rect(document.querySelector('[data-slot="count-dot"]')!));
			const middle = center(box);
			const reach = box.width / 2 / Math.SQRT2;

			near(box.width, px[size], `${what} width`, 0.5);
			near(dot.x, dir === 'ltr' ? middle.x + reach : middle.x - reach, `${what} x`, 0.5);
			near(dot.y, middle.y - reach, `${what} y`, 0.5);
			await unmount();
		}
	}
});

test('a CountDot on a square avatar and a CountBadge on a circle one straddle the top end corner by half their height', async () => {
	const cases = [
		['square', 'dot'],
		['circle', 'count']
	] as const;

	for (const dir of dirs) {
		for (const size of sizes) {
			for (const [shape, mark] of cases) {
				const what = `${dir} ${size} ${shape} ${mark}`;
				const { unmount } = await render(AvatarHarness, {
					view: 'presence',
					dir,
					size,
					shape,
					mark
				});
				const corner = rect(avatars()[0]);
				const box = rect(
					document.querySelector('[data-slot="count-dot"], [data-slot="count-badge"]')!
				);
				const half = box.height / 2;

				near(corner.width, px[size], `${what} width`, 0.5);
				expect(box.height, what).toBeGreaterThan(0);
				near(box.top, corner.top - half, `${what} top`, 0.5);
				if (dir === 'ltr') near(box.right, corner.right + half, `${what} right`, 0.5);
				else near(box.left, corner.left - half, `${what} left`, 0.5);
				await unmount();
			}
		}
	}
});
