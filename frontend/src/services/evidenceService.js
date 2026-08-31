import { supabase } from "../lib/supabase";
import { calculateFileHash, generateUUID, isValidUUID } from "../utils/crypto";
import {
  saveArtifactToIndexedDB,
  getArtifactFromIndexedDB,
  getArtifactBlobFromIndexedDB,
  dataUrlToBlob,
  triggerBlobDownload,
} from "../utils/artifactStore";
import auditService from "./auditService";

export const EVIDENCE_BUCKET = "evidence";
const EVIDENCE_STORAGE_KEY = "echoshield_evidence_vault";

function getLocalEvidence() {
  try {
    const raw = localStorage.getItem(EVIDENCE_STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveLocalEvidence(items) {
  try {
    localStorage.setItem(EVIDENCE_STORAGE_KEY, JSON.stringify(items));
  } catch (e) {
    console.error("Failed to save evidence locally", e);
  }
}

export const evidenceService = {
  async getEvidenceByCase(caseId) {
    if (!caseId) return [];

    let remoteEvidence = [];
    try {
      if (supabase && isValidUUID(caseId)) {
        const { data, error } = await supabase
          .from("evidence")
          .select("*")
          .eq("case_id", caseId)
          .order("created_at", { ascending: false });
        if (!error && Array.isArray(data)) {
          remoteEvidence = data;
        }
      }
    } catch (err) {
      console.warn("Supabase case evidence fetch warning:", err);
    }

    const local = getLocalEvidence().filter((e) => e.case_id === caseId);
    const combinedMap = new Map();
    remoteEvidence.forEach((item) => combinedMap.set(item.id, item));
    local.forEach((item) => {
      if (!combinedMap.has(item.id)) {
        combinedMap.set(item.id, item);
      }
    });

    const combined = Array.from(combinedMap.values());
    combined.sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0));
    return combined;
  },

  async getAllEvidence() {
    let remoteEvidence = [];
    try {
      if (supabase) {
        const { data, error } = await supabase
          .from("evidence")
          .select("*")
          .order("created_at", { ascending: false });
        if (!error && Array.isArray(data)) {
          remoteEvidence = data;
        }
      }
    } catch (err) {
      console.warn("Supabase evidence fetch warning:", err);
    }

    const local = getLocalEvidence();
    const combinedMap = new Map();
    remoteEvidence.forEach((item) => combinedMap.set(item.id, item));
    local.forEach((item) => {
      if (!combinedMap.has(item.id)) {
        combinedMap.set(item.id, item);
      }
    });

    const combined = Array.from(combinedMap.values());
    combined.sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0));
    return combined;
  },

  async getEvidenceById(id) {
    if (!id) return null;
    let record = null;
    try {
      if (supabase && isValidUUID(id)) {
        const { data, error } = await supabase.from("evidence").select("*").eq("id", id).maybeSingle();
        if (!error && data) record = data;
      }
    } catch {
      // Fallback
    }

    if (!record) {
      const local = getLocalEvidence();
      record = local.find((e) => e.id === id) || null;
    }

    if (record) {
      try {
        const storedArtifactUrl = await getArtifactFromIndexedDB(id);
        if (storedArtifactUrl) {
          record = { ...record, preview_data: storedArtifactUrl };
        }
      } catch (e) {
        console.warn("IndexedDB artifact recovery notice:", e);
      }
    }

    return record;
  },

  async uploadEvidence({ caseId, file, description, category = "Digital Document", source = "Direct Upload", user }) {
    if (!file) throw new Error("No file provided for evidence upload.");
    if (!caseId || !isValidUUID(caseId)) {
      throw new Error("Invalid Case ID: Evidence must be linked to a valid investigation case UUID.");
    }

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
    }

    // 1. Compute cryptographic SHA-256 checksum
    const hash = await calculateFileHash(file);
    const evidenceId = generateUUID();

    let fileUrl = "";
    let storagePath = "";

    // 2. Upload binary to Supabase Storage Bucket ('evidence')
    if (supabase) {
      const sanitizedFileName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
      storagePath = `${caseId}/${evidenceId}_${sanitizedFileName}`;

      const { error: uploadError } = await supabase.storage
        .from(EVIDENCE_BUCKET)
        .upload(storagePath, file, {
          cacheControl: "3600",
          upsert: false,
        });

      if (uploadError) {
        throw new Error(
          `Failed to store evidence file in Supabase Storage bucket "${EVIDENCE_BUCKET}": ${uploadError.message}. No evidence record was created.`
        );
      }

      const { data: publicUrlData } = supabase.storage
        .from(EVIDENCE_BUCKET)
        .getPublicUrl(storagePath);
      fileUrl = publicUrlData?.publicUrl || storagePath;
    }

    let previewDataUrl = "";
    if (file && (file.type?.startsWith("image/") || /\.(jpg|jpeg|png|gif|webp|svg|bmp)$/i.test(file.name))) {
      try {
        previewDataUrl = await new Promise((resolve) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result || "");
          reader.onerror = () => resolve("");
          reader.readAsDataURL(file);
        });
      } catch {
        previewDataUrl = "";
      }
    }

    if (!fileUrl) {
      fileUrl = previewDataUrl || "";
    }

    // 3. Insert into public.evidence table
    const evidencePayload = {
      id: evidenceId,
      case_id: caseId,
      file_name: file.name,
      file_type: file.type || "application/octet-stream",
      file_size: file.size,
      file_url: fileUrl,
      preview_data: previewDataUrl || null,
      hash,
      hash_algorithm: "SHA-256",
      description: description || "Forensic artifact",
      category: category || "Digital Document",
      source: source || "Direct Upload",
      status: "SECURED",
      integrity_status: "VERIFIED",
      uploaded_by: currentUserId || null,
      uploader_email: currentUserEmail || "investigator@echoshield.io",
    };

    if (supabase) {
      const { error: insertError } = await supabase
        .from("evidence")
        .insert([evidencePayload]);

      if (insertError) {
        throw new Error(`Failed to create evidence record in database: ${insertError.message}`);
      }
    }

    const evidenceRecord = {
      ...evidencePayload,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    // Persist full file / blob / data URL into IndexedDB
    try {
      await saveArtifactToIndexedDB(evidenceId, file, previewDataUrl);
    } catch (dbErr) {
      console.warn("IndexedDB artifact persistence warning:", dbErr);
    }

    const local = getLocalEvidence();
    local.unshift(evidenceRecord);
    saveLocalEvidence(local);

    // Record audit event
    try {
      await auditService.logEvent({
        caseId,
        evidenceId: evidenceRecord.id,
        action: "EVIDENCE_UPLOADED",
        description: `Uploaded evidence artifact "${file.name}" with SHA-256 fingerprint: ${hash.substring(0, 16)}...`,
        metadata: {
          file_name: file.name,
          file_size: file.size,
          hash,
          storage_path: storagePath || null,
        },
        user: { id: currentUserId, email: currentUserEmail },
      });
    } catch (auditErr) {
      console.warn("Audit logging notice:", auditErr);
    }

    return evidenceRecord;
  },

  async getStoredEvidenceBlob(evidence) {
    if (!evidence) return null;
    const evidenceId = evidence.id;
    const canonicalObjectPath = getStoragePath(evidence);

    console.info(`[EchoShield Forensic Storage] Retrieving artifact: id=${evidenceId}, bucket=${EVIDENCE_BUCKET}, path=${canonicalObjectPath}`);

    // 1. Primary: Direct Authenticated Supabase Storage Download API
    if (supabase && canonicalObjectPath) {
      try {
        const { data: fileBlob, error: dlError } = await supabase.storage
          .from(EVIDENCE_BUCKET)
          .download(canonicalObjectPath);

        if (!dlError && fileBlob && fileBlob.size > 0) {
          console.info(`[EchoShield Forensic Storage] Successfully retrieved file from Supabase Storage (${canonicalObjectPath}): ${fileBlob.size} bytes`);
          return fileBlob;
        } else if (dlError) {
          console.warn(`[EchoShield Forensic Storage] Supabase Storage download notice (${canonicalObjectPath}): ${dlError.message}`);
        }
      } catch (storageErr) {
        console.warn(`[EchoShield Forensic Storage] Supabase Storage client exception:`, storageErr);
      }
    }

    // 2. Candidate paths in Supabase Storage (e.g., caseId/filename, raw filename)
    const candidatePaths = getCandidateStoragePaths(evidence);
    if (supabase && candidatePaths.length > 0) {
      for (const altPath of candidatePaths) {
        if (altPath === canonicalObjectPath) continue;
        try {
          const { data: fileBlob, error: altError } = await supabase.storage
            .from(EVIDENCE_BUCKET)
            .download(altPath);

          if (!altError && fileBlob && fileBlob.size > 0) {
            console.info(`[EchoShield Forensic Storage] Successfully retrieved file from Supabase Storage alternate path (${altPath}): ${fileBlob.size} bytes`);
            return fileBlob;
          }
        } catch {}
      }
    }

    // 3. Fallback: Persistent local IndexedDB Forensic Store (saved locally during intake)
    if (evidenceId) {
      try {
        const idbBlob = await getArtifactBlobFromIndexedDB(evidenceId);
        if (idbBlob && idbBlob.size > 0) {
          console.info(`[EchoShield Forensic Storage] Retrieved genuine Blob from IndexedDB: ${idbBlob.size} bytes`);
          return idbBlob;
        }
      } catch (idbErr) {
        console.warn("[EchoShield Forensic Storage] IndexedDB lookup notice:", idbErr);
      }
    }

    // 4. Fallback: Base64 Data URL conversion (if stored directly as data:)
    if (evidence.preview_data && typeof evidence.preview_data === "string" && evidence.preview_data.startsWith("data:")) {
      const blob = dataUrlToBlob(evidence.preview_data);
      if (blob && blob.size > 0) return blob;
    }
    if (evidence.file_url && typeof evidence.file_url === "string" && evidence.file_url.startsWith("data:")) {
      const blob = dataUrlToBlob(evidence.file_url);
      if (blob && blob.size > 0) return blob;
    }

    // 5. Fallback: LocalStorage cache
    if (evidenceId) {
      try {
        const localItems = getLocalEvidence();
        const localItem = localItems.find((e) => e.id === evidenceId);
        if (localItem) {
          if (localItem.preview_data?.startsWith("data:")) {
            const blob = dataUrlToBlob(localItem.preview_data);
            if (blob && blob.size > 0) return blob;
          }
          if (localItem.file_url?.startsWith("data:")) {
            const blob = dataUrlToBlob(localItem.file_url);
            if (blob && blob.size > 0) return blob;
          }
        }
      } catch {}
    }

    return null;
  },

  async verifyIntegrity(evidenceOrId, file = null, user = null) {
    let evidence = null;
    if (typeof evidenceOrId === "object" && evidenceOrId !== null) {
      evidence = evidenceOrId;
    } else {
      evidence = await this.getEvidenceById(evidenceOrId);
    }

    if (!evidence) throw new Error("Evidence record not found.");
    if (!evidence.hash) throw new Error("Missing registered master SHA-256 hash for this evidence.");

    let targetFileOrBlob = file;
    let mode = "LOCAL_FILE";

    // Primary: Retrieve the original stored evidence file directly from Supabase Storage
    if (!targetFileOrBlob) {
      mode = "VAULT_STORAGE";
      targetFileOrBlob = await this.getStoredEvidenceBlob(evidence);
    }

    if (!targetFileOrBlob) {
      const canonicalPath = getStoragePath(evidence) || "unknown";
      throw new Error(
        `Stored evidence file could not be retrieved. The evidence record exists, but its Storage object is unavailable in bucket "${EVIDENCE_BUCKET}" (path: "${canonicalPath}").`
      );
    }

    // Convert retrieved Blob into ArrayBuffer and calculate SHA-256 using native Web Crypto API
    const arrayBuffer = await targetFileOrBlob.arrayBuffer();
    const hashBuffer = await crypto.subtle.digest("SHA-256", arrayBuffer);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    const calculatedHash = hashArray.map((b) => b.toString(16).padStart(2, "0")).join("").toLowerCase();

    const registeredHash = (evidence.hash || "").trim().toLowerCase();
    const match = registeredHash === calculatedHash;
    const timestamp = new Date().toISOString();
    const newStatus = match ? "VERIFIED" : "WARNING";

    // Update integrity status & audit timestamp in Supabase Database (never modifying the registered master hash)
    if (supabase && isValidUUID(evidence.id)) {
      try {
        const { error } = await supabase
          .from("evidence")
          .update({
            integrity_status: newStatus,
            last_verified_at: timestamp,
            updated_at: timestamp,
          })
          .eq("id", evidence.id);

        if (error) {
          console.warn("Supabase integrity status update notice:", error.message);
        }
      } catch (err) {
        console.warn("Supabase integrity update error:", err);
      }
    }

    // Update in Local Storage vault
    const local = getLocalEvidence();
    const idx = local.findIndex((e) => e.id === evidence.id);
    if (idx >= 0) {
      local[idx].integrity_status = newStatus;
      local[idx].last_verified_at = timestamp;
      local[idx].updated_at = timestamp;
      saveLocalEvidence(local);
    }

    // Record tamper-evident event in Audit Trail
    try {
      await auditService.logEvent({
        caseId: evidence.case_id,
        evidenceId: evidence.id,
        action: match ? "EVIDENCE_INTEGRITY_VERIFIED" : "EVIDENCE_INTEGRITY_FAILED",
        description: match
          ? `Cryptographic integrity verified for "${evidence.file_name}". 100% SHA-256 match (${calculatedHash.substring(0, 16)}...).`
          : `Integrity check FAILED for "${evidence.file_name}". Hash mismatch! Registered: ${evidence.hash.substring(0, 16)}..., Calculated: ${calculatedHash.substring(0, 16)}...`,
        metadata: {
          file_name: evidence.file_name,
          bucket: EVIDENCE_BUCKET,
          storage_path: getStoragePath(evidence),
          registered_hash: evidence.hash,
          calculated_hash: calculatedHash,
          algorithm: "SHA-256",
          verification_mode: mode,
          verified: match,
        },
        user,
      });
    } catch (auditErr) {
      console.warn("Audit logging notice:", auditErr);
    }

    return {
      verified: match,
      storedHash: evidence.hash,
      calculatedHash,
      algorithm: "SHA-256",
      timestamp,
      mode,
      verifierEmail: user?.email || "Investigator",
      verifierId: user?.id || null,
      statusLabel: match ? "VERIFIED — TAMPER-FREE" : "INTEGRITY MISMATCH — FILE HAS CHANGED",
      evidence: {
        ...evidence,
        integrity_status: newStatus,
        last_verified_at: timestamp,
      },
    };
  },

  async resyncStoredBinary(evidenceOrId, file, user = null) {
    if (!file) throw new Error("No file selected for re-sync.");

    let evidence = null;
    if (typeof evidenceOrId === "object" && evidenceOrId !== null) {
      evidence = evidenceOrId;
    } else {
      evidence = await this.getEvidenceById(evidenceOrId);
    }

    if (!evidence) throw new Error("Evidence record not found.");
    if (!evidence.hash) throw new Error("Missing registered master SHA-256 hash for this evidence.");

    // Step 1: Calculate SHA-256 from actual file bytes
    const localHash = await calculateFileHash(file);
    const registeredHash = (evidence.hash || "").trim().toLowerCase();
    const computedLocalHash = (localHash || "").trim().toLowerCase();

    // Step 2: If hashes DO NOT match, reject upload immediately
    if (registeredHash !== computedLocalHash) {
      throw new Error(
        `Selected file does not match the registered evidence hash. Registered: ${registeredHash.substring(0, 16)}..., Selected file: ${computedLocalHash.substring(0, 16)}...`
      );
    }

    // Step 3: Derive canonical bucket and path
    const { bucket, path } = getEvidenceStorageObject(evidence);
    if (!path) throw new Error("Unable to determine canonical storage path for this evidence record.");

    if (!supabase) throw new Error("Supabase client is not available.");

    // Step 4: Check whether target Storage object already exists
    let existingBlob = null;
    try {
      const { data: checkData, error: checkError } = await supabase.storage
        .from(bucket)
        .download(path);
      if (!checkError && checkData && checkData.size > 0) {
        existingBlob = checkData;
      }
    } catch {}

    // Step 5: If missing, upload the verified original file to the exact expected path
    if (!existingBlob) {
      const { error: uploadError } = await supabase.storage
        .from(bucket)
        .upload(path, file, {
          cacheControl: "3600",
          upsert: false,
        });

      if (uploadError) {
        throw new Error(`Failed to upload verified file to Supabase Storage (${bucket}/${path}): ${uploadError.message}`);
      }
    }

    // Also persist in IndexedDB for resilient local caching
    try {
      await saveArtifactToIndexedDB(evidence.id, file);
    } catch {}

    // Step 6: Retrieve the object again through Supabase Storage
    const { data: retrievedBlob, error: retrieveError } = await supabase.storage
      .from(bucket)
      .download(path);

    if (retrieveError || !retrievedBlob) {
      throw new Error(`Re-sync upload completed, but could not retrieve object from Supabase Storage: ${retrieveError?.message || "Object not found"}`);
    }

    // Step 7: Calculate SHA-256 again from the retrieved Storage bytes
    const arrayBuffer = await retrievedBlob.arrayBuffer();
    const hashBuffer = await crypto.subtle.digest("SHA-256", arrayBuffer);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    const finalCalculatedHash = hashArray.map((b) => b.toString(16).padStart(2, "0")).join("").toLowerCase();

    // Step 8: Compare retrieved hash with stored master hash
    const match = registeredHash === finalCalculatedHash;
    if (!match) {
      throw new Error(
        `Integrity check failed after storage retrieval. Registered: ${registeredHash.substring(0, 16)}..., Retrieved from storage: ${finalCalculatedHash.substring(0, 16)}...`
      );
    }

    const timestamp = new Date().toISOString();

    // Log tamper-evident audit event
    try {
      await auditService.logEvent({
        caseId: evidence.case_id,
        evidenceId: evidence.id,
        action: "EVIDENCE_INTEGRITY_VERIFIED",
        description: `Binary artifact re-synced to Supabase Storage ("${bucket}/${path}") and cryptographic integrity verified for "${evidence.file_name}" (100% SHA-256 match).`,
        metadata: {
          file_name: evidence.file_name,
          bucket,
          storage_path: path,
          registered_hash: evidence.hash,
          calculated_hash: finalCalculatedHash,
          algorithm: "SHA-256",
          verification_mode: "STORAGE_RESYNC",
          verified: true,
        },
        user,
      });
    } catch (auditErr) {
      console.warn("Audit logging notice:", auditErr);
    }

    return {
      verified: true,
      storedHash: evidence.hash,
      calculatedHash: finalCalculatedHash,
      algorithm: "SHA-256",
      timestamp,
      mode: "STORAGE_RESYNC",
      verifierEmail: user?.email || "Investigator",
      verifierId: user?.id || null,
      statusLabel: "VERIFIED — TAMPER-FREE",
      evidence: {
        ...evidence,
        integrity_status: "VERIFIED",
        last_verified_at: timestamp,
      },
    };
  },

  async logEvidenceViewed(evidenceId, user = null) {
    if (!evidenceId) return;
    try {
      const evidence = await this.getEvidenceById(evidenceId);
      if (!evidence) return;

      await auditService.logEvent({
        caseId: evidence.case_id,
        evidenceId: evidence.id,
        action: "EVIDENCE_VIEWED",
        description: `Investigator viewed evidence artifact "${evidence.file_name}" (SHA-256: ${evidence.hash.substring(0, 16)}...)`,
        metadata: {
          file_name: evidence.file_name,
          category: evidence.category,
          hash: evidence.hash,
        },
        user,
      });
    } catch (e) {
      console.warn("Evidence view audit logging notice:", e);
    }
  },

  async deleteEvidence(id, user) {
    const local = getLocalEvidence();
    const existing = local.find((e) => e.id === id);

    if (supabase && isValidUUID(id)) {
      try {
        const { error } = await supabase.from("evidence").delete().eq("id", id);
        if (error) {
          console.warn("Supabase delete notice:", error.message);
        }
      } catch (err) {
        console.warn("Supabase delete error:", err);
      }
    }

    const filtered = local.filter((e) => e.id !== id);
    saveLocalEvidence(filtered);

    if (existing) {
      try {
        await auditService.logEvent({
          caseId: existing.case_id,
          evidenceId: id,
          action: "EVIDENCE_DELETED",
          description: `Evidence artifact "${existing.file_name}" removed`,
          metadata: { id, file_name: existing.file_name },
          user,
        });
      } catch (auditErr) {
        console.warn("Audit delete log notice:", auditErr);
      }
    }

    return true;
  },

  async getEvidenceStats() {
    const all = await this.getAllEvidence();
    return {
      total: all.length,
      verified: all.filter((e) => e.integrity_status === "VERIFIED").length,
      totalBytes: all.reduce((acc, curr) => acc + (curr.file_size || 0), 0),
    };
  },

  async getEvidenceFileUrl(evidence) {
    if (!evidence) return null;

    // 1. Direct Data URL or Blob URL
    if (evidence.preview_data && evidence.preview_data.startsWith("data:")) {
      return evidence.preview_data;
    }
    if (evidence.file_url && (evidence.file_url.startsWith("data:") || evidence.file_url.startsWith("blob:"))) {
      return evidence.file_url;
    }

    // 2. Check IndexedDB persistent store
    if (evidence.id) {
      try {
        const idbUrl = await getArtifactFromIndexedDB(evidence.id);
        if (idbUrl) return idbUrl;
      } catch (e) {
        console.warn("IndexedDB URL lookup notice:", e);
      }
    }

    // 3. Supabase Storage signed URL or authenticated download
    const storagePath = getStoragePath(evidence);
    if (supabase && storagePath) {
      try {
        const { data: signedData, error: signError } = await supabase.storage
          .from(EVIDENCE_BUCKET)
          .createSignedUrl(storagePath, 7200);

        if (!signError && signedData?.signedUrl) {
          return signedData.signedUrl;
        }
      } catch (signErr) {
        console.warn("Supabase createSignedUrl notice:", signErr);
      }

      // Try public URL
      try {
        const { data: pubData } = supabase.storage
          .from(EVIDENCE_BUCKET)
          .getPublicUrl(storagePath);

        if (pubData?.publicUrl) {
          return pubData.publicUrl;
        }
      } catch (pubErr) {
        console.warn("Supabase getPublicUrl notice:", pubErr);
      }

      // Try authenticated download to blob URL
      try {
        const { data: blobData, error: dlError } = await supabase.storage
          .from(EVIDENCE_BUCKET)
          .download(storagePath);

        if (!dlError && blobData) {
          return URL.createObjectURL(blobData);
        }
      } catch (dlErr) {
        console.warn("Supabase authenticated download notice:", dlErr);
      }
    }

    return evidence.file_url || null;
  },

  async downloadEvidenceFile(evidence) {
    if (!evidence) throw new Error("No evidence record provided");
    const fileName = evidence.file_name || "evidence_artifact";

    const blob = await this.getStoredEvidenceBlob(evidence);
    if (!blob) {
      const { bucket, path } = getEvidenceStorageObject(evidence);
      throw new Error(
        `Failed to download evidence artifact. Storage object unavailable in Supabase bucket "${bucket}" (path: "${path || "unknown"}").`
      );
    }

    triggerBlobDownload(blob, fileName);
    return true;
  },
};

export function getEvidenceStorageObject(evidence) {
  if (!evidence) return { bucket: EVIDENCE_BUCKET, path: null };
  const path = getStoragePath(evidence);
  return {
    bucket: EVIDENCE_BUCKET,
    path,
  };
}

export function getCandidateStoragePaths(evidence) {
  const candidates = new Set();
  if (!evidence) return [];

  if (evidence.storage_path) candidates.add(evidence.storage_path);

  const url = evidence.file_url || "";
  if (url) {
    const match = url.match(/\/evidence\/([^?#]+)/);
    if (match && match[1]) {
      candidates.add(decodeURIComponent(match[1]));
    }
    if (!url.startsWith("http") && !url.startsWith("data:") && !url.startsWith("blob:")) {
      candidates.add(url);
    }
  }

  const rawFileName = evidence.file_name || "";
  const sanitizedFileName = rawFileName.replace(/[^a-zA-Z0-9._-]/g, "_");

  if (evidence.case_id && evidence.id && sanitizedFileName) {
    candidates.add(`${evidence.case_id}/${evidence.id}_${sanitizedFileName}`);
    candidates.add(`${evidence.case_id}/${evidence.id}_${rawFileName}`);
  }
  if (evidence.case_id && sanitizedFileName) {
    candidates.add(`${evidence.case_id}/${sanitizedFileName}`);
    candidates.add(`${evidence.case_id}/${rawFileName}`);
  }
  if (evidence.id && sanitizedFileName) {
    candidates.add(`${evidence.id}_${sanitizedFileName}`);
    candidates.add(`${evidence.id}_${rawFileName}`);
  }
  if (sanitizedFileName) {
    candidates.add(sanitizedFileName);
  }
  if (rawFileName) {
    candidates.add(rawFileName);
  }

  return Array.from(candidates).filter(Boolean);
}

export function getStoragePath(evidence) {
  if (!evidence) return null;
  if (evidence.storage_path) return evidence.storage_path;
  const url = evidence.file_url || "";
  if (!url) return null;

  if (!url.startsWith("http") && !url.startsWith("data:") && !url.startsWith("blob:")) {
    return url;
  }

  const match = url.match(/\/evidence\/([^?#]+)/);
  if (match && match[1]) {
    return decodeURIComponent(match[1]);
  }

  if (evidence.case_id && (evidence.file_name || evidence.id)) {
    const sanitizedFileName = (evidence.file_name || "artifact").replace(/[^a-zA-Z0-9._-]/g, "_");
    return `${evidence.case_id}/${evidence.id}_${sanitizedFileName}`;
  }

  return null;
}

export default evidenceService;
