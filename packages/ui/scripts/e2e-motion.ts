// Runs the tests tagged @motion: one Playwright process per engine, one test at a time in each,
// all three at once, against a single build of the gallery.
import { spawn, type ChildProcess } from 'node:child_process';
import { build } from '../playwright.config.js';

const port = process.env.E2E_PORT ?? '5190';
const url = `http://localhost:${port}/`;
const groups = [['chromium', 'chromium-animated-wheel', 'touch'], ['firefox'], ['webkit']];

const live = new Set<ChildProcess>();

/** Starts a command in a process group of its own, so stopping it reaches everything it started. */
function run(command: string, args: string[] = [], env: Record<string, string> = {}) {
	const child = spawn(command, args, {
		shell: args.length === 0,
		stdio: 'inherit',
		detached: true,
		env: { ...process.env, ...env }
	});
	live.add(child);
	const exited = new Promise<number>((resolve) => {
		child.on('error', () => resolve(1));
		child.on('exit', (code) => resolve(code ?? 1));
	}).finally(() => live.delete(child));
	return { child, exited };
}

const signal = (child: ChildProcess, name: NodeJS.Signals) => {
	try {
		if (child.pid !== undefined) process.kill(-child.pid, name);
	} catch {
		// The group is already gone.
	}
};

/** Stops every child still running: SIGTERM first, SIGKILL for any left after 10 seconds. */
async function stopAll() {
	const children = [...live];
	for (const child of children) signal(child, 'SIGTERM');
	const deadline = Date.now() + 10_000;
	while (live.size > 0 && Date.now() < deadline) await sleep(100);
	for (const child of children) signal(child, 'SIGKILL');
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const answers = () =>
	fetch(url).then(
		() => true,
		() => false
	);

for (const name of ['SIGINT', 'SIGTERM', 'SIGHUP'] as const) {
	process.on(name, () => {
		console.error(`e2e-motion: ${name}, stopping`);
		void stopAll().then(() => process.exit(1));
	});
}

if (await answers()) {
	console.error(`e2e-motion: something already answers on port ${port}`);
	process.exit(1);
}

if ((await run(build).exited) !== 0) {
	console.error('e2e-motion: the build failed');
	process.exit(1);
}

if (await answers()) {
	console.error(`e2e-motion: something already answers on port ${port}`);
	process.exit(1);
}

const server = run('vite', ['preview', '--port', port, '--strictPort']);
let status = 1;
try {
	const deadline = Date.now() + 60_000;
	while (server.child.exitCode === null && !(await answers())) {
		if (Date.now() > deadline) throw new Error(`the gallery did not come up on port ${port}`);
		await sleep(200);
	}
	if (server.child.exitCode !== null) throw new Error(`vite preview exited on port ${port}`);

	const codes = await Promise.all(
		groups.map(
			(projects) =>
				run('playwright', ['test', ...projects.map((project) => `--project=${project}`)], {
					E2E_MOTION: '1',
					E2E_SERVED: '1',
					PLAYWRIGHT_FORCE_TTY: '0'
				}).exited
		)
	);
	for (const [index, projects] of groups.entries())
		console.log(`e2e-motion: ${projects.join(', ')}: exit ${codes[index]}`);
	status = codes.every((code) => code === 0) ? 0 : 1;
} catch (error) {
	console.error(`e2e-motion: ${error instanceof Error ? error.message : error}`);
} finally {
	await stopAll();
}
process.exit(status);
