import type { AstroIntegration } from 'astro';

export type StaticMountSpec = string | { dir?: string; copyOnBuild?: boolean } | undefined;

export interface StarlitCoreOptions {
	sync?: boolean;
	contentDir?: string;
	strictImages?: boolean;
	subpathSafe?: boolean;
	math?: boolean;
	staticMounts?: Record<string, StaticMountSpec>;
}

export function syncContent(opts?: { projectRoot?: string; contentDir?: string; strictImages?: boolean }): Promise<void>;
export function staticMounts(mounts?: Record<string, StaticMountSpec>): AstroIntegration;
export function subpathSafe(): AstroIntegration;
export default function starlitCore(opts?: StarlitCoreOptions): AstroIntegration;
