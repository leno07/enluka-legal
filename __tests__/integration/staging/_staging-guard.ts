import { evaluateStagingGuard } from "@/lib/staging/environment";

/**
 * Shared gate for staging integration suites (Milestone 2D). These suites run ONLY
 * against a confirmed staging environment — never in the default `npm run test`
 * (they are excluded there) and never against production. When the guard is not
 * satisfied, suites `skipIf` themselves with a visible reason rather than silently
 * passing. When it IS satisfied, they run real assertions against staging.
 */
export const stagingGuard = evaluateStagingGuard();
export const stagingReady = stagingGuard.ok;
export const stagingSkipReason = stagingReady
  ? ""
  : `staging environment not confirmed (${stagingGuard.reasons.join("; ") || "guard not satisfied"})`;

/** Base URL of the staging application, when configured. */
export const stagingBaseUrl = process.env.STAGING_BASE_URL ?? "";
