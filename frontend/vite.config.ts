import react from '@vitejs/plugin-react';
// From vitest/config, not vite: this file now owns the test config too, so the
// two cannot drift. They already had — vitest.config.ts carried its own copy of
// the alias, the plugin and the build-stamp defines, and a change to any of
// them had to be made twice or silently apply to only one of build and test.
import { defineConfig } from 'vitest/config';

export default defineConfig({
  // React Compiler, via the Rust `oxc-transform-react` port rather than Babel:
  // the rolldown pipeline has no Babel in it, and adding one back for this would
  // cost more build time than the compiler saves at runtime.
  //
  // The installed `oxc-transform-react` is newer than the range the plugin
  // declares for it, on purpose: pnpm-workspace.yaml says why.
  //
  // It auto-memoises the render-identity churn that the manual useMemo/useCallback
  // in RaceSimulator and VersusMode only partly covered — inline handlers, `sx`
  // object literals, unmemoised children. Those manual memos are kept: the
  // compiler validates them (`preserve-manual-memoization`) rather than ignoring
  // them, so a hand-written dependency array that disagrees with the code is a
  // build error instead of a stale render.
  //
  // `panicThreshold: 'all_errors'` is what makes it one. Without it, everything
  // the compiler finds is a warning in the log, and the component it was found
  // in is left uncompiled: five were, four of them the RaceSimulator and
  // VersusMode children this was turned on for. Now a component the compiler
  // cannot compile fails the build, the tests and the dev server, naming the
  // line and the reason. Rewrite it, or opt the component out with a
  // "use no memo" directive and a comment saying why. `reportDiagnostics`
  // still prints anything short of an error.
  plugins: [
    react({ compiler: { panicThreshold: 'all_errors', reportDiagnostics: true } }),
    {
      // The same version buildInfo.ts publishes to the console and
      // window.__F1V__, in a form readable without running any JavaScript —
      // `curl -s <url> | grep version` is what support and the deploy smoke
      // test actually have to hand.
      name: 'f1v:build-stamp-meta',
      transformIndexHtml: () => [
        {
          tag: 'meta',
          attrs: { name: 'version', content: process.env.APP_VERSION ?? 'local' },
          injectTo: 'head' as const,
        },
      ],
    },
  ],
  // Reads the `paths` in tsconfig.app.json rather than restating the alias.
  // The old form used `__dirname`, which does not exist in a "type": "module"
  // package — it worked only because Vite's bundling config loader injected a
  // shim, and Vite 8 warns on every build that its native loader will not.
  resolve: { tsconfigPaths: true },
  // Substituted into the bundle at build time. Cloud Build knows the commit
  // but never passed it to Vite, so nothing in the served page said which build
  // it was — see src/lib/buildInfo.ts for where these surface.
  //
  // SOURCE_DATE_EPOCH is the reproducible-builds convention: when the pipeline
  // sets it from the commit timestamp, two builds of the same commit produce
  // byte-identical output instead of differing only in this string.
  define: {
    __APP_VERSION__: JSON.stringify(process.env.APP_VERSION ?? 'local'),
    __BUILD_TIME__: JSON.stringify(
      process.env.SOURCE_DATE_EPOCH
        ? new Date(Number(process.env.SOURCE_DATE_EPOCH) * 1000).toISOString()
        : new Date().toISOString(),
    ),
  },
  build: {
    // Stated rather than inherited from Vite's `baseline-widely-available`
    // default, which moves between releases. This matches the ES2022 in
    // tsconfig.app.json, so the type checker and the bundler agree on what
    // syntax is allowed to survive.
    target: 'es2022',
    // 'hidden' emits the maps but omits the //# sourceMappingURL comment, so a
    // browser never fetches them and a stack trace can still be symbolicated
    // from an archived copy. They are kept out of the served image by
    // .dockerignore and refused by nginx as well — see nginx.conf.
    sourcemap: 'hidden',
    rolldownOptions: {
      output: {
        // `entriesAware` names its subgroups `group~entry~entry~...`, which
        // produces 90-character filenames that leak route names into URLs.
        // Keep the group prefix and let the hash do the disambiguating.
        chunkFileNames: (chunk: { name: string }) => `assets/${chunk.name.split('~')[0]}-[hash].js`,
        // Vite 8 / rolldown: this replaces Rollup's `manualChunks`.
        //
        // The point is cache lifetime, not chunk count: with one bundle every
        // deploy invalidated all vendor code, so a returning user re-downloaded
        // React, MUI, d3 and Auth0 to pick up an app-only change. Splitting them
        // out keeps their hashes stable across app-only deploys.
        //
        // `[\\/]` rather than `/` so the patterns also match on Windows, and each
        // alternation is anchored with a trailing separator so `react` does not
        // also swallow `react-router-dom`.
        codeSplitting: {
          // `entriesAware` keeps the vendor grouping from undoing the route
          // splitting: without it, every @mui module in the build lands in one
          // chunk that the public route statically preloads, so Dialog,
          // Autocomplete and Slider — reachable only from lazy routes — ship
          // before login anyway. With it, modules shared by all entries stay in
          // the common chunk and the rest follow the routes that use them.
          // The merge threshold stops that producing a spray of tiny chunks; the
          // mui group goes without it, for the reason given there.
          groups: [
            {
              name: 'react',
              test: /node_modules[\\/](react|react-dom|scheduler|react-router|react-router-dom)[\\/]/,
              entriesAware: true,
              entriesAwareMergeThreshold: 20_000,
            },
            {
              // Emotion and Popper are MUI's own runtime; they version together
              // with it, so they belong in the same chunk.
              //
              // No merge threshold here. Merging goes by size alone, so a 2 kB
              // piece the landing page needs can be folded in with lazy-only
              // code, and the entry then preloads everything that code imports.
              // Measured: with 20_000 the public route also loaded the 47 kB
              // Autocomplete chunk (316 kB first load, against 267 kB without).
              name: 'mui',
              test: /node_modules[\\/](@mui|@emotion|@popperjs)[\\/]/,
              entriesAware: true,
              entriesAwareMergeThreshold: 0,
            },
            {
              name: 'auth0',
              test: /node_modules[\\/]@auth0[\\/]/,
              entriesAware: true,
              entriesAwareMergeThreshold: 20_000,
            },
            {
              // `entriesAware` is what makes the LazyMotion split in App.tsx
              // real. Measured with it off: framer-motion collapses back into a
              // single 43.8 kB gz chunk that the entry preloads, and the dynamic
              // import of the feature bundle buys 1 kB instead of 14.
              name: 'motion',
              test: /node_modules[\\/](framer-motion|motion-dom|motion-utils)[\\/]/,
              entriesAware: true,
              entriesAwareMergeThreshold: 20_000,
            },
            {
              // d3 ships as ~30 scoped packages plus a few shared helpers.
              name: 'd3',
              test: /node_modules[\\/](d3(-[a-z0-9]+)?|internmap|delaunator|robust-predicates)[\\/]/,
              entriesAware: true,
              entriesAwareMergeThreshold: 20_000,
            },
            {
              // Only reachable behind the auth guard. sockjs-client used to be
              // matched here too; it went with the native-WebSocket change and
              // the pattern went stale, which is the kind of thing that stops a
              // reader trusting any of these.
              name: 'realtime',
              test: /node_modules[\\/]@stomp[\\/]/,
              entriesAware: true,
              entriesAwareMergeThreshold: 20_000,
            },
          ],
        },
      },
    },
  },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: './src/test/setup.ts',
    include: ['src/**/*.{test,spec}.{ts,tsx}'],
    // Reuse one jsdom per worker instead of building 38 of them, which was
    // ~35% of wall time.
    //
    // NOT `isolate: false`: that shares the module graph across files too, and
    // userApi.test.ts then resolves the real axios client instead of its
    // vi.mock, hanging until the 5 s timeout. vmThreads keeps per-file module
    // isolation and still avoids the per-file environment cost.
    pool: 'vmThreads',
    css: false,
    restoreMocks: true,
    reporters: process.env.GITHUB_ACTIONS ? ['default', 'github-actions'] : ['default'],
    // e2e/ is the browser tests', under vitest.e2e.config.ts: they need the
    // servers e2e/servers.ts starts and a Chrome, which this run has neither of.
    exclude: ['e2e/**', 'node_modules/**', 'dist/**'],
    coverage: {
      provider: 'v8',
      // json-summary feeds the coverage table on PR Checks' summary page.
      reporter: ['text-summary', 'html', 'lcov', 'json-summary'],
      // `include` is the point of the exercise, and Vitest 5 removed the old
      // `all` flag in favour of it: with an explicit include, every matching
      // file is reported whether or not a test imported it. Without one, v8
      // reports only on files some test touched — so an untested 300-line
      // component does not lower coverage, it simply is not counted, and the
      // number stays green while the gap grows.
      include: ['src/**/*.{ts,tsx}'],
      exclude: [
        'src/**/__tests__/**',
        'src/test/**',
        'src/**/*.d.ts',
        // The composition root. It wires modules together and is exercised by
        // the browser tests (e2e/) rather than by unit tests; counting it would
        // measure how much of createRoot is reachable from jsdom.
        'src/main.tsx',
        // Four lines re-exporting framer's feature bundle.
        'src/motionFeatures.ts',
      ],
      // Set roughly a point under the measured values (90.2 / 78.0 / 78.1 /
      // 90.7) rather than at them: a threshold with no slack fails on an honest
      // refactor and gets lowered, and a threshold that gets lowered on contact
      // is not a threshold. Still tight enough that an untested component of
      // any size trips it.
      thresholds: {
        statements: 89,
        branches: 76,
        functions: 77,
        lines: 89,
      },
    },
  },
  server: {
    port: 5173,
    proxy: {
      // 1. INGESTION (Port 8081)
      '/api/v1/ingestion': { target: 'http://localhost:8081', changeOrigin: true, secure: false },
      // 2. ANALYSIS (Port 8082)
      '/api/v1/analysis': { target: 'http://localhost:8082', changeOrigin: true, secure: false },
      // 3. USER PROFILES (Port 8083)
      '/api/v1/users': { target: 'http://localhost:8083', changeOrigin: true, secure: false },

      // WEBSOCKETS (Port 8080)
      '/ws': {
        target: 'http://localhost:8080',
        ws: true,
        changeOrigin: true,
        secure: false,
      },
    },
  },
});
