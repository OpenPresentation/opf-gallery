import cache from "@/data/layout-examples.json";

export interface LayoutExampleRegion {
	name: string;
	x: number;
	y: number;
	width: number;
	height: number;
}

export interface LayoutExplorerItem {
	id: string;
	title: string;
	description: string;
	document: Record<string, unknown>;
	preview: string;
	regions?: LayoutExampleRegion[];
	notice?: string;
}

/** Copyable OPF and the exact preview generated from it; catalog records stay package-owned. */
export const LAYOUT_EXAMPLES_NOTICE = cache.notice;

export function getLayoutExamples(): LayoutExplorerItem[] {
	return structuredClone(cache.examples) as LayoutExplorerItem[];
}

export function getLayoutExplorerItem(id: string): LayoutExplorerItem {
	const item = cache.examples.find((example) => example.id === id);
	if (!item) throw new Error(`Unknown layout example: ${id}`);
	return {
		...structuredClone(item),
		notice: LAYOUT_EXAMPLES_NOTICE,
	} as LayoutExplorerItem;
}
