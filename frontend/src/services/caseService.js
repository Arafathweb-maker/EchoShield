import { supabase } from "../lib/supabase";
import { generateCaseNumber, generateUUID, isValidUUID } from "../utils/crypto";
import auditService from "./auditService";

const CASES_STORAGE_KEY = "echoshield_cases_vault";

function getLocalCases() {
  try {
    const raw = localStorage.getItem(CASES_STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveLocalCases(cases) {
  try {
    localStorage.setItem(CASES_STORAGE_KEY, JSON.stringify(cases));
  } catch (e) {
    console.error("Failed to save cases locally", e);
  }
}

export const caseService = {
  async getCases({ status = "ALL", priority = "ALL", search = "", sortBy = "created_at", sortOrder = "desc" } = {}) {
    let cases = [];

    try {
      if (supabase) {
        let query = supabase.from("cases").select("*");
        if (status && status !== "ALL") query = query.eq("status", status);
        if (priority && priority !== "ALL") query = query.eq("priority", priority);
        query = query.order(sortBy, { ascending: sortOrder === "asc" });
        const { data, error } = await query;
        if (!error && data && data.length > 0) {
          cases = data;
        }
      }
    } catch {
      // Fallback to local
    }

    if (cases.length === 0) {
      cases = getLocalCases();
    }

    // Apply local filters
    if (status && status !== "ALL") {
      cases = cases.filter((c) => c.status === status);
    }
    if (priority && priority !== "ALL") {
      cases = cases.filter((c) => c.priority === priority);
    }
    if (search && search.trim() !== "") {
      const q = search.toLowerCase();
      cases = cases.filter(
        (c) =>
          c.title?.toLowerCase().includes(q) ||
          c.case_number?.toLowerCase().includes(q) ||
          c.description?.toLowerCase().includes(q) ||
          c.location?.toLowerCase().includes(q)
      );
    }

    // Sort
    cases.sort((a, b) => {
      const valA = new Date(a[sortBy] || 0).getTime();
      const valB = new Date(b[sortBy] || 0).getTime();
      return sortOrder === "asc" ? valA - valB : valB - valA;
    });

    return cases;
  },

  async getCaseById(id) {
    if (!id) return null;

    try {
      if (supabase) {
        let query = supabase.from("cases").select("*");
        if (isValidUUID(id)) {
          query = query.eq("id", id);
        } else {
          query = query.eq("case_number", id);
        }
        const { data, error } = await query.maybeSingle();
        if (!error && data) return data;
      }
    } catch {
      // Fallback to local
    }

    const local = getLocalCases();
    return local.find((c) => c.id === id || c.case_number === id) || null;
  },

  async createCase(caseData, user) {
    let currentUserId = (user?.id && isValidUUID(user.id)) ? user.id : null;
    let currentUserEmail = user?.email || null;

    if (supabase) {
      try {
        const { data: authData, error: authError } = await supabase.auth.getUser();
        if (authData?.user?.id && isValidUUID(authData.user.id)) {
          currentUserId = authData.user.id;
          currentUserEmail = authData.user.email || currentUserEmail;
        } else if (authError) {
          console.warn("Supabase auth session lookup warning:", authError.message);
        }
      } catch (err) {
        console.warn("Could not retrieve active session:", err);
      }

      if (!currentUserId) {
        throw new Error("Authentication required: Active user session not found. Please log in before creating an investigation case.");
      }
    }

    const caseId = generateUUID();
    const casePayload = {
      id: caseId,
      case_number: caseData.case_number || generateCaseNumber(),
      title: caseData.title || "Untitled Incident",
      description: caseData.description || "",
      category: caseData.category || "Digital Forensics",
      priority: caseData.priority || "MEDIUM", // LOW, MEDIUM, HIGH, CRITICAL
      status: caseData.status || "OPEN", // OPEN, IN_PROGRESS, ON_HOLD, CLOSED, ARCHIVED
      incident_date: caseData.incident_date || new Date().toISOString().split("T")[0],
      location: caseData.location || "Online / Digital Space",
      created_by: currentUserId || null,
      creator_email: currentUserEmail || "investigator@echoshield.io",
      assigned_to: caseData.assigned_to || currentUserEmail || "Unassigned",
    };

    if (supabase) {
      const { error } = await supabase
        .from("cases")
        .insert([casePayload]);

      if (error) {
        console.error("Failed to create case in Supabase:", error);
        throw new Error(error.message || "Failed to create case in database");
      }
    }

    const newCase = {
      ...casePayload,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      closed_at: null,
    };

    const local = getLocalCases();
    local.unshift(newCase);
    saveLocalCases(local);

    // Record audit event
    await auditService.logEvent({
      caseId: newCase.id,
      action: "CASE_CREATED",
      description: `Case "${newCase.title}" (${newCase.case_number}) created with priority ${newCase.priority}`,
      metadata: { case_number: newCase.case_number, priority: newCase.priority },
      user: { id: currentUserId, email: currentUserEmail },
    });

    return newCase;
  },

  async updateCase(id, updates, user) {
    const local = getLocalCases();
    const index = local.findIndex((c) => c.id === id || c.case_number === id);

    const updatedFields = {
      ...updates,
      updated_at: new Date().toISOString(),
    };

    if (updates.status === "CLOSED" && !updates.closed_at) {
      updatedFields.closed_at = new Date().toISOString();
    }

    let updatedCase;

    if (supabase && isValidUUID(id)) {
      const { error } = await supabase
        .from("cases")
        .update(updatedFields)
        .eq("id", id);

      if (error) {
        console.error("Failed to update case in Supabase:", error);
        throw new Error(error.message || "Failed to update case in database");
      }
      updatedCase = {
        ...(index >= 0 ? local[index] : {}),
        id,
        ...updatedFields,
      };
    } else {
      updatedCase = {
        ...(index >= 0 ? local[index] : {}),
        ...updatedFields,
      };
    }

    if (index >= 0) {
      local[index] = updatedCase;
    } else {
      local.unshift(updatedCase);
    }
    saveLocalCases(local);

    // Record audit event
    await auditService.logEvent({
      caseId: id,
      action: "CASE_UPDATED",
      description: `Case "${updatedCase.title}" updated`,
      metadata: updates,
      user,
    });

    return updatedCase;
  },

  async deleteCase(id, user) {
    const local = getLocalCases();
    const existing = local.find((c) => c.id === id || c.case_number === id);

    if (supabase && isValidUUID(id)) {
      const { error } = await supabase.from("cases").delete().eq("id", id);
      if (error) {
        console.error("Failed to delete case in Supabase:", error);
        throw new Error(error.message || "Failed to delete case from database");
      }
    }

    const filtered = local.filter((c) => c.id !== id && c.case_number !== id);
    saveLocalCases(filtered);

    await auditService.logEvent({
      caseId: id,
      action: "CASE_DELETED",
      description: `Case "${existing?.title || id}" deleted`,
      metadata: { id },
      user,
    });

    return true;
  },

  async getCaseStats() {
    const allCases = await this.getCases();
    return {
      total: allCases.length,
      open: allCases.filter((c) => c.status === "OPEN").length,
      in_progress: allCases.filter((c) => c.status === "IN_PROGRESS").length,
      on_hold: allCases.filter((c) => c.status === "ON_HOLD").length,
      closed: allCases.filter((c) => c.status === "CLOSED").length,
      archived: allCases.filter((c) => c.status === "ARCHIVED").length,
      critical: allCases.filter((c) => c.priority === "CRITICAL").length,
      high: allCases.filter((c) => c.priority === "HIGH").length,
    };
  },
};

export default caseService;
