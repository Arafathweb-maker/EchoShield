import { supabase } from "../lib/supabase";
import { generateUUID, isValidUUID } from "../utils/crypto";
import auditService from "./auditService";

const TIMELINE_STORAGE_KEY = "echoshield_timeline_events";

function getLocalTimeline() {
  try {
    const raw = localStorage.getItem(TIMELINE_STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveLocalTimeline(events) {
  try {
    localStorage.setItem(TIMELINE_STORAGE_KEY, JSON.stringify(events));
  } catch (e) {
    console.error("Failed to save timeline locally", e);
  }
}

export const timelineService = {
  async getEventsByCase(caseId) {
    if (!caseId) return [];

    try {
      if (supabase && isValidUUID(caseId)) {
        const { data, error } = await supabase
          .from("timeline_events")
          .select("*")
          .eq("case_id", caseId)
          .order("event_time", { ascending: false });
        if (!error && data && data.length > 0) return data;
      }
    } catch {
      // Fallback
    }

    const local = getLocalTimeline();
    return local.filter((t) => t.case_id === caseId).sort((a, b) => new Date(b.event_time) - new Date(a.event_time));
  },

  async addEvent({ caseId, title, description, eventType = "INVESTIGATION_UPDATE", eventTime = new Date().toISOString(), user }) {
    const eventId = generateUUID();
    const eventPayload = {
      id: eventId,
      case_id: caseId,
      title,
      description,
      event_type: eventType,
      event_time: eventTime,
      created_by: (user?.id && isValidUUID(user.id)) ? user.id : null,
      creator_email: user?.email || "investigator@echoshield.io",
    };

    if (supabase) {
      const { error } = await supabase
        .from("timeline_events")
        .insert([eventPayload]);

      if (error) {
        console.error("Failed to add timeline event in Supabase:", error);
        throw new Error(error.message || "Failed to save timeline event to database");
      }
    }

    const newEvent = {
      ...eventPayload,
      created_at: new Date().toISOString(),
    };

    const local = getLocalTimeline();
    local.unshift(newEvent);
    saveLocalTimeline(local);

    await auditService.logEvent({
      caseId,
      action: "TIMELINE_EVENT_ADDED",
      description: `Timeline event added: "${title}"`,
      metadata: { event_type: eventType, title },
      user,
    });

    return newEvent;
  },

  async deleteEvent(eventId) {
    const local = getLocalTimeline();
    const filtered = local.filter((e) => e.id !== eventId);
    saveLocalTimeline(filtered);

    if (supabase && isValidUUID(eventId)) {
      const { error } = await supabase.from("timeline_events").delete().eq("id", eventId);
      if (error) {
        console.error("Failed to delete timeline event in Supabase:", error);
        throw new Error(error.message || "Failed to delete timeline event from database");
      }
    }

    return true;
  },
};

export default timelineService;
