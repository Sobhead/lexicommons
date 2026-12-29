import type { Shipped } from "./store";
export const setup: { id: string; sql: string[] }[];
export const packs: { id: string; sql: string[] }[];
export const library: Record<string, Shipped>;
