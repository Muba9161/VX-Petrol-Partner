# Contributing to Petrol Partner

How code moves from your machine to production. GitHub enforces most of these rules and rejects
anything that breaks them. The lead pushes directly instead of opening pull requests; see
[Lead workflow](#lead-workflow). Everything else, commit messages included, applies to everyone.

## The short version

1. Branch from `develop` using the [naming rules](#branch-naming).
2. Write [Conventional Commit](#commit-messages) messages.
3. Run the [local checks](#local-checks) before pushing.
4. Open a pull request into `develop`. Its **title** must be a Conventional Commit.
5. @Muba9161 reviews it. Address every comment.
6. It is **squash-merged** and the branch is deleted automatically.

Never push directly to `main` or `develop`; GitHub rejects it. Only the lead can.

The project rules in [`CLAUDE.md`](../CLAUDE.md) and the skills in
[`.claude/skills/`](../.claude/skills/) apply to every change: code quality, module structure,
the Midnight Glass design system, SEO and testing.

---

## Local setup

You need Node.js 22 and npm.

```bash
npm ci        # install exactly what package-lock.json pins
npm run dev   # start the app on http://localhost:3000
```

| Route        | What it is            |
| ------------ | --------------------- |
| `/`          | Public website        |
| `/portal`    | Owner portal          |
| `/attendant` | Attendant app         |

---

## Branches

| Branch       | Purpose                                                    | Branches from |
| ------------ | ---------------------------------------------------------- | ------------- |
| `main`       | Production: only released, tagged code                     | none          |
| `develop`    | Integration: the next release, tested together             | `main`        |
| `feature/*`  | New features                                               | `develop`     |
| `fix/*`      | Bug fixes                                                  | `develop`     |
| `refactor/*` | Code restructuring with no behaviour change                | `develop`     |
| `chore/*`    | Maintenance: dependencies, tooling, config                 | `develop`     |
| `docs/*`     | Documentation only                                         | `develop`     |
| `hotfix/*`   | Urgent production fixes (lead only)                        | `main`        |

Work branches are short-lived: one task, merged within a few days, deleted after merge.

### Branch naming

`<type>/<issue-number>-<short-description>`: lowercase, words joined by hyphens. Include the
issue number when there is one.

```
feature/123-add-login
feature/124-outlet-dashboard
fix/125-redirect-issue
refactor/126-portal-shell
chore/127-update-dependencies
docs/128-setup-guide
hotfix/129-critical-billing-bug
```

Not accepted: `test`, `new`, `changes`, `final`, `abc`, your own name, or anything without a type
prefix.

---

## Commit messages

Petrol Partner uses [Conventional Commits](https://www.conventionalcommits.org/):

```
<type>(<scope>): <subject>

<optional body: what changed and why, not how>

<optional footer: Closes #123, BREAKING CHANGE: ...>
```

| Type       | Purpose                                         |
| ---------- | ----------------------------------------------- |
| `feat`     | New feature                                     |
| `fix`      | Bug fix                                         |
| `refactor` | Code restructuring with no behaviour change     |
| `perf`     | Performance improvement                         |
| `docs`     | Documentation                                   |
| `test`     | Adding or fixing tests                          |
| `chore`    | Maintenance: dependencies, tooling, config      |
| `style`    | Formatting only: whitespace, semicolons, quotes |

**Scope** is optional and names the part of the repo you touched: `website` (public site),
`portal` (owner portal), `attendant` (attendant app), `mobile` (the React Native app in `mobile/`),
`ui` (shared components, styles and design tokens), `deps`, `ci` (GitHub workflows) or `release`. No other scope is accepted. Leave the scope
out for changes that span several parts, such as shared state or utilities.

**Subject** rules:

- Imperative mood: "add", not "added" or "adds".
- Lowercase first letter, no full stop at the end, 72 characters at most.
- Says what changed. `fix(portal): keep the active outlet after reload`, not `Fixed bug.`

One logical change per commit. Messages such as `Changes made`, `update`, `wip` or `final` are not
accepted.

```
feat(portal): add outlet document upload
fix(attendant): save the checklist when the network drops
refactor(ui): merge the two modal components
perf(website): lazy-load the pricing calculator
docs: document the local setup
chore(deps): update next
```

### Breaking changes

A change that breaks existing behaviour users or other systems rely on (a route, a data format, a
public URL) is a breaking change. Mark it with `!` and explain it in the footer:

```
feat(portal)!: move outlet settings under /portal/outlets/[id]

BREAKING CHANGE: /portal/settings no longer exists. Bookmarks must be updated.
```

### Pull request titles

Pull requests are squash-merged, so the **PR title becomes the one commit** that lands on
`develop`. It must follow the same format, for example `feat(portal): add outlet document upload`.
Commits inside your branch should still be meaningful, because reviewers read them.

---

## Daily workflow

```bash
# 1. Start from the latest develop
git checkout develop
git pull origin develop

# 2. Create your branch
git checkout -b feature/123-add-login

# 3. Make your changes, then run the local checks (below)

# 4. Commit
git add <files>
git commit -m "feat(website): add login form validation"

# 5. Push and open a pull request into develop
git push -u origin feature/123-add-login
```

In VS Code the same steps are the branch picker (bottom-left), the Source Control panel for
commits, and the **GitHub Pull Requests** extension for opening the PR.

If `develop` moves on while you work, bring your branch up to date with `git pull origin develop`
or the **Update branch** button on the PR. Never force-push a branch someone else is using.

### Local checks

```bash
npm run typecheck
npm run build
```

For UI changes, also check the screen in light and dark themes, on desktop and mobile, and its
loading, empty and error states.

### Automatic checks

Every pull request runs these on GitHub, and it cannot be merged until all of them pass:

| Check                | What it verifies                                          |
| -------------------- | --------------------------------------------------------- |
| Branch & title rules | Branch name, target branch and PR title follow this guide |
| Typecheck & build    | TypeScript and a full production build                    |
| Mobile checks        | Typecheck, lint and tests of `mobile/` (runs once it exists) |

A red check links to its log. Fix the problem and push again, and the checks re-run by themselves.
A rejected title only needs editing; no new commit is required.

---

## Pull requests

- **Target** `develop`. Only hotfixes target `main`.
- **Title:** a Conventional Commit (see above).
- **Description:** fill in the template and link the issue with `Closes #123`.
- **Size:** one feature or one fix. Large mixed PRs are sent back to be split.
- **Review:** @Muba9161 is requested automatically. One approval is required, and every
  conversation must be resolved. Pushing new commits after approval dismisses it, so request
  review again.
- **Merge:** squash and merge, done by the lead. The branch is deleted automatically.

---

## Versioning

Versions follow [Semantic Versioning](https://semver.org/), written `vMAJOR.MINOR.PATCH`:

| Part  | Bump when                                                        | Example           |
| ----- | ---------------------------------------------------------------- | ----------------- |
| MAJOR | A breaking change: routes, data formats, integrations            | `v1.4.2 → v2.0.0` |
| MINOR | A new, backward-compatible feature                               | `v1.4.2 → v1.5.0` |
| PATCH | A backward-compatible bug fix                                    | `v1.4.2 → v1.4.3` |

## Lead workflow

The lead is the repository admin and bypasses the branch rules: no pull request, no approval.
Commit messages still follow [the format](#commit-messages), because interns learn from the
history.

Daily work happens on `develop`, so it always holds both the lead's work and the interns' merged
pull requests:

```bash
git checkout develop
git pull origin develop
# work, then
git add <files>
git commit -m "feat(portal): add billing page"
git push origin develop
```

The automatic checks still run after every push. A red run means `develop` is broken; fix it
before anything else.

## Releases (lead)

1. Check that the latest automatic-check run on `develop` is green.
2. On `develop`, compile [`CHANGELOG.md`](CHANGELOG.md) from the commits since the last tag
   (`git log --oneline vX.Y.Z..develop`: `feat` → Added, `fix` → Fixed, `refactor`/`perf` →
   Changed), bump `version` in `package.json`, then commit `chore(release): vX.Y.Z` and push.
3. Merge `develop` into `main`, tag it and push both:
   ```bash
   git checkout main
   git pull origin main
   git merge develop
   git tag -a vX.Y.Z -m "Release vX.Y.Z"
   git push origin main vX.Y.Z
   git checkout develop
   ```
   A plain merge, never a squash, keeps every commit, so `main` and `develop` share one history.
4. Create a GitHub Release from the tag, using the changelog section as release notes.

## Hotfixes (lead)

1. Fix on `main` (`git checkout main && git pull origin main`), commit as `fix(...)`, then tag
   and push a PATCH version.
2. Bring the fix into `develop` so the next release keeps it:
   ```bash
   git checkout develop && git pull origin develop
   git merge main
   git push origin develop
   ```

---

## Secrets: this repository is public

Everything pushed is visible to everyone, including branches that were never merged. Deleting a
commit later does not undo the leak.

- Never commit `.env` files, API keys, tokens or passwords.
- New configuration goes into `.env.example` with a placeholder value, never a real one.
- If you commit a secret by accident, tell the lead **immediately**. The secret has to be
  rotated; removing the commit is not enough.

## Never

- Push directly to `main` or `develop` (only the lead can).
- Force-push a shared branch.
- Merge your own pull request.
- Commit `node_modules`, `.next/`, build output, logs, `local-docs/` or
  `.claude/settings.local.json`.
- Leave a merged branch alive.
