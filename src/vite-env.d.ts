/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Base URL of the Chat Mock API, e.g. https://mock-api-production-3d66e068.up.railway.app */
  readonly VITE_API_BASE_URL: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
