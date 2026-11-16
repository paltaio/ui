<script lang="ts">
	import { NavTabs, PageHeader, type NavTabsItem } from '#lib';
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

	@container (inline-size < 32rem) {
		.people > :global(.palta-nav-tabs) {
			--palta-nav-tabs-inset: calc(var(--palta-space-4) - var(--palta-space-3));
		}

		.summary {
			padding-inline: var(--palta-space-4);
		}
	}
</style>
