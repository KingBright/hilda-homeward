declare module 'node:fs' {
  export interface Stats {
    size: number;
    isFile(): boolean;
  }
  export function existsSync(path: string): boolean;
  export function statSync(path: string): Stats;
  export function readdirSync(path: string): string[];
  const fs: {
    existsSync: typeof existsSync;
    statSync: typeof statSync;
    readdirSync: typeof readdirSync;
  };
  export default fs;
}

declare module 'node:path' {
  export function resolve(...paths: string[]): string;
  export function join(...paths: string[]): string;
  const path: {
    resolve: typeof resolve;
    join: typeof join;
  };
  export default path;
}

declare const process: {
  cwd(): string;
};
