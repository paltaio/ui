import { error } from '@sveltejs/kit';
import { docs, markdown } from '../docs.js';
import type { RequestHandler } from './$types.js';

export const GET: RequestHandler = ({ params }) => {
	const doc = docs.find(({ name }) => name === params.doc);
	if (!doc) error(404, `No doc named ${params.doc}`);
	return markdown(doc.body);
};
