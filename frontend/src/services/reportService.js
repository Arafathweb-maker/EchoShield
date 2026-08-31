import { generateId } from "../utils/crypto";
import caseService from "./caseService";
import evidenceService from "./evidenceService";
import timelineService from "./timelineService";
import noteService from "./noteService";
import analysisService from "./analysisService";
import auditService from "./auditService";

const REPORTS_STORAGE_KEY = "echoshield_case_reports";

function getLocalReports() {
  try {
    const raw = localStorage.getItem(REPORTS_STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveLocalReports(reports) {
  try {
    localStorage.setItem(REPORTS_STORAGE_KEY, JSON.stringify(reports));
  } catch (e) {
    console.error("Failed to save reports locally", e);
  }
}

export const reportService = {
  async getReportsByCase(caseId) {
    const local = getLocalReports();
    return local.filter((r) => r.case_id === caseId);
  },

  async generateCaseReport(caseId, user) {
    const caseData = await caseService.getCaseById(caseId);
    if (!caseData) throw new Error("Case record not found.");

    const evidenceList = await evidenceService.getEvidenceByCase(caseId);
    const timelineEvents = await timelineService.getEventsByCase(caseId);
    const notesList = await noteService.getNotesByCase(caseId);
    const analysisJobs = await analysisService.getAnalysisByCase(caseId);
    const auditLogs = await auditService.getLogs({ caseId, limit: 20 });

    const reportId = generateId("rep");
    const timestamp = new Date().toISOString();

    const report = {
      id: reportId,
      case_id: caseId,
      case_number: caseData.case_number,
      case_title: caseData.title,
      generated_by: user?.email || "investigator@echoshield.io",
      generated_at: timestamp,
      disclaimer: "EchoShield Technical Investigation Summary. This report aggregates cryptographic hashes and audit history for investigative documentation.",
      data: {
        case: caseData,
        evidence: evidenceList.map((e) => ({
          file_name: e.file_name,
          hash: e.hash,
          algorithm: e.hash_algorithm || "SHA-256",
          file_size: e.file_size,
          category: e.category,
          status: e.integrity_status,
          uploaded_at: e.created_at,
        })),
        timeline: timelineEvents,
        notes: notesList,
        analysis: analysisJobs,
        auditSummary: auditLogs.map((a) => ({
          action: a.action,
          description: a.description,
          timestamp: a.created_at,
          user: a.user_email,
        })),
      },
    };

    const local = getLocalReports();
    local.unshift(report);
    saveLocalReports(local);

    await auditService.logEvent({
      caseId,
      action: "REPORT_GENERATED",
      description: `Investigation report ${reportId} generated for case ${caseData.case_number}`,
      metadata: { report_id: reportId },
      user,
    });

    return report;
  },

  downloadReportJSON(report) {
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(report, null, 2));
    const downloadAnchor = document.createElement("a");
    downloadAnchor.setAttribute("href", dataStr);
    downloadAnchor.setAttribute("download", `EchoShield_Report_${report.case_number || "Case"}_${Date.now()}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  },
};

export default reportService;
