# Changelog

## [Unreleased]

- Allow duplicate names with **Settings → NameGuard → Excluded name patterns**. Enter `index` for an exact match or `Untitled*` to match names like `Untitled` and `Untitled 1`. Matching ignores case and the file extension. The list starts empty.

## [0.0.5]

- Enforce vault-wide unique note names: block creating, moving, or renaming a note into a name that already exists elsewhere in the vault.
