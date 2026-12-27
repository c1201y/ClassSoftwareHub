export const ADMIN_DATA_LIMIT: number;
export function isAdminAppId(id: unknown): id is string;
export function validateAdminApp(text: string, id: string, categories?: ReadonlySet<string>, platforms?: ReadonlySet<string>): Record<string, unknown>;
