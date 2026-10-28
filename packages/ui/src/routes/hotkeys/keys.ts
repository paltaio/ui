import { defineHotkey } from '#lib';

export const send = defineHotkey({ id: 'editor.send', keys: 'mod+enter', label: 'Send' });
export const clear = defineHotkey({ id: 'editor.clear', keys: 'escape', label: 'Clear' });
export const insertLink = defineHotkey({ id: 'editor.link', keys: 'mod+k', label: 'Insert link' });
export const closePanel = defineHotkey({ id: 'panel.close', keys: 'escape', label: 'Close panel' });
export const tabs = [1, 2, 3].map((n) =>
	defineHotkey({ id: `panel.tab${n}`, keys: String(n), label: `Tab ${n}` })
);
export const toggleLog = defineHotkey({ id: 'app.log', keys: '`', label: 'Toggle log' });

export const outer = defineHotkey({ id: 'nested.outer', keys: 'escape', label: 'Outer' });
export const inner = defineHotkey({ id: 'nested.inner', keys: 'escape', label: 'Inner' });

export const deselect = defineHotkey({ id: 'hosts.deselect', keys: 'escape', label: 'Deselect' });
export const deploy = defineHotkey({ id: 'hosts.deploy', keys: 'mod+enter', label: 'Deploy' });
export const rename = defineHotkey({ id: 'hosts.rename', keys: 'f2', label: 'Rename' });
export const duplicate = defineHotkey({
	id: 'hosts.duplicate',
	keys: 'mod+shift+d',
	label: 'Duplicate'
});
export const save = defineHotkey({ id: 'dialog.save', keys: 'mod+enter', label: 'Save' });
