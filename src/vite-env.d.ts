/// <reference types="vite/client" />

declare module '@fontsource-variable/golos-text';

declare module 'flubber' {
  export function interpolate(
    fromShape: string,
    toShape: string,
    options?: { maxSegmentLength?: number },
  ): (t: number) => string
}
