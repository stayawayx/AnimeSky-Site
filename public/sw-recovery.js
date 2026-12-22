// Loaded by the generated Workbox service worker, right after sw-build-<id>.js
// has set `self.__ANIMESKY_BUILD` to the build the worker was deployed with.
//
// A deploy can leave an already-open tab on the previous build. That tab is
// reloaded only when it really is out of date: the worker asks every page
// which build it runs and tells a page on an older one to load again — once
// per deployment.
const REQUEST = 'animesky:sw-build-request'; // worker → page: which build are you on?
const VERDICT = 'animesky:sw-build'; // worker → page: you are behind, load again
const REPORT = 'animesky:page-build'; // page → worker: the build this page runs
const REPLY_WAIT_MS = 5000;

// Pages asked to report back, by client id.
const asked = new Map();

function recover(client) {
  return new Promise((resolve) => {
    let running = false;
    asked.set(client.id, () => {
      running = true;
    });
    try {
      client.postMessage({ type: REQUEST });
    } catch {
      // Unreachable page — handled by the navigation below.
    }
    setTimeout(() => {
      asked.delete(client.id);
      resolve(running);
    }, REPLY_WAIT_MS);
  }).then((running) =>
    running ? undefined : client.navigate(client.url).catch(() => undefined),
  );
}

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      try {
        await self.clients.claim();
        const windows = await self.clients.matchAll({
          type: 'window',
          includeUncontrolled: true,
        });
        await Promise.all(windows.map(recover));
      } catch {
        // Navigation support varies; app-level recovery still applies.
      }
    })(),
  );
});

self.addEventListener('message', (event) => {
  const source = event.source;
  if (event.data?.type !== REPORT || !source || !('id' in source)) return;
  asked.get(source.id)?.();
  if (self.__ANIMESKY_BUILD && event.data.build !== self.__ANIMESKY_BUILD) {
    source.postMessage({ type: VERDICT, build: self.__ANIMESKY_BUILD });
  }
});
