export type SmsRequest = { to: string; body: string; idempotencyKey: string };
export type SmsResult = { providerMessageId: string; acceptedAt: string };

export interface SmsProvider {
  send(request: SmsRequest): Promise<SmsResult>;
}

export class HttpSmsProvider implements SmsProvider {
  constructor(private readonly config: { endpoint: string; apiKey: string; senderId: string }) {}

  async send(request: SmsRequest): Promise<SmsResult> {
    const response = await fetch(this.config.endpoint, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${this.config.apiKey}`,
        "idempotency-key": request.idempotencyKey,
      },
      body: JSON.stringify({ from: this.config.senderId, to: request.to, text: request.body }),
    });
    if (!response.ok) throw new Error(`SMS provider rejected request: ${response.status}`);
    const data = (await response.json()) as { id: string; acceptedAt?: string };
    return { providerMessageId: data.id, acceptedAt: data.acceptedAt ?? new Date().toISOString() };
  }
}
