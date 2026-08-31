import { supabase } from "../lib/supabase";
import { generateUUID, isValidUUID } from "../utils/crypto";

const AUDIT_STORAGE_KEY = "echoshield_audit_logs";

function getLocalLogs() {
  try {
    const raw = localStorage.getItem(AUDIT_STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveLocalLogs(logs) {
  try {
    localStorage.setItem(AUDIT_STORAGE_KEY, JSON.stringify(logs));
  } catch (e) {
    console.error("Failed to save audit logs locally", e);
  }
}

export const auditService = {
  async logEvent({ caseId = null, evidenceId = null, action, description, metadata = {}, user = null }) {
    const logId = generateUUID();
    const logPayload = {
      id: logId,
      case_id: (caseId && isValidUUID(caseId)) ? caseId : null,
      evidence_id: (evidenceId && isValidUUID(evidenceId)) ? evidenceId : null,
      user_id: (user?.id && isValidUUID(user.id)) ? user.id : null,
      user_email: user?.email || "system@echoshield.local",
      user_role: user?.user_metadata?.role || user?.role || "USER",
      action,
      description,
      metadata,
    };

    if (supabase) {
      const { error } = await supabase
        .from("audit_logs")
        .insert([logPayload]);

      if (error) {
        console.warn("Audit log remote insertion warning:", error.message);
      }
    }

    const logEntry = {
      ...logPayload,
      created_at: new Date().toISOString(),
    };

    // Always maintain local audit store
    const local = getLocalLogs();
    local.unshift(logEntry);
    saveLocalLogs(local.slice(0, 500)); // maintain last 500 records

    return logEntry;
  },

  async getLogs({ caseId = null, evidenceId = null, limit = 50 } = {}) {
    try {
      if (supabase) {
        let query = supabase
          .from("audit_logs")
          .select("*")
          .order("created_at", { ascending: false })
          .limit(limit);

        if (caseId && isValidUUID(caseId)) {
          query = query.eq("case_id", caseId);
        }
        if (evidenceId && isValidUUID(evidenceId)) {
          query = query.eq("evidence_id", evidenceId);
        }

        const { data, error } = await query;
        if (!error && data && data.length > 0) {
          return data;
        }
      }
    } catch {
      // Fallback
    }

    const local = getLocalLogs();
    let filtered = local;
    if (caseId) {
      filtered = filtered.filter((l) => l.case_id === caseId);
    }
    if (evidenceId) {
      filtered = filtered.filter((l) => l.evidence_id === evidenceId);
    }
    return filtered.slice(0, limit);
  },

  async clearLocalLogs() {
    localStorage.removeItem(AUDIT_STORAGE_KEY);
  },
};

export default auditService;
