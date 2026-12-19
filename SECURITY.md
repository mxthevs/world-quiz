# Security policy

## Supported versions

Only the latest version on `main` (and the deployed site built from it) receives fixes.

## Reporting a vulnerability

Please **do not** open a public issue for security problems.

Report it privately through GitHub: open the repository's **Security** tab and choose **Report a vulnerability**. Include the steps to reproduce, the impact, and any suggested fix.

You can expect an acknowledgement within a few days. Once the issue is confirmed, we will work on a fix and publish an advisory crediting you, unless you prefer to stay anonymous.

## Scope

World Quiz is a static site with no backend and no accounts; all user data stays in the browser's `localStorage`. Relevant reports include, for example, cross-site scripting, issues in the service worker cache, and vulnerable dependencies that affect the built site or the build pipeline.
