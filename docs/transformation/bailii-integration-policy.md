# BAILII Integration Policy (Milestone 3P, s.12)

## Mode: controlled LINK-OUT only

`BailiiLinkOutProvider` provides a stable, attributed deep link for a citation and
nothing else. It declares `search: false` and returns no searchable content.

## Rules

- Preserve attribution.
- Use stable source links (`buildDeepLink` returns a citation link-out).
- Do NOT bulk-download.
- Do NOT scrape.
- Do NOT create a local BAILII index.
- Do NOT send bulk content to an AI provider.
- Expand integration only if approved terms permit.

## Tests

BAILII is exercised with fixture records: capabilities (`search: false`), an empty
search result, and a link-out URL. No network access occurs.

## Rationale

BAILII is a public service with usage restrictions. Link-out respects those
restrictions, gives the user the authoritative source, and keeps Enluka clear of
bulk-access and copyright concerns. The licensing register records BAILII as
`APPROVED_WITH_RESTRICTIONS` (link-out only).
