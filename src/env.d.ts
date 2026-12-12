/// <reference path="../.astro/types.d.ts" />

declare module '@active-theme';

declare module 'wawoff2' {
  export function compress(input: Uint8Array): Promise<Uint8Array>;
  export function decompress(input: Uint8Array): Promise<Uint8Array>;
}
