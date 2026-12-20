export const COMMON_ROUTES: string[];
export function ownsRoute(app: { include: string[]; exclude: string[] }, route: string): boolean;
