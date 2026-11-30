export interface Pool {
	name: string;
	/** The regions the pool's nodes run in. */
	regions: string[];
	nodes: number;
}

/** Storage pools with the regions they span and their node counts. */
export const pools: Pool[] = [
	{ name: 'pool-fast', regions: ['eu-west', 'eu-north'], nodes: 24 },
	{ name: 'pool-archive', regions: ['us-east', 'ap-south'], nodes: 140 },
	{ name: 'pool-scratch', regions: ['ap-south'], nodes: 6 },
	{ name: 'pool-logs', regions: ['us-east', 'eu-west'], nodes: 12 }
];
