export interface WildcardExclusion {
	type: 'wildcard';
	pattern: string;
}

export type ExclusionRule = WildcardExclusion;
