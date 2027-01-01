# Changelog

## [Unreleased]

- Switch the excluded name pattern editor to native form submission so **Enter** can save a pattern without relying on the deprecated `keyCode` API.

## [0.0.6]

- Allow duplicate names across folders under **Settings → NameGuard → Excluded name patterns**. Use `README` for an exact match or `Untitled*` to allow both `Untitled` and `Untitled 1`. Matching ignores case and the file extension.
- The list starts empty, so your existing protection stays in place until you add a rule. Allowing duplicates may cause Obsidian to rewrite links to those files.

## [0.0.5]

- Enforce vault-wide unique note names: block creating, moving, or renaming a note into a name that already exists elsewhere in the vault.
