// fontkit 3 ships no types. @cantoo/pdf-lib only needs `create`, which it
// types itself as its `Fontkit` interface.
declare module 'fontkit' {
  import type { Fontkit } from '@cantoo/pdf-lib';
  export const create: Fontkit['create'];
}
