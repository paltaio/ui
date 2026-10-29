import type { ToolCallStatus } from '#lib';

interface CallBase {
	name: string;
	summary: string;
	duration?: number;
	input?: string;
	output?: string;
}

export type Call =
	| (CallBase & { status: Exclude<ToolCallStatus, 'denied'> })
	| (CallBase & { status: 'denied'; reason: string });

export const json = (value: unknown) => JSON.stringify(value, null, 2);

const appSource = `import { createServer } from './server.js';
import { loadConfig } from './config.js';

const config = await loadConfig();
const server = createServer(config);

server.listen(config.port);
console.log(\`listening on :\${config.port}\`);`;

/** One call per status. */
export const statusCalls: Call[] = [
	{
		status: 'pending',
		name: 'write_file',
		summary: 'src/lib/session.ts',
		input: json({ path: 'src/lib/session.ts' })
	},
	{
		status: 'running',
		name: 'run_command',
		summary: 'bun run build',
		input: json({ command: 'bun run build', cwd: '.' })
	},
	{
		status: 'waiting',
		name: 'delete_path',
		summary: 'dist/',
		input: json({ path: 'dist/', recursive: true })
	},
	{
		status: 'done',
		name: 'read_file',
		summary: 'src/app.ts',
		duration: 420,
		input: json({ path: 'src/app.ts' }),
		output: appSource
	},
	{
		status: 'failed',
		name: 'fetch_url',
		summary: 'https://api.example.com/v1/releases',
		duration: 2_340,
		input: json({ url: 'https://api.example.com/v1/releases' }),
		output: 'GET https://api.example.com/v1/releases\n503 Service Unavailable'
	},
	{
		status: 'canceled',
		name: 'search_files',
		summary: 'formatSize in src/',
		input: json({ pattern: 'formatSize', path: 'src/' })
	},
	{
		status: 'denied',
		name: 'run_command',
		summary: 'git push --force',
		input: json({ command: 'git push --force' }),
		reason: 'Push to a new branch instead.'
	}
];

/** A test run's log, `count` lines long. */
export function testLog(count: number) {
	const lines = ['bun test v1.4.2'];
	for (let i = 1; lines.length < count - 1; i++) {
		const file = `src/lib/module-${String(i).padStart(3, '0')}.test.ts`;
		lines.push(`PASS ${file} (${(i * 7) % 40} ms)`);
	}
	lines.push(`${count - 2} pass, 0 fail`);
	return lines.join('\n');
}
