# minimatch-compat

minimatch 11, served in the shape that minimatch 3.x consumers import. It exists so that no copy
of minimatch below 11.0.1 is installed, which is the affected range of
[GHSA-g3hv-75wg-m249](https://github.com/advisories/GHSA-g3hv-75wg-m249) (denial of service
through globparts amplification).

## Why a shim rather than an override

Dependabot could not fix the alert, because every package that depended on minimatch capped its
range below 11. Forcing 11 with a plain override worked for some of them. It still breaks these
two:

| Consumer                 | Range    | On minimatch 11                    |
| ------------------------ | -------- | ---------------------------------- |
| `eslint-plugin-react`    | `^3.1.2` | **breaks**: calls the module as fn |
| `eslint-plugin-jsx-a11y` | `^3.1.2` | **breaks**: calls the module as fn |

minimatch 3.x exported the matcher function itself, and 11 exports a plain object, so
`require('minimatch')(path, pattern)` throws. Both plugins get this package instead, through
`overrides` in `../../pnpm-workspace.yaml`: `index.cjs` is a function that delegates to 11, with
11's API as properties.

The other consumers have since moved their own ranges to 11, and need neither an override nor
this package:

- `eslint`, `@eslint/config-array` and `@typescript-eslint/typescript-estree` took 11 through
  plain overrides until they asked for it themselves.
- `eslint-plugin-import-x` used this package until 4.19.0. Its rules imported `makeRe()`, which 11
  removed, so the shim also had an ESM entry with a `makeRe` that threw by name. 4.19.0 accepts
  11 and no longer calls `makeRe`, so both went.

## What it changes in practice

Traced over `pnpm lint` on the whole tree: none of the react or jsx-a11y rules this config turns
on call minimatch, so the shim is loaded and never called.

## Maintenance

- `version` matches the minimatch it wraps, so anything that reads the installed package as
  `minimatch` sees 11.0.3 rather than a lower number that would read as vulnerable.
  `pnpm-lock.yaml` records it by path, as `minimatch-compat@file:shims/minimatch-compat`.
- pnpm copies `file:` packages into `node_modules` at install time. After editing this
  directory, run `pnpm install --force` locally, or the old copy stays in `node_modules`.
- The Dockerfile copies `shims/` before `pnpm install` for the same reason.

## Removing it

Delete this directory and its two `file:` overrides once eslint-plugin-react and
eslint-plugin-jsx-a11y accept minimatch 11 or drop it.
