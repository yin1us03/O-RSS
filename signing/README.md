<!-- SPDX-FileCopyrightText: 2026 Eugenio Moreta Villar (Yin1us) -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

# Code signing (SignPath Foundation)

Windows releases of O-RSS are code-signed through [SignPath.io](https://about.signpath.io) with a certificate issued to [SignPath Foundation](https://signpath.org). Signing runs only in GitHub Actions (`.github/workflows/code-signing.yml`) on GitHub-hosted runners; the signing key stays in SignPath's HSM and is never available locally.

The signer shown in Windows is **SignPath Foundation**. The public Code signing policy is in the [README](../README.md#code-signing-policy).

## 1. Apply to SignPath Foundation

Apply at <https://signpath.org/apply>. Suggested application details:

- **Project name:** O-RSS
- **Repository:** <https://github.com/yin1us03/O-RSS>
- **License:** GPL-3.0-or-later (OSI-approved)
- **Maintainer / Approver:** Eugenio Moreta Villar (@yin1us03)
- **Description:** Fast, private, local-first desktop RSS reader for Windows x64 built with Electron, React, TypeScript and SQLite. Bilingual English/Spanish, NSIS installer, no accounts, no telemetry. All data is stored locally.
- **Current release:** v1.0.0 (<https://github.com/yin1us03/O-RSS/releases/tag/v1.0.0>)
- **Signed artifact:** Windows x64 NSIS installer `O-RSS-Setup-<version>.exe`
- **Build workflow:** `.github/workflows/code-signing.yml` (`windows-latest`, GitHub-hosted runner)
- **Code signing policy:** see README.md

## 2. Configure SignPath.io after approval

1. Sign in to SignPath.io and open the organization.
2. Add the **GitHub.com** trusted build system and link it to the project. Install the [SignPath GitHub App](https://github.com/apps/signpath) on `yin1us03/O-RSS` (needed for audit log evaluation).
3. Create an Open Source Code Signing project with slug `o-rss`.
4. Create a signing policy with slug `release-signing` using the SignPath Foundation certificate and manual approval by the project Approver.
5. Create an artifact configuration with slug `o-rss-installer` and paste the contents of [`artifact-configuration.xml`](artifact-configuration.xml).
6. Create an API token with submitter permission for the project and signing policy.

In GitHub: **Settings → Secrets and variables → Actions**

- Secret `SIGNPATH_API_TOKEN`: the SignPath API token.
- Variable `SIGNPATH_ORG_ID`: the SignPath organization ID.

The slugs `o-rss`, `release-signing` and `o-rss-installer` are referenced in `.github/workflows/code-signing.yml`. If different slugs are used in SignPath, update the workflow.

## 3. Sign and publish v1.0.0

1. Go to **Actions → Code signing → Run workflow** on `main` (a pushed `v*` tag also triggers it).
2. When the workflow reaches **Submit signing request to SignPath**, open the signing request in SignPath and approve it as Approver. The workflow waits up to 60 minutes for approval and signing.
3. The workflow verifies the Authenticode signature, checks that the signer is SignPath Foundation, and replaces `O-RSS-Setup-1.0.0.exe` on release `v1.0.0` (`gh release upload --clobber`). The signed installer is also kept as a workflow artifact for 7 days.
4. Verify locally (optional):
   ```powershell
   Get-AuthenticodeSignature .\O-RSS-Setup-1.0.0.exe |
     Format-List Status, StatusMessage, SignerCertificate, TimeStamperCertificate
   ```

Local builds (`npm run electron:build:win`) still produce an unsigned installer. Only the GitHub Actions workflow signs releases.
