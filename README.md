<div align="center">

# 🛡️ NameGuard

### Keep every note name unique — and stop Obsidian from silently rewriting your links.

[![Main](https://github.com/toadfans/NameGuard/actions/workflows/main.yml/badge.svg)](https://github.com/toadfans/NameGuard/actions/workflows/main.yml) [![Obsidian plugin](https://raw.githubusercontent.com/wiki/toadfans/NameGuard/assets/plugin.svg)](https://community.obsidian.md/plugins/center-on-reveal) [![Obsidian minimal version](https://raw.githubusercontent.com/wiki/toadfans/NameGuard/assets/min-version.svg)](https://community.obsidian.md/plugins/center-on-reveal) ![License](https://raw.githubusercontent.com/wiki/toadfans/NameGuard/assets/license.svg)

</div>

---

## The problem

With **Settings → Files and links → New link format** set to **Shortest path when possible**,
Obsidian keeps your `[[wikilinks]]` short _only while a note name is unique_. The moment a second note
with the same name appears **anywhere** in the vault, Obsidian rewrites your existing links to keep
them pointing at the original file:

```diff
- [[Foobar]]
+ [[notes/Foobar]]
```

You never touched those notes — yet your links changed, your git diff is noisy, and a careless undo
can leave links resolving to the wrong file.

## The fix

By default, **NameGuard** treats a note name as a vault-wide unique key. When an operation would introduce a
duplicate name, NameGuard blocks it **before the file is created** — so the rewrite never happens.

> 🔑 Pre-existing duplicates are left untouched. NameGuard only guards **new** collisions.

|     | Feature                                                                                                |
| --- | ------------------------------------------------------------------------------------------------------ |
| 🚫  | **Blocks duplicate creation** — new notes, "create from link", and templates all run through one guard |
| 🔀  | **Guards moves & renames** — renaming a note into a name that's already taken is blocked too           |
| 🎯  | **Shortest-mode aware** — guards names in shortest-link mode                                           |
| 🗂️  | **Excluded name patterns** — allow names such as `index` in multiple folders                           |
| 📝  | **Markdown-first** — guards `.md` by default; opt in to every file type                                |
| 🧩  | **Zero config** — sensible defaults, with a settings tab when you want control                         |
| 🔒  | **100% local** — no network, no telemetry                                                              |

## How it works (in one breath)

Obsidian's `MetadataCache.fileToLinktext` falls back to a full path once a name stops being unique,
and `FileManager` rewrites the affected links right after a create/rename. NameGuard wraps the vault's
`create` / `createBinary` / `rename` and rejects the operation when a protected name already resolves to
an existing note — so the trigger never fires.

📖 Full write-up in **[docs/how-it-works.md](docs/how-it-works.md)**.

## Install

**Manually**

1. Download `main.js`, `manifest.json`, and `styles.css` from the latest release.
2. Copy them into `<your-vault>/.obsidian/plugins/name-guard/`.
3. Reload Obsidian, then enable **NameGuard** under **Settings → Community plugins**.

**From source**

```bash
bun install
bun run build      # bundles main.js
```

## Settings

Open **Settings → NameGuard** to choose which files to protect and whether to show release notes.

### Allow duplicate names

1. Select **+** next to **Excluded name patterns**.
2. Enter a name such as `index` or a pattern such as `*-draft`. Leave out the folder and file extension.
3. Select **Save**. The rule takes effect immediately.

Matching covers the whole name and ignores case. Only `*` is special. It matches zero or more
characters, so `Untitled*` matches both `Untitled.md` and `Untitled 1.md`. No rules are enabled by default.

> **Caution** — Obsidian may rewrite existing links when you create a duplicate name.
> Removing a rule leaves existing duplicates and link changes in place.

See the [settings reference](docs/settings.md) for more examples and editing instructions.

## Documentation

- 📘 [Getting started](docs/getting-started.md)
- 🔬 [How it works](docs/how-it-works.md)
- ⚙️ [Settings reference](docs/settings.md)
- ❓ [FAQ](docs/faq.md)
