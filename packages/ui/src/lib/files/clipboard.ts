/**
 * Gives a clipboard image that came without a name the name `{name}.{subtype}`, such as
 * `Pasted image.png`. Other files come back as they are.
 */
export function nameClipboardImage(file: File, name: string) {
	if (file.name || !file.type.startsWith('image/')) return file;
	const extension = file.type.slice('image/'.length).split(/[+;]/)[0];
	return new File([file], `${name}.${extension}`, {
		type: file.type,
		lastModified: file.lastModified
	});
}
