/** Hosts a network scan found, for the import example. */

const roles = ['web', 'api', 'db', 'cache', 'queue', 'worker'];

export const found = Array.from({ length: 42 }, (_, index) => {
	const role = roles[index % roles.length];
	const number = String(Math.floor(index / roles.length) + 1).padStart(2, '0');
	return {
		address: `10.0.4.${index + 11}`,
		name: `${role}-${number}`,
		status: index % 5 === 0 ? 'In another group' : 'New'
	};
});
