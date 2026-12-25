import { existsSync, readFileSync } from 'node:fs';

// The landing route's first load is the number that matters, and it is not a
// glob: after code splitting, `dist/assets/*.js` also sums lazy route chunks
// that no single page ever downloads. index.html lists exactly the chunks the
// browser fetches before anything renders, so read them from there.
function firstLoadChunks() {
  if (!existsSync('dist/index.html')) {
    throw new Error(
      'Run a build first: pnpm build --mode dev (a bare `pnpm build` loads no .env and dead-codes Auth0 out).',
    );
  }
  const html = readFileSync('dist/index.html', 'utf8');
  return [...html.matchAll(/assets\/([^"']+\.js)/g)].map((m) => `dist/assets/${m[1]}`);
}

export default [
  {
    // 250 -> 255 kB  @auth0/auth0-react 2.25.0; the auth0 chunk is a
    //                first-load chunk, so the +2.8 kB gz recorded under the
    //                total budget below lands here too (250.2 kB in CI).
    // 255 -> 260 kB  framer-motion 14.0.0 -> 14.5.0; the eager motion chunks
    //                are first-load chunks, so the +3.7 kB gz recorded under
    //                the total budget below lands here too (256.5 kB in CI).
    // 260 -> 265 kB  the frontend-prod group (#201); axios, auth0 and the
    //                eager motion chunks are all first-load chunks, so +4.3 kB
    //                of the +4.6 kB gz recorded under the total budget below
    //                lands here too (260.75 kB in CI).
    // 265 -> 270 kB  framer-motion 14.14.0 -> 15.0.2. +3.2 kB gz, measured
    //                per chunk, all in the eager motion chunks: 15.0 adds
    //                adaptive acceleration to the core path the motion
    //                component imports. The lazy feature chunk is 0.5 kB
    //                smaller, so the total below moves +2.7 kB. The minor
    //                and patch bumps before it add 0.3 kB to the entry
    //                chunk. 265.1 kB locally.
    // 270 -> 275 kB  @auth0/auth0-react 2.31.0 -> 2.32.0; the auth0 chunk is a
    //                first-load chunk, so the +4.3 kB gz recorded under the
    //                total budget below lands here too. framer-motion 15.0.3
    //                takes 1.2 kB back out (271.7 kB in CI, 271.2 locally).
    name: 'first load — public landing route',
    path: firstLoadChunks(),
    limit: '275 kB',
    gzip: true,
  },
  {
    // Raised seven times, each time for a named and measured trade rather than to
    // make a failing gate pass. This budget exists to catch a stray
    // dependency, not to absorb one, so each raise records its reason:
    //
    //   380 -> 390 kB  runtime validation at the API boundary (~7 kB gz)
    //   390 -> 405 kB  React Compiler (+14.7 kB gz, measured per chunk:
    //                  VersusMode +4.2, Home +3.9, entry +3.0, the rest
    //                  spread across 41 compiled components / 988 cache
    //                  slots). Vendor chunks are byte-identical — the
    //                  compiler does not touch node_modules.
    //   405 -> 415 kB  React 19.3.0 (+8.7 kB gz, all of it in the react
    //                  vendor chunk: 70.2 -> 78.8 kB for <ViewTransition/>,
    //                  Fragment refs and browser() landing in react-dom).
    //                  Every other chunk is byte-identical. First load moved
    //                  237.6 -> 246.2 kB and stays under its own budget.
    //   415 -> 425 kB  @auth0/auth0-react 2.25.0 (the frontend-prod
    //                  Dependabot group). Its ESM bundle inlines its own
    //                  copy of auth0-spa-js — the app never imports spa-js
    //                  directly, so the lockfile's newer spa-js is installed
    //                  but never bundled — and the re-bundled 2.25 client is
    //                  +2.8 kB gz (published bundle 67.0 -> 69.8 kB; here it
    //                  is the 61.2 kB auth0 chunk after rolldown). It is
    //                  methods on the one exported client class, so nothing
    //                  tree-shakes. The other five bumps in the group are
    //                  patch/minor and net out within the remainder: the
    //                  total landed at 417.9 kB in CI (416.8 locally).
    //   425 -> 430 kB  framer-motion 14.0.0 -> 14.5.0 (the frontend-prod
    //                  Dependabot group, #195). +4.2 kB gz, measured per
    //                  chunk: the eager motion chunks +3.7, the lazy
    //                  feature chunk +0.4. 14.1-14.5 grow the core
    //                  component path (hardware-accelerated independent
    //                  transforms, scoped animations, JS drag), which the
    //                  motion component imports, so nothing tree-shakes.
    //                  The other four bumps in the group net out to ~0.
    //                  The total landed at 424.9 kB in CI (423.8 locally).
    //   430 -> 435 kB  the frontend-prod Dependabot group (#201). +4.6 kB
    //                  gz, measured one bump at a time: axios 1.20.0 ->
    //                  1.21.0 +2.5 (all in the entry chunk), @auth0/auth0-react
    //                  2.28.2 -> 2.29.0 +1.0 (the auth0 chunk; 2.29 adds the
    //                  passkey methods to useAuth0()), framer-motion 14.5.0 ->
    //                  14.7.1 +1.1 (eager motion chunks +0.8, the lazy feature
    //                  chunk +0.3). react-query and react-router-dom are ~0.
    //                  The total landed at 429.4 kB in CI (428.4 locally).
    //   435 -> 440 kB  the frontend-prod Dependabot group (#313). +4.8 kB
    //                  gz, measured one bump at a time: @auth0/auth0-react
    //                  2.31.0 -> 2.32.0 +4.3, all in the auth0 chunk, and
    //                  framer-motion 15.0.2 -> 15.0.3 +0.5. react-query is
    //                  ~0. auth0-react ships as one bundled file with its
    //                  own copy of auth0-spa-js inside, and the growth is
    //                  in that client, which nothing here can split or
    //                  tree-shake. The total landed at 436.9 kB in CI
    //                  (436.0 locally). The frontend-dev group (#312) takes
    //                  1.9 kB back, 1.4 of it on first load, which would
    //                  leave both a few hundred bytes over the old limits.
    //
    // This is the total across *all* chunks, most of which are lazy route
    // chunks behind the login. The number a first-time visitor actually
    // feels is the first-load budget above. Built with the compiler off, the
    // app is 3.5 kB smaller on first load and 19.2 kB smaller in total: what
    // the compiler costs now that it compiles every component, up from the
    // 14.7 kB measured when it was added.
    name: 'total JS shipped (all chunks)',
    path: 'dist/assets/*.js',
    limit: '440 kB',
    gzip: true,
  },
];
