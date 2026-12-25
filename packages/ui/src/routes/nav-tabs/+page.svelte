<script lang="ts">
	import { Button, NavTabs, PageHeader, Switch, type NavTabsBarItem, type NavTabsItem } from '#lib';
	import ComponentPage from '../ComponentPage.svelte';
	import Example from '../Example.svelte';
	import { route } from '../route.js';
	import BottomBar from './BottomBar.svelte';
	import PhoneFrame from './PhoneFrame.svelte';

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

	const library: NavTabsBarItem[] = [
		{ href: '#chats', label: 'Chats', dot: true },
		{ href: '#media', label: 'Media', count: 12 },
		{ href: '#settings', label: 'Settings' }
	];

	let libraryPage = $state('#chats');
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
</script>

<ComponentPage name="NavTabs" doc="nav-tabs">
	<Example title="Section pages">
		<div class="column">
			<PageHeader title="People" heading={3} description={summaries[peoplePage]}>
				{#snippet tabs()}
					<NavTabs
						label="People"
						items={people}
						current={peoplePage}
						onclick={route((href) => (peoplePage = href))}
					/>
				{/snippet}
			</PageHeader>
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

	<Example title="Bottom bar">
		<BottomBar />
	</Example>

	<Example title="Bottom bar without icons">
		<PhoneFrame title={library.find(({ href }) => href === libraryPage)?.label}>
			<NavTabs
				variant="bar"
				label="Library"
				items={library}
				current={libraryPage}
				onclick={route((href) => (libraryPage = href))}
			/>
		</PhoneFrame>
	</Example>
</ComponentPage>

<style>
	.column {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: var(--palta-space-4);
		inline-size: 100%;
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
</style>
