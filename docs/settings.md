---
title: Settings reference
sidebar:
  order: 30
---

# Settings reference

Changes under **Settings → NameGuard** take effect immediately.

| Setting                                  | Default | What it does                                                                                                   |
| ---------------------------------------- | :-----: | -------------------------------------------------------------------------------------------------------------- |
| **Markdown notes only**                  |   On    | Only guard `.md` notes. Turn off to enforce unique names across every file type (attachments, canvases, etc.). |
| **Show release notes after each update** |   On    | Open a window with the latest changelog entries after upgrading the plugin.                                    |
| **Excluded name patterns**               |  None   | Allow matching names in multiple folders.                                                                      |

## Excluded name patterns

Select **+**, enter a **Pattern**, then select **Save** or press **Enter**.
If you use an input method editor (IME), finish composing your text before saving.
If you press **Enter** to confirm the text, press **Enter** again to save the pattern.

Select the pencil to edit a rule.
**Cancel** discards the draft. The trash button deletes a rule immediately without confirmation.

NameGuard checks the destination name against every rule when you create or rename a file.
One match is enough to allow the name. Matching ignores case, folders and the last extension.
Only `*` is special. It matches zero or more characters.

| Pattern     | Matches                        | Does not match    |
| ----------- | ------------------------------ | ----------------- |
| `index`     | `Projects/INDEX.md`            | `my-index.md`     |
| `Untitled*` | `Untitled.md`, `Untitled 1.md` | `Old Untitled.md` |
| `*-draft`   | `Notes/plan-draft.md`          | `draft.md`        |
| `v1.0`      | `v1.0.md`                      | `v1x0.md`         |

Leading and trailing spaces are trimmed. Empty patterns, patterns consisting only of stars,
and duplicate patterns cannot be saved. Changing a rule affects future operations only.
Obsidian still prevents two files from occupying the same path.

## When to change the toggles

- **Want uniqueness for attachments and other files too?** Turn off _Markdown notes only_.
- **Prefer not to see update summaries?** Turn off _Show release notes after each update_.

## Fixed behavior

NameGuard is active while the community plugin is enabled, checks shortest-link mode, guards creates,
moves, and renames, and shows a notice when it blocks an operation. Disable the plugin under
**Settings → Community plugins** when you need to pause it entirely.

## How blocking is decided

An operation is blocked when the vault is in shortest-link mode, the file-type gate passes, and the
target name is already taken and matches no exclusion. For moves and renames, the name must actually change.
Moving a note between folders without renaming it is never blocked.
