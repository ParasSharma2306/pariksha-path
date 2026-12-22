/// <reference types="vite/client" />
declare const __SHOW_UNREVIEWED__: boolean
declare module 'virtual:packs' {
  const packs: import('./engine/types').PackInfo[]
  export default packs
}
