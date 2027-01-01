import type { Page, Route } from "@playwright/test";

export interface MobileMockUser {
  id: number;
  email: string;
  fullName: string;
  role: string;
  roles: string[];
  communityId?: number | null;
  communityName?: string | null;
  status?: "ACTIVE" | "PENDING" | "SUSPENDED";
  kycStatus?: string;
  enabledModules?: string[];
  permissions?: string[];
  flatNo?: string;
  tower?: string;
  block?: string;
}

export interface MobileLoginSimulation {
  mode: "allow" | "invalid_credentials" | "rate_limited" | "network_error";
  retryAfterSeconds?: number;
}

export interface MobileWorkforceAccessMock {
  hasDriverProfile?: boolean;
  hasTechnicianProfile?: boolean;
  hasDoctorProfile?: boolean;
  derivedCapabilities?: string[];
}

export interface MobileBackendOptions {
  loginSimulation?: MobileLoginSimulation;
  workforceAccess?: MobileWorkforceAccessMock;
  workforceByEmail?: Record<string, MobileWorkforceAccessMock>;
  usersByEmail?: Record<string, MobileMockUser>;
  onAuthLogin?: (body: Record<string, unknown>) => void;
  onCustomRoute?: (ctx: {
    route: Route;
    path: string;
    url: URL;
    method: string;
    body: Record<string, unknown>;
  }) => Promise<unknown> | unknown;
}

const DEFAULT_MODULES = [
  "COMMUNITY_FEED",
  "EVENTS",
  "BOOKINGS",
  "HELPDESK",
  "VISITORS",
  "GUARDS",
  "SAFETY",
  "PARKING",
  "FINANCE_MGMT",
  "MARKETPLACE",
  "PROCUREMENT",
  "SPORTS",
  "EDUCATION",
  "HEALTH",
  "HRM",
];

/**
 * Intercepts all mobile `/api/**` calls (remote or localhost) with stateful defaults
 * and configurable negative modes (401, 429, network abort, custom handlers).
 */
export async function attachMobileBackend(
  page: Page,
  user: MobileMockUser,
  options: MobileBackendOptions = {},
): Promise<void> {
  let activeUser: MobileMockUser = user;
  let activeWorkforce: MobileWorkforceAccessMock = options.workforceAccess ?? {};

  await page.route("**/api/**", async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const apiPath = url.pathname.replace(/^\/api/, "") || "/";
    const method = req.method();
    let body: Record<string, unknown> = {};
    const raw = req.postData();
    if (raw) {
      try {
        body = JSON.parse(raw) as Record<string, unknown>;
      } catch {
        body = {};
      }
    }

    if (options.onCustomRoute) {
      let handled = false;
      const tracked = {
        request: () => route.request(),
        fulfill: (opts: Parameters<Route["fulfill"]>[0]) => {
          handled = true;
          return route.fulfill(opts);
        },
        abort: (code?: Parameters<Route["abort"]>[0]) => {
          handled = true;
          return route.abort(code);
        },
        continue: (opts?: Parameters<Route["continue"]>[0]) => {
          handled = true;
          return route.continue(opts);
        },
        fallback: (opts?: Parameters<Route["fallback"]>[0]) => {
          handled = true;
          return route.fallback(opts);
        },
      } as Route;
      await options.onCustomRoute({ route: tracked, path: apiPath, url, method, body });
      if (handled) return;
    }

    if (apiPath === "/auth/login" && method === "POST") {
      options.onAuthLogin?.(body);
      const identifier = String(body.identifier || "").toLowerCase();
      activeUser = options.usersByEmail?.[identifier] ?? user;
      activeWorkforce = options.workforceByEmail?.[identifier] ?? options.workforceAccess ?? {};

      const sim = options.loginSimulation?.mode ?? "allow";
      if (sim === "invalid_credentials") {
        return route.fulfill({ status: 401, json: { message: "Invalid email or password" } });
      }
      if (sim === "rate_limited") {
        return route.fulfill({
          status: 429,
          json: {
            message: "Too many login attempts",
            retryAfterSeconds: options.loginSimulation?.retryAfterSeconds ?? 42,
            type: "LOGIN",
          },
        });
      }
      if (sim === "network_error") {
        return route.abort("failed");
      }

      return route.fulfill({
        status: 200,
        json: {
          token: `mock-mobile-jwt-${activeUser.id}`,
          refreshToken: `mock-mobile-refresh-${activeUser.id}`,
          userId: activeUser.id,
          fullName: activeUser.fullName,
          email: activeUser.email,
          role: activeUser.role,
          roles: activeUser.roles,
          communityId: activeUser.communityId ?? 1,
          tower: activeUser.tower ?? "Tower A",
          block: activeUser.block ?? "A",
          flatNo: activeUser.flatNo ?? "A-304",
          enabledModules: activeUser.enabledModules ?? DEFAULT_MODULES,
          permissions: activeUser.permissions ?? [],
        },
      });
    }

    if (apiPath === "/auth/logout" && method === "POST") {
      return route.fulfill({ status: 200, json: { ok: true } });
    }

    if (apiPath === "/users/me" && method === "GET") {
      return route.fulfill({
        status: 200,
        json: {
          id: activeUser.id,
          email: activeUser.email,
          fullName: activeUser.fullName,
          name: activeUser.fullName,
          role: activeUser.role,
          roles: activeUser.roles,
          communityId: activeUser.communityId ?? 1,
          communityName: activeUser.communityName ?? "Oakridge Residency",
          status: activeUser.status ?? "ACTIVE",
          isActive: (activeUser.status ?? "ACTIVE") === "ACTIVE",
          kycStatus: activeUser.kycStatus ?? "VERIFIED",
          flatNo: activeUser.flatNo ?? "A-304",
          tower: activeUser.tower ?? "Tower A",
          block: activeUser.block ?? "A",
          enabledModules: activeUser.enabledModules ?? DEFAULT_MODULES,
          permissions: activeUser.permissions ?? [],
        },
      });
    }

    if (/^\/communities\/\d+$/.test(apiPath) && method === "GET") {
      return route.fulfill({
        status: 200,
        json: {
          id: activeUser.communityId ?? 1,
          name: activeUser.communityName ?? "Oakridge Residency",
          enabledModules: activeUser.enabledModules ?? DEFAULT_MODULES,
        },
      });
    }

    if (apiPath === "/community-modules/catalog" && method === "GET") {
      return route.fulfill({ status: 200, json: { modules: [] } });
    }

    if (apiPath === "/v1/workforce/access/me" && method === "GET") {
      return route.fulfill({
        status: 200,
        json: {
          userId: activeUser.id,
          hasDriverProfile: activeWorkforce.hasDriverProfile ?? false,
          hasTechnicianProfile: activeWorkforce.hasTechnicianProfile ?? false,
          hasDoctorProfile: activeWorkforce.hasDoctorProfile ?? false,
          freshVendorMemberships: [],
          derivedCapabilities: activeWorkforce.derivedCapabilities ?? [],
        },
      });
    }

    if (apiPath.includes("public-overview") && method === "GET") {
      return route.fulfill({
        status: 200,
        json: {
          totalResidents: 1240,
          totalSocieties: 18,
          totalCities: 4,
          topBadgeText: "Verified Gated Communities",
          heroCapsuleText: "ELEVATING GATED LIVING",
          heroTitle: "Mana Community",
          heroSubtitle: "Your home, neighbors, and society operations — seamlessly connected.",
          securityLabel: "Bank-Grade Secure",
          certificationNote: "Encrypted · RWA & Apartment Association Certified",
          featuredSocieties: [{ id: 1, name: "Oakridge Residency", city: "Hyderabad" }],
          showcaseItems: [],
          isLive: true,
        },
      });
    }

    if (apiPath === "/guard/stats" && method === "GET") {
      return route.fulfill({
        status: 200,
        json: { visitorsToday: 14, pendingEntry: 3, vehiclesIn: 42, deliveries: 6, openIncidents: 1 },
      });
    }

    if (apiPath === "/posts" && method === "GET") {
      return route.fulfill({
        status: 200,
        json: {
          content: [
            {
              id: 1,
              authorId: 101,
              authorName: "Oakridge Management",
              authorRole: "MANAGEMENT",
              title: "Solar Microgrid Commissioned",
              content: "Common area solar array is now powering Block A and B lifts.",
              postType: "ANNOUNCEMENT",
              official: true,
              likesCount: 24,
              commentsCount: 3,
              createdAt: new Date().toISOString(),
            },
          ],
          totalElements: 1,
          totalPages: 1,
          number: 0,
          size: 20,
        },
      });
    }

    if (apiPath.includes("/notifications") && method === "GET") {
      return route.fulfill({ status: 200, json: { content: [], totalElements: 0, unreadCount: 0 } });
    }

    if (apiPath.includes("/platform/overview") || apiPath.includes("/platform/snapshot")) {
      return route.fulfill({
        status: 200,
        json: {
          overallStatus: "UP",
          clusterMetrics: { p95LatencyMs: 84, overallErrorRate: 0.12 },
          apiHealth: { p95LatencyMs: 84 },
          dbPool: { activeConnections: 6, maxPoolSize: 20 },
          jobStats: { pendingOutbox: 0 },
          services: [],
        },
      });
    }

    if (apiPath.includes("/summary") || apiPath.includes("/dashboard")) {
      return route.fulfill({ status: 200, json: {} });
    }

    return route.fulfill({ status: 200, json: method === "GET" ? [] : { ok: true } });
  });
}
