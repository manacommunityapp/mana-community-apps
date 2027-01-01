import type { Page } from "@playwright/test";
import type { MobileAppId } from "./mobile-apps.ts";

export interface MockNodApproval {
  id: string;
  status: "pending" | "approved" | "rejected";
  actionKey: string;
  summary: string;
  riskLevel: "LOW" | "MEDIUM" | "HIGH";
  reasons: string[];
  workflowSlug: string | null;
  createdAt: string;
  appId?: string;
  surface?: "mobile";
}

export interface MobileNodMockOptions {
  bridgeOnline?: boolean;
  n8nReachable?: boolean;
  nodReachable?: boolean;
  workflowsCount?: number;
  initialApprovals?: MockNodApproval[];
  taskMode?: "success" | "approval_required" | "unavailable";
}

export interface MobileNodMockHandle {
  approvals: MockNodApproval[];
  dispatchedPrompts: string[];
  resolutions: Array<{ id: string; approved: boolean; reviewer?: string }>;
}

/**
 * Intercepts `/api/nod/**` calls made by `nodService` on the mobile `/nod` screen.
 * Supports online, offline, Trust Check HTTP `202 approval_required`, and approve/reject resolution.
 */
export async function attachNodBridgeMock(
  page: Page,
  appId: MobileAppId,
  options: MobileNodMockOptions = {},
): Promise<MobileNodMockHandle> {
  const bridgeOnline = options.bridgeOnline ?? true;
  const approvals: MockNodApproval[] = [...(options.initialApprovals ?? [])];
  const dispatchedPrompts: string[] = [];
  const resolutions: Array<{ id: string; approved: boolean; reviewer?: string }> = [];

  await page.route("**/api/nod/**", async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const method = req.method();
    const pathname = url.pathname;

    if (!bridgeOnline) {
      return route.abort("connectionrefused");
    }

    if (pathname.endsWith("/api/nod/status") && method === "GET") {
      return route.fulfill({
        status: 200,
        json: {
          bridgeOnline: true,
          nodPublicUrl: "http://localhost:4310",
          nodReachable: options.nodReachable ?? true,
          n8nReachable: options.n8nReachable ?? true,
          workflowsCount: options.workflowsCount ?? 178,
          pendingApprovalsCount: approvals.filter((a) => a.status === "pending").length,
        },
      });
    }

    if (pathname.endsWith("/api/nod/approvals") && method === "GET") {
      const status = url.searchParams.get("status") || "pending";
      const filtered = approvals.filter((a) => a.status === status && (!a.appId || a.appId === appId));
      return route.fulfill({ status: 200, json: { approvals: filtered } });
    }

    const resolveMatch = pathname.match(/\/api\/nod\/approvals\/([^/]+)\/resolve$/);
    if (resolveMatch && method === "POST") {
      const id = decodeURIComponent(resolveMatch[1]);
      const body = (req.postDataJSON?.() ?? {}) as { approved?: boolean; reviewer?: string };
      const target = approvals.find((a) => a.id === id);
      if (!target) return route.fulfill({ status: 404, json: { resolved: false } });
      target.status = body.approved ? "approved" : "rejected";
      resolutions.push({ id, approved: Boolean(body.approved), reviewer: body.reviewer });
      return route.fulfill({ status: 200, json: { resolved: true, approval: target } });
    }

    if (pathname.endsWith("/api/nod/tasks") && method === "POST") {
      const body = (req.postDataJSON?.() ?? {}) as { prompt?: string; workflowSlug?: string };
      dispatchedPrompts.push(String(body.prompt ?? ""));
      const mode = options.taskMode ?? "approval_required";

      if (mode === "unavailable") {
        return route.fulfill({
          status: 200,
          json: {
            status: "unavailable",
            workflowId: body.workflowSlug || "default-workflow",
            message: "n8n engine is offline. No automated action was executed.",
          },
        });
      }

      if (mode === "approval_required") {
        const apr: MockNodApproval = {
          id: `nod-apr-e2e-${approvals.length + 1}`,
          status: "pending",
          actionKey: body.workflowSlug || "high-impact-action",
          summary: String(body.prompt || "High-impact Nod action"),
          riskLevel: "HIGH",
          reasons: ["Requires explicit human approval before executing."],
          workflowSlug: body.workflowSlug || null,
          createdAt: new Date().toISOString(),
          appId,
          surface: "mobile",
        };
        approvals.push(apr);
        return route.fulfill({
          status: 202,
          json: {
            status: "approval_required",
            workflowId: body.workflowSlug || "default-workflow",
            message: "Paused by Nod Trust Check.",
            approval: apr,
          },
        });
      }

      return route.fulfill({
        status: 200,
        json: {
          status: "success",
          workflowId: body.workflowSlug || "default-workflow",
          data: { executed: true },
        },
      });
    }

    return route.fulfill({ status: 404, json: { error: `Unhandled Nod mock route: ${method} ${pathname}` } });
  });

  return { approvals, dispatchedPrompts, resolutions };
}
