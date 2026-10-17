import { createRequire } from 'node:module';
import type { Locator, Page } from '@playwright/test';

const axePath = createRequire(import.meta.url).resolve('axe-core/axe.min.js');

type AxeWindow = Window & {
	axe?: {
		run: (
			context: Element
		) => Promise<{ violations: { id: string; nodes: { target: unknown[] }[] }[] }>;
	};
};

/** The axe violations inside the element, as `rule: targets`. */
export async function axeViolations(page: Page, target: Locator) {
	if (!(await page.evaluate(() => 'axe' in window))) await page.addScriptTag({ path: axePath });
	return target.evaluate(async (el) => {
		const axe = (window as AxeWindow).axe;
		if (!axe) throw new Error('axe did not load');
		const { violations } = await axe.run(el);
		return violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`);
	});
}
