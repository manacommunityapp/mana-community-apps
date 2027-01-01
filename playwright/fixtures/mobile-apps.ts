export type MobileAppId =
  | "community"
  | "gate"
  | "partner"
  | "field"
  | "sports"
  | "education"
  | "healthpro"
  | "manage"
  | "workforce"
  | "platform";

export interface MobileAppSpecMeta {
  id: MobileAppId;
  name: string;
  identifier: string;
  home: string;
  selfRegister: boolean;
  nodEnabled: boolean;
  skill: string;
  defaultWorkflow: string;
}

export const MOBILE_APPS_META: Record<MobileAppId, MobileAppSpecMeta> = {
  community: {
    id: "community",
    name: "Mana Community",
    identifier: "com.manacommunity.mobile",
    home: "/tabs/feed",
    selfRegister: true,
    nodEnabled: false,
    skill: "mana-resident-lifestyle",
    defaultWorkflow: "mobile-ai-assistant",
  },
  gate: {
    id: "gate",
    name: "Mana Gate",
    identifier: "com.manacommunity.gate",
    home: "/guard/tabs/dashboard",
    selfRegister: false,
    nodEnabled: true,
    skill: "mana-gate-operations",
    defaultWorkflow: "safety-visitor-screening-auditor",
  },
  partner: {
    id: "partner",
    name: "Mana Partner",
    identifier: "com.manacommunity.partner",
    home: "/home",
    selfRegister: true,
    nodEnabled: true,
    skill: "mana-commerce-vendor",
    defaultWorkflow: "marketplace-listing-screener",
  },
  field: {
    id: "field",
    name: "Mana Field",
    identifier: "com.manacommunity.field",
    home: "/home",
    selfRegister: false,
    nodEnabled: true,
    skill: "mana-commerce-vendor",
    defaultWorkflow: "mobile-ai-assistant",
  },
  sports: {
    id: "sports",
    name: "Mana Sports",
    identifier: "com.manacommunity.sports",
    home: "/home",
    selfRegister: true,
    nodEnabled: true,
    skill: "mana-sports-academy",
    defaultWorkflow: "sports-fixture-scheduler",
  },
  education: {
    id: "education",
    name: "Mana Education",
    identifier: "com.manacommunity.education",
    home: "/home",
    selfRegister: true,
    nodEnabled: true,
    skill: "mana-sports-academy",
    defaultWorkflow: "mobile-ai-assistant",
  },
  healthpro: {
    id: "healthpro",
    name: "Mana Health Pro",
    identifier: "com.manacommunity.healthpro",
    home: "/home",
    selfRegister: false,
    nodEnabled: true,
    skill: "mana-healthcare-safety",
    defaultWorkflow: "health-provider-operations",
  },
  manage: {
    id: "manage",
    name: "Mana Manage",
    identifier: "com.manacommunity.manage",
    home: "/home",
    selfRegister: false,
    nodEnabled: true,
    skill: "mana-community-admin",
    defaultWorkflow: "cpos-tenant-kyc-compliance-screener",
  },
  workforce: {
    id: "workforce",
    name: "Mana Workforce",
    identifier: "com.manacommunity.workforce",
    home: "/home",
    selfRegister: false,
    nodEnabled: true,
    skill: "mana-workforce-hrm",
    defaultWorkflow: "worker-schedule",
  },
  platform: {
    id: "platform",
    name: "Mana Control",
    identifier: "com.manacommunity.platform",
    home: "/home",
    selfRegister: false,
    nodEnabled: true,
    skill: "mana-community-admin",
    defaultWorkflow: "admin-platform-ops-analyzer",
  },
};

export const ALL_MOBILE_APP_IDS = Object.keys(MOBILE_APPS_META) as MobileAppId[];
export const NOD_ENABLED_APP_IDS = ALL_MOBILE_APP_IDS.filter((id) => MOBILE_APPS_META[id].nodEnabled);
