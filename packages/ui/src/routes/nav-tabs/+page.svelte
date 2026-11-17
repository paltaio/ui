<script lang="ts">
	import { Button, NavTabs, PageHeader, Switch, type NavTabsItem } from '#lib';
	import ComponentPage from '../ComponentPage.svelte';
	import Example from '../Example.svelte';

	const people: NavTabsItem[] = [
		{ href: '#members', label: 'Members' },
		{ href: '#teams', label: 'Teams' },
		{ href: '#invitations', label: 'Invitations' }
	];

	const summaries: Record<string, string> = {
		'#members': 'Members of this workspace.',
		'#teams': 'Teams in this workspace.',
		'#invitations': 'Invitations sent and not accepted yet.'
	};

	const project: NavTabsItem[] = [
		{ href: '#overview', label: 'Overview' },
		{ href: '#deployments', label: 'Deployments' },
		{ href: '#logs', label: 'Logs' },
		{ href: '#snapshots', label: 'Snapshots' },
		{ href: '#access-tokens', label: 'Access tokens' },
		{ href: '#domains', label: 'Domains' }
	];

	let peoplePage = $state('#members');
	let projectPage = $state('#logs');
	const worker = $state({ page: '#overview', runs: 12, logsNew: true, webhooks: true });

	const workerItems: NavTabsItem[] = $derived([
		{ href: '#overview', label: 'Overview' },
		{ href: '#runs', label: 'Runs', count: worker.runs },
		{ href: '#sessions', label: 'Sessions', count: 3, markLabel: '3 open' },
		{ href: '#logs', label: 'Logs', dot: worker.logsNew },
		{ href: '#deliveries', label: 'Deliveries', count: 0 },
		...(worker.webhooks ? [{ href: '#webhooks', label: 'Webhooks', count: 1204 }] : [])
	]);

	function showWorker(href: string) {
		worker.page = href;
		if (href === '#logs') worker.logsNew = false;
	}

	function setWebhooks(on: boolean) {
		worker.webhooks = on;
		if (!on && worker.page === '#webhooks') worker.page = '#overview';
	}

	/**
	 * Stands in for an app's router: a plain primary click on a link in the row shows its page in
	 * place. Clicks with a modifier, other buttons and clicks already handled go to the browser.
	 */
	const route = (show: (href: string) => void) => (event: MouseEvent) => {
		if (event.button !== 0 || event.defaultPrevented) return;
		if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
		const link = event.target instanceof Element ? event.target.closest('a') : null;
		const href = link?.getAttribute('href');
		if (href == null) return;
		event.preventDefault();
		show(href);
	};
</script>

<ComponentPage name="NavTabs" doc="nav-tabs">
	<Example title="Section pages">
		<div class="column people">
			<PageHeader
				title="People"
				heading={3}
				description="Who can open this workspace and what they can do."
			/>
			<NavTabs
				label="People"
				items={people}
				current={peoplePage}
				onclick={route((href) => (peoplePage = href))}
			/>
			<p class="summary">{summaries[peoplePage]}</p>
		</div>
	</Example>

	<Example title="Many pages">
		<div class="column">
			<NavTabs
				label="Project"
				items={project}
				current={projectPage}
				onclick={route((href) => (projectPage = href))}
			/>
		</div>
	</Example>

	<Example title="Counts">
		<div class="column">
			<NavTabs
				label="Worker"
				items={workerItems}
				current={worker.page}
				onclick={route(showWorker)}
			/>
			<div class="options">
				<Button size="sm" onclick={() => (worker.runs += 1)}>New run</Button>
				<label class="option">
					<Switch size="sm" checked={worker.webhooks} onCheckedChange={setWebhooks} />
					Sends webhooks
				</label>
			</div>
		</div>
	</Example>
</ComponentPage>

<style>
	.column {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: var(--palta-space-4);
		inline-size: 100%;
	}

	.people {
		container-type: inline-size;
	}

	.people > :global(.palta-nav-tabs) {
		--palta-nav-tabs-inset: calc(
			var(--palta-page-header-inset, var(--palta-space-5)) - var(--palta-space-3)
		);
	}

	.summary {
		margin: 0;
		padding-inline: var(--palta-page-header-inset, var(--palta-space-5));
		color: var(--palta-color-content-secondary);
		font-size: var(--palta-text-small);
		line-height: var(--palta-leading-small);
	}

	.options {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: var(--palta-space-3);
	}

	.option {
		display: inline-flex;
		align-items: center;
		gap: var(--palta-space-2);
		color: var(--palta-color-content-secondary);
		font-size: var(--palta-text-small);
		line-height: var(--palta-leading-small);
	}

	@container (inline-size < 32rem) {
		.people > :global(.palta-nav-tabs) {
			--palta-nav-tabs-inset: calc(var(--palta-space-4) - var(--palta-space-3));
		}

		.summary {
			padding-inline: var(--palta-space-4);
		}
	}
</style>
