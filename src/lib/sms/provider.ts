/**
 * Provider-neutral SMS sending. Mirrors the malware-scanner pattern: an injectable
 * interface with a disabled default and a transport-injectable concrete provider,
 * so the flow is fully testable without a real SMS account. No provider is wired
 * yet; until one is configured, sending is a safe no-op that records intent.
 *
 * Sending marketing-style messages (including birthday greetings) requires the
 * recipient's consent under UK PECR; consent is enforced upstream in the birthday
 * service, never here.
 */

export type SmsStatus = "sent" | "skipped" | "error";

export interface SmsResult {
  status: SmsStatus;
  /** Opaque provider reference (e.g. a message id) or a skip/error reason. Never the body. */
  providerRef?: string;
}

export interface SmsMessage {
  to: string;
  body: string;
}

export interface SmsProvider {
  readonly name: string;
  send(msg: SmsMessage): Promise<SmsResult>;
}

const TRUTHY = new Set(["true", "1", "yes", "on"]);
export function isSmsEnabled(env: Record<string, string | undefined> = process.env): boolean {
  const v = env.SMS_ENABLED;
  return !!v && TRUTHY.has(v.trim().toLowerCase());
}

/** Records intent only (no send). Used when SMS is disabled or unconfigured. */
export const disabledSmsProvider: SmsProvider = {
  name: "disabled",
  send: async () => ({ status: "skipped", providerRef: "sms_disabled" }),
};

/**
 * Termii-shaped provider. The HTTP call is injected as `transport` so this is
 * testable without infrastructure. Termii is a common Nigeria/Africa SMS provider;
 * the same shape suits Twilio or any REST SMS API. `transport` returns a message id
 * on success and throws on failure.
 */
export function createRestSmsProvider(
  name: string,
  transport: (msg: SmsMessage) => Promise<string>,
): SmsProvider {
  return {
    name,
    async send(msg) {
      try {
        const ref = await transport(msg);
        return { status: "sent", providerRef: ref };
      } catch {
        return { status: "error", providerRef: "send_failed" };
      }
    },
  };
}

/**
 * Resolve the configured provider. Returns the disabled provider unless SMS is
 * enabled AND a provider is wired in the deployment layer. When enabled but not yet
 * wired, it fails SAFE by skipping (never a silent success, never a crash).
 */
export function getConfiguredSmsProvider(
  env: Record<string, string | undefined> = process.env,
): SmsProvider {
  if (!isSmsEnabled(env)) return disabledSmsProvider;
  return {
    name: "unconfigured",
    send: async () => ({ status: "skipped", providerRef: "no_sms_provider_configured" }),
  };
}
