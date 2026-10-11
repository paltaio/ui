import { SvelteMap } from 'svelte/reactivity';
import type { AttachmentStatus } from '#lib';

export interface Upload {
	id: number;
	file: File;
	/** The size shown on the chip. Sample files stand in for larger ones. */
	size: number;
	status: AttachmentStatus;
	progress?: number;
	error?: string;
}

interface Sample {
	name: string;
	type: string;
	size: number;
	body: string;
}

export const samples = {
	chart: {
		name: 'weekly-traffic.svg',
		type: 'image/svg+xml',
		size: 48_200,
		body: '<svg xmlns="http://www.w3.org/2000/svg" width="240" height="160" viewBox="0 0 240 160"><rect width="240" height="160" fill="#1d2a2b"/><path d="M24 136V40h28v96zm40 0V77h28v59zm40 0V44h28v92zm80 0V48h28v88z" fill="#5fb3a1"/><path d="M144 136V81h28v55z" fill="#e0b062"/></svg>'
	},
	photo: {
		name: 'rack-front.svg',
		type: 'image/svg+xml',
		size: 2_340_000,
		body: '<svg xmlns="http://www.w3.org/2000/svg" width="240" height="160" viewBox="0 0 240 160"><rect width="240" height="160" fill="#3a2a24"/><path d="M24 40h192v16H24zm0 32h192v16H24zm0 32h192v16H24z" fill="#c98a5a"/></svg>'
	},
	notes: {
		name: 'release-notes.md',
		type: 'text/markdown',
		size: 6_400,
		body: '# Release notes\n\n- Faster startup.\n- Fixed the export of empty lists.\n'
	},
	log: {
		name: 'server.log',
		type: 'text/plain',
		size: 184_000,
		body: '12:00:01 started\n12:00:02 listening on port 8080\n'
	},
	report: {
		name: 'capacity-review-for-the-second-half-of-the-year-final.pdf',
		type: 'application/pdf',
		size: 1_240_000,
		body: 'PDF'
	},
	export: { name: 'contacts.csv', type: 'text/csv', size: 3_200_000, body: 'name,email\n' },
	backup: { name: 'backup.tar.gz', type: 'application/gzip', size: 840_000_000, body: 'gz' }
} satisfies Record<string, Sample>;

export const fileOf = ({ name, type, body }: Sample) => new File([body], name, { type });

const tick = 120;
/** How long an upload waits for the server before its progress is known. */
const wait = 600;
/** Simulated bandwidth in bytes per tick. */
const bytesPerTick = 240_000;

/**
 * Attachments of a composer with simulated uploads: progress is unknown for a moment, then grows
 * with the file size. An upload with `failAt` stops there with an error; a retry succeeds.
 */
export class Uploads {
	items: Upload[] = $state([]);
	#timers = new SvelteMap<number, ReturnType<typeof setInterval>>();
	#next = 1;

	uploading = $derived(this.items.some((item) => item.status === 'uploading'));

	add = (files: File[], size?: number, failAt?: number) => {
		for (const file of files) {
			const id = this.#next++;
			this.items.push({ id, file, size: size ?? file.size, status: 'uploading' });
			this.#start(id, failAt);
		}
	};

	/** Adds a file that is already uploaded. */
	addReady(file: File, size: number) {
		this.items.push({ id: this.#next++, file, size, status: 'ready' });
	}

	retry = (id: number) => {
		const item = this.#find(id);
		if (!item) return;
		item.status = 'uploading';
		item.progress = undefined;
		item.error = undefined;
		this.#start(id);
	};

	remove = (id: number) => {
		this.#stop(id);
		this.items = this.items.filter((item) => item.id !== id);
	};

	/** Removes and returns the uploaded files, leaving failed ones in place. */
	take() {
		const ready = this.items.filter((item) => item.status === 'ready');
		this.items = this.items.filter((item) => item.status !== 'ready');
		return ready;
	}

	destroy() {
		for (const timer of this.#timers.values()) clearInterval(timer);
		this.#timers.clear();
	}

	#find = (id: number) => this.items.find((item) => item.id === id);

	#start(id: number, failAt?: number) {
		this.#stop(id);
		let elapsed = 0;
		const timer = setInterval(() => {
			const item = this.#find(id);
			if (!item) return this.#stop(id);
			elapsed += tick;
			if (elapsed < wait) return;
			const progress = Math.min((item.progress ?? 0) + Math.max(bytesPerTick / item.size, 0.01), 1);
			if (failAt !== undefined && progress >= failAt) {
				item.status = 'error';
				item.error = 'Connection lost';
				item.progress = undefined;
				this.#stop(id);
			} else if (progress >= 1) {
				item.status = 'ready';
				item.progress = undefined;
				this.#stop(id);
			} else {
				item.progress = progress;
			}
		}, tick);
		this.#timers.set(id, timer);
	}

	#stop(id: number) {
		clearInterval(this.#timers.get(id));
		this.#timers.delete(id);
	}
}
