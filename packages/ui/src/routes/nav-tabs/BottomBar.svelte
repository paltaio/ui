<script lang="ts">
	import { Dialog, ListRow, ListRowList, NavTabs, type NavTabsBarItem } from '#lib';
	import {
		iconActivity,
		iconHome,
		iconList,
		iconMembers,
		iconMore,
		iconScreen,
		iconSettings,
		iconUser
	} from '#lib/icons/index.js';
	import { route } from '../route.js';
	import PhoneFrame from './PhoneFrame.svelte';

	const names: Record<string, string> = {
		'#overview': 'Overview',
		'#tasks': 'Tasks',
		'#sessions': 'Sessions',
		'#profiles': 'Profiles',
		'#activity': 'Activity',
		'#members': 'Members',
		'#settings': 'Settings'
	};

	let current = $state('#overview');
	let moreOpen = $state(false);

	const items: NavTabsBarItem[] = $derived([
		{ href: '#overview', label: 'Overview', icon: iconHome },
		{
			href: '#tasks',
			label: 'Tasks',
			icon: iconList,
			count: 3,
			tone: 'warning',
			markLabel: '3 to review'
		},
		{ href: '#sessions', label: 'Sessions', icon: iconScreen, count: 128 },
		{
			href: '#profiles',
			label: 'Profiles',
			icon: iconUser,
			dot: true,
			tone: 'danger',
			markLabel: 'needs attention'
		},
		{ label: 'More', icon: iconMore, open: moreOpen, onSelect: () => (moreOpen = true) }
	]);

	const show = route((href) => {
		current = href;
		moreOpen = false;
	});
</script>

<PhoneFrame title={names[current]}>
	<NavTabs variant="bar" label="Main" {items} {current} onclick={show} />
</PhoneFrame>

<Dialog.Root bind:open={moreOpen}>
	<Dialog.Content side="bottom" handle closeButton onclick={show}>
		<Dialog.Header><Dialog.Title>More</Dialog.Title></Dialog.Header>
		<Dialog.Body style="--palta-dialog-body-start: var(--palta-space-5)">
			<ListRowList label="More pages">
				<ListRow
					href="#activity"
					title="Activity"
					icon={iconActivity}
					selected={current === '#activity'}
				/>
				<ListRow
					href="#members"
					title="Members"
					icon={iconMembers}
					selected={current === '#members'}
				/>
				<ListRow
					href="#settings"
					title="Settings"
					icon={iconSettings}
					selected={current === '#settings'}
				/>
			</ListRowList>
		</Dialog.Body>
	</Dialog.Content>
</Dialog.Root>
