# Contributing to F1 Visualizer

Thank you for taking an interest. F1 Visualizer is a personal project with one
maintainer, the repository owner, who reads every issue and pull request. This guide
covers how to report a problem, how to propose a change, and what a pull request has
to pass before it can be merged.

## Reporting a bug or requesting a feature

Use [GitHub issues](https://github.com/GA-GCP/f1-visualizer/issues/new).

- **A bug report** is most useful with the commit you were on, what you ran, what you
  expected and what happened instead. Include any error output. A backend `500`
  carries a `correlationId`, which also appears in that service's log.
- **A feature request** should start with the problem it solves, before the solution
  you have in mind.
- **A security vulnerability** must not go in an issue. Report it privately, as
  [`SECURITY.md`](SECURITY.md) describes.

## Proposing a change

1. **Agree the approach first.** For anything larger than a small fix, open an issue
   so the approach can be discussed before you write the code.
2. **Fork and branch from `main`.** Keep each pull request to one concern. A branch
   name like `fix/stomp-reconnect` or `feat/sector-times` helps, but nothing checks it.
3. **Open the pull request against `main`** and fill in the
   [template](.github/pull_request_template.md): what changes, why, and how you
   verified it. "Tested locally" is not verification. Say what you ran and what you
   saw.
4. **Get it to mergeable.** The repository's rules for `main` require both of these:
   - **The `PR Checks result` check passes.** It stands for every job in
     [`pr-checks.yml`](.github/workflows/pr-checks.yml). Jobs for areas a pull request
     does not touch are skipped, and a skipped job counts as passing.
   - **Every review thread is resolved.**

   The same rules block force-pushes to `main` and its deletion, so changes reach it
   only through pull requests.

### Commit messages

Every commit subject in a pull request must follow
[Conventional Commits](https://www.conventionalcommits.org/):

```text
<type>(<scope>): <summary>
```

- **Type** is one of `build`, `chore`, `ci`, `docs`, `feat`, `fix`, `perf`,
  `refactor`, `revert`, `style` or `test`.
- **Scope** is optional, for example `frontend`, `ingestion` or `infra`.
- **Breaking changes** add a `!` before the colon, such as `feat(api)!: …`, and the
  body explains the migration.
- **The body** says why the change was made. The diff already shows what changed.

The **Commit Messages** job names any subject that does not match. Reword it with
`git rebase -i` and force-push your branch.

## Coding standards

The build enforces these, so a pull request that breaks one fails PR Checks.

| Area | Standard | Check | Fix |
| --- | --- | --- | --- |
| Java | google-java-format, AOSP style, through Spotless | `./mvnw -B verify` | `./mvnw spotless:apply` |
| Java | SpotBugs with find-sec-bugs, the Maven enforcer rules, and the ArchUnit layering test | `./mvnw -B verify` | Fix the finding. A SpotBugs exclusion needs a reason in `spotbugs-exclude.xml` |
| Java | No compiler warnings: javac runs every lint check except `processing`, `deprecation` and `removal`, and a warning fails the build | `./mvnw -B verify` | Fix the warning, or suppress it with `@SuppressWarnings` on the narrowest declaration that raises it |
| TypeScript and React | Prettier | `pnpm format:check` | `pnpm format` |
| TypeScript and React | ESLint, with zero warnings allowed | `pnpm lint` | |
| TypeScript and React | TypeScript in `strict` mode | `pnpm typecheck` | |
| TypeScript and React | React Compiler compiles every component: one it cannot compile fails the build, the tests and the dev server | `pnpm build` or `pnpm test:coverage` | Rewrite the code the error names, or opt the component out with a `"use no memo"` directive and a comment saying why |
| Infrastructure | `tofu fmt` and `terragrunt hcl fmt` formatting, tflint, terraform-docs and Trivy | PR Checks, or locally `pre-commit run --all-files` | `pre-commit install` runs the hooks on every commit |
| Project rules | The Semgrep rules in [`.semgrep/`](.semgrep/). A new rule ships with a fixture it must flag | `semgrep --test .semgrep` | |
| Every file | [`.editorconfig`](.editorconfig): UTF-8, LF, final newline | Your editor | |

Comments explain why a line exists rather than restating what it does.

## Tests

**Every change in behaviour comes with tests in the same pull request.** A bug fix
comes with a test that fails without the fix. New functionality, such as an endpoint,
a page, a hook or a pipeline step, comes with tests in the suite that covers its
layer. The [Testing](README.md#testing) section of the README describes each suite.

Coverage has a floor, and PR Checks fails a pull request that drops below it:

| Code | Floor |
| --- | --- |
| Backend, measured across every module by JaCoCo in `f1v-coverage` | 75% of lines, 64% of branches |
| Frontend, measured by Vitest | 89% of statements, 76% of branches, 77% of functions, 89% of lines |

Raising a floor is welcome. Lowering one needs a reason in the pull request.

## Running the checks locally

The [Quick Start](README.md#quick-start-local-development) lists the tools to install.

Backend, from `backend/`:

```bash
./mvnw -B clean verify                                      # every module: format, tests, coverage, SpotBugs
./mvnw -B clean verify -pl f1v-service-user -am             # one service and the commons modules it uses
```

In CI a skipped test fails the backend job. Locally, `ReplayRedisIntegrationTest` skips when Docker is not running, so start Docker to run every test CI runs.

Only the first command checks the coverage floor. The floor is measured across every module, so a build with `-pl` leaves it out, and with `-DskipTests` there is nothing to measure.

Frontend, from `frontend/`:

```bash
pnpm install
pnpm format:check && pnpm lint && pnpm typecheck
pnpm test:coverage                                          # unit tests, with the coverage floors applied
pnpm build && pnpm size                                     # the production bundle and its size budget
pnpm test:e2e                                               # Selenium in Chrome, desktop and Pixel 7
```

## Changing an external interface

The REST contracts in [`docs/api/`](docs/api/README.md) are generated from the
controllers, and each REST service's `OpenApiDocumentTest` fails when its contract
is out of date. After changing a controller, or a type one accepts or returns,
regenerate the contracts from `backend/` and commit them with the change:

```bash
./mvnw -B test -Dtest=OpenApiDocumentTest -Dsurefire.failIfNoSpecifiedTests=false -Dapi-docs.write=true
```

A change to a STOMP topic or packet updates the topic table in
[`docs/api/README.md`](docs/api/README.md) and the schemas in
[`frontend/src/api/schemas.ts`](frontend/src/api/schemas.ts).

If a change alters behaviour that the README or anything under `docs/` describes,
update the description in the same pull request.

## Infrastructure changes

PR Checks posts a `terragrunt plan` for each environment on the pull request. Read it,
and call out in the description anything it destroys or replaces.

## Licence

By contributing, you agree that your contribution is licensed under the
[MIT License](LICENSE) that covers the project.
