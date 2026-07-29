# Legal Content Operating Guide (Milestone 3P, s.18)

How legal content is handled to respect licences, copyright and confidentiality.

## Prefer references over content

In priority order: metadata, provider identifiers, controlled excerpts (within the
provider quotation limit), approved deep links, source references. Full licensed
text is stored ONLY where the provider's capabilities permit
(`mayStoreFullText`) — never for the fixture or link-out sources.

## Policy checks (per run)

- **Quotation limits**: `enforceQuotation` truncates to the provider's word limit; a
  null limit means no quotation is permitted.
- **Provider attribution**: every displayed authority carries its attribution.
- **Local-content retention / full-text storage**: gated by provider capability.
- **AI-analysis permission**: `mayRunAiAnalysis` — off for public/link-out sources
  until a computational-analysis licence is confirmed.
- **Local-indexing permission**: `mayLocallyIndex` — off by default; no bulk index.
- **Download restrictions**: no bulk download or scraping from any source.
- **User entitlements**: unentitled providers are never queried or displayed.
- **Provider-request limits**: live adapters enforce rate/limit rules (when enabled).

## Provider policy version

Each research run records the provider policy version
(`PROVIDER_POLICY_VERSION`) in `LegalResearchRun`, so the content rules applied are
auditable and reproducible.

## Confidentiality

`minimiseForProvider` sends only allow-listed search fields to a provider;
confidential matter content never leaves. Provider secrets are redacted from
telemetry (`redactForTelemetry`).

## Status in 3P

Copyright/quotation/entitlement controls are implemented and tested. They bind to
live providers when those are approved and enabled; in 3P they operate over the
fixture and link-out sources.
