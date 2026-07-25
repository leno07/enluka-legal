export type TenantContext = Readonly<{
  firmId: string;
  userId: string;
  role: string;
  requestId: string;
}>;

export function assertFirmScope(ctx: TenantContext, recordFirmId: string): void {
  if (ctx.firmId !== recordFirmId) {
    throw new Error("Tenant boundary violation");
  }
}
