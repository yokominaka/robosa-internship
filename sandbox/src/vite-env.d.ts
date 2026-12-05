/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_COMPILE_ENDPOINT?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
