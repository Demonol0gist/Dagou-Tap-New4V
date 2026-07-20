/// <reference types="vite/client" />

declare module '*.vue' {
  import type { DefineComponent } from 'vue'
  const component: DefineComponent<object, object, unknown>
  export default component
}

interface ToySdk {
  navigate(params: { type: string; id: string }): Promise<void>
}

interface Window {
  toy?: ToySdk
  webkitAudioContext?: typeof AudioContext
}
