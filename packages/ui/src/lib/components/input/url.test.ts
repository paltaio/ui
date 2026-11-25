import { describe, expect, test } from 'vitest';
import { completeUrl } from './url.js';

describe('completeUrl', () => {
	test('puts https:// before a bare host, keeping its case, port, path, query and fragment', () => {
		const hosts = [
			'example.com',
			'example.com/path?q=1#top',
			'www.example.com',
			'Example.COM',
			'example.com:8080',
			'localhost',
			'LocalHost:3000',
			'localhost:3000',
			'192.168.1.10',
			'192.168.1.10:8080/status',
			'[::1]:8080',
			'[::1]',
			'bücher.de',
			'example.com.',
			'a.b'
		];
		for (const host of hosts) expect(completeUrl(host), host).toBe(`https://${host}`);
	});

	test('trims ASCII whitespace from both ends first', () => {
		expect(completeUrl('  example.com  ')).toBe('https://example.com');
		expect(completeUrl('\texample.com\n')).toBe('https://example.com');
	});

	test('leaves a value with a scheme alone', () => {
		for (const value of [
			'https://example.com',
			'HTTP://example.com',
			'ftp://files.example.com',
			'mailto:ops@example.com',
			'tel:+15550100',
			'com.example.app:/oauth2redirect/example-provider',
			'http://'
		])
			expect(completeUrl(value), value).toBeNull();
	});

	test('leaves paths, addresses, single labels and other values that are not a host alone', () => {
		for (const value of [
			'/status',
			'./status',
			'//example.com',
			'ops@example.com',
			'intranet',
			'example',
			'exa mple.com',
			'1.5',
			'999.1.1.1',
			'',
			'   '
		])
			expect(completeUrl(value), JSON.stringify(value)).toBeNull();
	});

	test('leaves a host alone when its port is not 1 to 5 digits', () => {
		for (const value of ['localhost:123456', 'example.com:', 'example.com:abc'])
			expect(completeUrl(value), value).toBeNull();
	});
});
