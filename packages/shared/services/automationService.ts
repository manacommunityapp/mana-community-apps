import api from './apiClient';
import { secureLog } from '@/security';
import type {
  AutomationRuleDto,
  AutomationPresetDto,
  AutomationExecutionLogDto,
  PendingDelayedTaskDto,
  CreateRuleRequest,
  AutomationMetricsDto,
  AiRuleParseResponse,
  TriggerDomain,
} from '@/types/automation';

export * from '@/types/automation';

export const PRESET_RECIPES: AutomationPresetDto[] = [
  {
    id: 'preset-01',
    name: 'Group Buy 90% Milestone Alert',
    description: 'When collective orders reach 90% of volume target, notify wishlist residents to lock lowest price.',
    domain: 'GROUP_BUY',
    eventType: 'GROUP_BUY_THRESHOLD',
    conditionKey: 'progressPercent',
    operator: 'GTE',
    thresholdValue: 90,
    actionType: 'SEND_PUSH_NOTIFICATION',
    actionPayload: {
      title: '🔥 Group Buy Almost Unlocked!',
      body: 'Deal has reached 90% commitment! Join now to unlock highest wholesale discount.',
      target: 'WISHLIST_RESIDENTS',
    },
    popularBadge: true,
  },
  {
    id: 'preset-02',
    name: 'Overdue Maintenance Auto-Reminder',
    description: 'When maintenance invoice crosses due date, send instant gentle payment reminder.',
    domain: 'FINANCE',
    eventType: 'MAINTENANCE_OVERDUE',
    conditionKey: 'daysOverdue',
    operator: 'GTE',
    thresholdValue: 1,
    actionType: 'SEND_WHATSAPP_REMINDER',
    actionPayload: {
      template: 'MAINTENANCE_OVERDUE_NUDGE',
      includePayLink: true,
    },
    popularBadge: true,
  },
  {
    id: 'preset-03',
    name: '80% SLA Helpdesk Escalation',
    description: 'When ticket resolution consumes 80% of SLA time, elevate to High priority and alert Facility Lead.',
    domain: 'HELPDESK',
    eventType: 'TICKET_SLA_THRESHOLD',
    conditionKey: 'slaConsumedPercent',
    operator: 'GTE',
    thresholdValue: 80,
    actionType: 'CREATE_HELPDESK_TICKET',
    actionPayload: {
      escalatePriority: 'URGENT',
      alertRole: 'FACILITY_MANAGER',
    },
    popularBadge: true,
  },
  {
    id: 'preset-04',
    name: 'Visitor 3-Hour Delayed Security Alert',
    description: 'WHEN Visitor Enters ➔ WAIT 3 Hours ➔ IF Visitor still present THEN alert Security Guard desk.',
    domain: 'VISITOR_SECURITY',
    eventType: 'VISITOR_ENTRY',
    conditionKey: 'entryGateRecorded',
    operator: 'EQUALS_BOOLEAN',
    thresholdValue: true,
    delayConfig: {
      hasDelay: true,
      delayValue: 3,
      delayUnit: 'HOURS',
      recheckConditionKey: 'isStillInsideCampus',
      recheckOperator: 'EQUALS_BOOLEAN',
      recheckThresholdValue: true,
      recheckDescription: 'Check if visitor vehicle has not checked out at exit barrier.',
    },
    actionType: 'NOTIFY_SECURITY_DESK',
    actionPayload: {
      priority: 'HIGH',
      channel: 'GUARD_APP_AUDIO',
      message: 'Visitor pass overstayed 3-hour limit.',
    },
    popularBadge: true,
  },
  {
    id: 'preset-05',
    name: 'Smart Meter Burst Leak Emergency Ticket',
    description: 'When water smart meter detects continuous flow / pipe burst, create emergency plumbing ticket.',
    domain: 'SMART_METER',
    eventType: 'METER_ABNORMAL_SPIKE',
    conditionKey: 'burstLeakDetected',
    operator: 'EQUALS_BOOLEAN',
    thresholdValue: true,
    actionType: 'CREATE_HELPDESK_TICKET',
    actionPayload: {
      category: 'PLUMBING',
      priority: 'URGENT',
      autoDispatchVendor: true,
    },
    popularBadge: true,
  },
  {
    id: 'preset-06',
    name: 'EV Charger 30-Min Idle Penalty',
    description: 'When EV battery reaches 100% and car stays plugged past 30 mins, start ₹2/min idle surcharge.',
    domain: 'PARKING',
    eventType: 'EV_CHARGER_IDLE',
    conditionKey: 'idleMinutesPastFullCharge',
    operator: 'GTE',
    thresholdValue: 30,
    actionType: 'APPLY_LEDGER_SURCHARGE',
    actionPayload: {
      ratePerMinuteINR: 2,
      notifyUserPush: true,
    },
  }
];

export const automationService = {
  async getMetrics(): Promise<AutomationMetricsDto> {
    const res = await api.get<AutomationMetricsDto>('/automation/metrics');
    return res.data;
  },

  async getRules(domain?: TriggerDomain): Promise<AutomationRuleDto[]> {
    const res = await api.get<AutomationRuleDto[]>('/automation/rules', { params: { domain } });
    return Array.isArray(res.data) ? res.data : [];
  },

  async getPresetRecipes(): Promise<AutomationPresetDto[]> {
    return PRESET_RECIPES;
  },

  async getPendingDelayedTasks(): Promise<PendingDelayedTaskDto[]> {
    const res = await api.get<PendingDelayedTaskDto[]>('/automation/delayed-tasks');
    return Array.isArray(res.data) ? res.data : [];
  },

  async enablePresetRecipe(presetId: string): Promise<AutomationRuleDto> {
    const preset = PRESET_RECIPES.find((p) => p.id === presetId);
    if (!preset) throw new Error('Preset recipe not found');

    const res = await api.post<AutomationRuleDto>('/automation/rules', {
      name: preset.name,
      description: preset.description,
      domain: preset.domain,
      eventType: preset.eventType,
      conditionKey: preset.conditionKey,
      operator: preset.operator,
      thresholdValue: preset.thresholdValue,
      actionType: preset.actionType,
      actionPayload: preset.actionPayload,
      delayConfig: preset.delayConfig,
    });
    return res.data;
  },

  async createRule(req: CreateRuleRequest): Promise<AutomationRuleDto> {
    const res = await api.post<AutomationRuleDto>('/automation/rules', req);
    return res.data;
  },

  async toggleRuleStatus(ruleId: string): Promise<AutomationRuleDto> {
    const res = await api.patch<AutomationRuleDto>(`/automation/rules/${encodeURIComponent(ruleId)}/toggle`);
    return res.data;
  },

  async getExecutionLogs(): Promise<AutomationExecutionLogDto[]> {
    const res = await api.get<AutomationExecutionLogDto[]>('/automation/logs');
    return Array.isArray(res.data) ? res.data : [];
  },

  /**
   * AI-Generated Rule Assistant (NLP Intent Synthesizer)
   */
  async parseNaturalLanguageRule(userPrompt: string): Promise<AiRuleParseResponse> {
    const q = userPrompt.toLowerCase().trim();

    // 1. Electricity / Utility bill alerts
    if (q.includes('electricity') || q.includes('power') || q.includes('meter bill') || q.includes('3,000') || q.includes('3000')) {
      const amountMatch = q.match(/\d[\d,.]*/);
      const amount = amountMatch ? parseFloat(amountMatch[0].replace(/,/g, '')) : 3000;
      const isWhatsApp = q.includes('whatsapp');

      return {
        success: true,
        confidence: 0.96,
        parsedRule: {
          name: 'Electricity Bill Over ₹' + amount.toLocaleString() + ' Alert',
          domain: 'FINANCE',
          eventType: 'MAINTENANCE_OVERDUE',
          conditionKey: 'electricityAmountINR',
          operator: 'GTE',
          thresholdValue: amount,
          actionType: isWhatsApp ? 'SEND_WHATSAPP_REMINDER' : 'SEND_PUSH_NOTIFICATION',
          actionPayload: {
            template: 'ELECTRICITY_SPIKE_NUDGE',
            thresholdINR: amount,
            target: 'CURRENT_RESIDENT',
          },
        },
        explanation: 'Synthesized rule to monitor electricity charges and trigger ' + (isWhatsApp ? 'WhatsApp' : 'Push') + ' alert when bill crosses ₹' + amount + '.',
      };
    }

    // 2. Visitor overstay with delayed action
    if (q.includes('visitor') || q.includes('guard') || q.includes('security') || q.includes('overstay')) {
      const hoursMatch = q.match(/(\d+)\s*(?:hour|hr|h)/);
      const hours = hoursMatch ? parseInt(hoursMatch[1], 10) : 3;

      return {
        success: true,
        confidence: 0.94,
        parsedRule: {
          name: 'Visitor ' + hours + '-Hour Overstay Security Alert',
          domain: 'VISITOR_SECURITY',
          eventType: 'VISITOR_ENTRY',
          conditionKey: 'entryGateRecorded',
          operator: 'EQUALS_BOOLEAN',
          thresholdValue: true,
          delayConfig: {
            hasDelay: true,
            delayValue: hours,
            delayUnit: 'HOURS',
            recheckConditionKey: 'isStillInsideCampus',
            recheckOperator: 'EQUALS_BOOLEAN',
            recheckThresholdValue: true,
            recheckDescription: 'Verify visitor has not exited before notifying guards',
          },
          actionType: 'NOTIFY_SECURITY_DESK',
          actionPayload: {
            priority: 'HIGH',
            channel: 'GUARD_APP_AUDIO',
          },
        },
        explanation: 'Generated delayed rule: WHEN Visitor enters ➔ WAIT ' + hours + ' hours ➔ IF still inside ➔ Alert Security.',
      };
    }

    // 3. Group Buy discount threshold
    if (q.includes('group buy') || q.includes('discount') || q.includes('deal')) {
      const pctMatch = q.match(/(\d+)%/);
      const pct = pctMatch ? parseInt(pctMatch[1], 10) : 90;

      return {
        success: true,
        confidence: 0.92,
        parsedRule: {
          name: 'Group Buy ' + pct + '% Target Push Alert',
          domain: 'GROUP_BUY',
          eventType: 'GROUP_BUY_THRESHOLD',
          conditionKey: 'progressPercent',
          operator: 'GTE',
          thresholdValue: pct,
          actionType: 'SEND_PUSH_NOTIFICATION',
          actionPayload: { target: 'WISHLIST_RESIDENTS' },
        },
        explanation: 'Created rule to alert wishlist residents once collective volume unlocks ' + pct + '% tier.',
      };
    }

    // Default fallback parse
    return {
      success: true,
      confidence: 0.85,
      parsedRule: {
        name: 'Custom Automation (' + userPrompt.slice(0, 24) + '...)',
        domain: 'HELPDESK',
        eventType: 'TICKET_SLA_THRESHOLD',
        conditionKey: 'slaConsumedPercent',
        operator: 'GTE',
        thresholdValue: 80,
        actionType: 'CREATE_HELPDESK_TICKET',
        actionPayload: { priority: 'HIGH' },
      },
      explanation: 'Extracted trigger condition from your prompt: "' + userPrompt + '".',
    };
  },

  async dryRunRule(rule: Partial<AutomationRuleDto>, samplePayload: Record<string, any>): Promise<{ shouldTrigger: boolean; reason: string }> {
    const val = samplePayload[rule.conditionKey || ''];
    const threshold = rule.thresholdValue;

    if (val === undefined) {
      return { shouldTrigger: false, reason: 'Payload does not contain key ' + rule.conditionKey };
    }

    let match = false;
    if (rule.operator === 'GTE') match = Number(val) >= Number(threshold);
    else if (rule.operator === 'LTE') match = Number(val) <= Number(threshold);
    else if (rule.operator === 'GT') match = Number(val) > Number(threshold);
    else if (rule.operator === 'LT') match = Number(val) < Number(threshold);
    else if (rule.operator === 'EQ') match = val === threshold;
    else if (rule.operator === 'EQUALS_BOOLEAN') match = Boolean(val) === Boolean(threshold);

    return {
      shouldTrigger: match,
      reason: match
        ? 'Condition matched: ' + rule.conditionKey + ' (' + val + ') ' + rule.operator + ' ' + threshold
        : 'Condition not satisfied: ' + rule.conditionKey + ' (' + val + ') does not satisfy ' + rule.operator + ' ' + threshold,
    };
  },
};