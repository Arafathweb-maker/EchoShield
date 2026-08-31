import { supabase } from "../lib/supabase";
import { generateUUID, isValidUUID } from "../utils/crypto";
import auditService from "./auditService";

const NOTES_STORAGE_KEY = "echoshield_case_notes";

function getLocalNotes() {
  try {
    const raw = localStorage.getItem(NOTES_STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveLocalNotes(notes) {
  try {
    localStorage.setItem(NOTES_STORAGE_KEY, JSON.stringify(notes));
  } catch (e) {
    console.error("Failed to save notes locally", e);
  }
}

export const noteService = {
  async getNotesByCase(caseId) {
    if (!caseId) return [];

    try {
      if (supabase && isValidUUID(caseId)) {
        const { data, error } = await supabase
          .from("notes")
          .select("*")
          .eq("case_id", caseId)
          .order("created_at", { ascending: false });
        if (!error && data && data.length > 0) return data;
      }
    } catch {
      // Fallback
    }

    const local = getLocalNotes();
    return local.filter((n) => n.case_id === caseId).sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  },

  async addNote({ caseId, title, content, isConfidential = false, user }) {
    const noteId = generateUUID();
    const notePayload = {
      id: noteId,
      case_id: caseId,
      title: title || "Investigator Note",
      content,
      is_confidential: isConfidential,
      author_id: (user?.id && isValidUUID(user.id)) ? user.id : null,
      author_email: user?.email || "investigator@echoshield.io",
      author_name: user?.user_metadata?.full_name || user?.email?.split("@")[0] || "Investigator",
    };

    if (supabase) {
      const { error } = await supabase
        .from("notes")
        .insert([notePayload]);

      if (error) {
        console.error("Failed to add note in Supabase:", error);
        throw new Error(error.message || "Failed to save note to database");
      }
    }

    const newNote = {
      ...notePayload,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    const local = getLocalNotes();
    local.unshift(newNote);
    saveLocalNotes(local);

    await auditService.logEvent({
      caseId,
      action: "NOTE_ADDED",
      description: `Investigator note added: "${newNote.title}"`,
      metadata: { note_id: newNote.id },
      user,
    });

    return newNote;
  },

  async deleteNote(noteId, user) {
    const local = getLocalNotes();
    const existing = local.find((n) => n.id === noteId);

    if (supabase && isValidUUID(noteId)) {
      const { error } = await supabase.from("notes").delete().eq("id", noteId);
      if (error) {
        console.error("Failed to delete note in Supabase:", error);
        throw new Error(error.message || "Failed to delete note from database");
      }
    }

    const filtered = local.filter((n) => n.id !== noteId);
    saveLocalNotes(filtered);

    if (existing) {
      await auditService.logEvent({
        caseId: existing.case_id,
        action: "NOTE_DELETED",
        description: `Note "${existing.title}" deleted`,
        metadata: { note_id: noteId },
        user,
      });
    }

    return true;
  },
};

export default noteService;
