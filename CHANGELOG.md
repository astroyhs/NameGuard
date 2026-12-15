# Changelog

## [Unreleased]

- Allow duplicate names with **Settings → NameGuard → Excluded name patterns**. Enter `index` or use `*` for zero or more characters, as in `*-draft`. Rules ignore case and match the full name without its extension. The list starts empty. Allowing a duplicate may cause Obsidian to rewrite existing links.

## [0.0.5]

- Enforce vault-wide unique note names: block creating, moving, or renaming a note into a name that already exists elsewhere in the vault.
