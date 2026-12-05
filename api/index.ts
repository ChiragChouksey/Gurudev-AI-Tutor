let appPromise: Promise<import('express').Express> | null = null;

function getApp() {
  if (!appPromise) {
    appPromise = import('../server/src/index.js').then((m) => m.default as import('express').Express);
  }
  return appPromise;
}

export default async function handler(req: unknown, res: unknown) {
  const app = await getApp();
  return (app as (q: unknown, s: unknown) => unknown)(req, res);
}
