# Security

This is a personal portfolio project. It is not deployed, and the cloud estate
its infrastructure code describes has been torn down; there is no running
service to attack, and no user data is held anywhere.

## Reporting

If you find something in the code that you believe would be exploitable in a
deployment — an authorization gap, an injection path, a misconfigured control
in the infrastructure modules — please report it privately through GitHub's
private vulnerability reporting form:

<https://github.com/GA-GCP/f1-visualizer/security/advisories/new>

The same form is the **Report a vulnerability** button on this repository's
Security tab, and
[GitHub's guide](https://docs.github.com/en/code-security/how-tos/report-and-fix-vulnerabilities/report-privately)
walks through it. Please do not open a public issue or pull request for a
vulnerability before it is fixed. Reports are read and answered by the
repository owner.

Please include the file and line, the commit you looked at, and what an
attacker would gain. A proof of concept against a local checkout is welcome;
there is no hosted target to test against.

## What happens after a report

- **Acknowledgement** within 14 days.
- **Assessment** within 30 days: whether the report describes a
  vulnerability, and how severe it is, discussed with you in the private
  advisory.
- **A fix** on `main` within 90 days of the report for a confirmed
  vulnerability, sooner where the severity calls for it.
- **Coordinated disclosure.** The advisory is published when the fix reaches
  `main`, or at 90 days if no fix has, and credits you unless you ask not to
  be named. Please keep the details private until then.

## Scope

- `backend/` — the five Spring Boot services and four commons modules
- `frontend/` — the React single-page application
- `infrastructure/` — the OpenTofu modules and Terragrunt units
- `cloudbuild/` and `.github/` — the delivery pipelines

Only `main` is maintained. Dependency advisories are handled by Dependabot
and the `pnpm audit`, Trivy, Dependency Review and SBOM gates described in the
README; there is no need to report a published CVE in a pinned dependency
unless the gates missed it.

## What is already in place

The controls the code relies on are documented in the README's
[Security Architecture](README.md#security-architecture) section, and the
reviews that shaped them are in [`docs/audits/`](docs/audits/).
