import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import caseService from "../../services/caseService";
import evidenceService from "../../services/evidenceService";
import AppLayout from "../../components/layout/AppLayout";
import { formatDate } from "../../utils/crypto";
import {
  Search,
  Briefcase,
  FileCheck,
  FileText,
  Filter,
  ChevronRight,
  Hash,
  MapPin,
  Clock,
} from "lucide-react";

export default function SearchPage() {
  const { user } = useAuth();
  const [query, setQuery] = useState("");
  const [activeFilter, setActiveFilter] = useState("ALL"); // ALL, CASES, EVIDENCE
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState({
    cases: [],
    evidence: [],
  });

  useEffect(() => {
    handleSearch();
  }, [activeFilter]);

  const handleSearch = async (e) => {
    if (e) e.preventDefault();
    setLoading(true);
    try {
      const [allCases, allEvidence] = await Promise.all([
        caseService.getCases({ search: query }),
        evidenceService.getAllEvidence(),
      ]);

      let filteredEvidence = allEvidence;
      if (query.trim()) {
        const q = query.toLowerCase();
        filteredEvidence = allEvidence.filter(
          (ev) =>
            ev.file_name?.toLowerCase().includes(q) ||
            ev.description?.toLowerCase().includes(q) ||
            ev.hash?.toLowerCase().includes(q) ||
            ev.category?.toLowerCase().includes(q)
        );
      }

      setResults({
        cases: allCases,
        evidence: filteredEvidence,
      });
    } catch (err) {
      console.error("Search failed", err);
    } finally {
      setLoading(false);
    }
  };

  const totalResults = results.cases.length + results.evidence.length;

  return (
    <AppLayout>
      <div className="search-page-container">
        <div className="page-header-row">
          <div>
            <h1 className="page-main-title">Global Forensic Search</h1>
            <p className="page-main-sub">
              Query across investigation dossiers, digital evidence artifacts, and cryptographic fingerprints.
            </p>
          </div>
        </div>

        {/* Search Bar & Scope Filters */}
        <div className="search-box-card">
          <form onSubmit={handleSearch} className="search-bar-row">
            <div className="input-with-icon search-input-large-wrap">
              <Search size={20} className="input-icon" />
              <input
                type="text"
                className="form-input form-input-large"
                placeholder="Search by case title, SHA-256 hash, IOC, IP address, file name..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
            <button type="submit" className="btn-primary">
              <Search size={16} />
              <span>Execute Query</span>
            </button>
          </form>

          <div className="search-tabs-row">
            <button
              type="button"
              className={`search-tab-pill ${activeFilter === "ALL" ? "tab-pill-active" : ""}`}
              onClick={() => setActiveFilter("ALL")}
            >
              All Entities ({totalResults})
            </button>
            <button
              type="button"
              className={`search-tab-pill ${activeFilter === "CASES" ? "tab-pill-active" : ""}`}
              onClick={() => setActiveFilter("CASES")}
            >
              Cases ({results.cases.length})
            </button>
            <button
              type="button"
              className={`search-tab-pill ${activeFilter === "EVIDENCE" ? "tab-pill-active" : ""}`}
              onClick={() => setActiveFilter("EVIDENCE")}
            >
              Evidence Artifacts ({results.evidence.length})
            </button>
          </div>
        </div>

        {/* Results Container */}
        {loading ? (
          <div className="loading-state-card">
            <div className="auth-spinner" />
            <p>Searching cryptographic indices...</p>
          </div>
        ) : totalResults === 0 ? (
          <div className="empty-panel-state">
            <Search size={48} className="empty-icon" />
            <h3>No Investigation Records Matched</h3>
            <p>Try searching for a different keyword, filename, or SHA-256 checksum.</p>
          </div>
        ) : (
          <div className="search-results-stream">
            {/* Cases Results */}
            {(activeFilter === "ALL" || activeFilter === "CASES") && results.cases.length > 0 && (
              <div className="results-group-section">
                <h3 className="results-group-title">
                  <Briefcase size={18} className="text-cyan" />
                  <span>Investigation Cases ({results.cases.length})</span>
                </h3>

                <div className="results-list">
                  {results.cases.map((c) => (
                    <Link key={c.id} to={`/cases/${c.id}`} className="search-result-card">
                      <div className="result-card-top">
                        <span className="case-number-pill">{c.case_number}</span>
                        <span className="badge badge-medium">{c.priority}</span>
                        <span className="badge badge-open">{c.status}</span>
                      </div>
                      <h4 className="result-card-title">{c.title}</h4>
                      <p className="result-card-desc">{c.description || "No synopsis available."}</p>
                      <div className="result-card-meta">
                        <span><MapPin size={12} /> {c.location}</span>
                        <span>&bull;</span>
                        <span><Clock size={12} /> {formatDate(c.created_at)}</span>
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            )}

            {/* Evidence Results */}
            {(activeFilter === "ALL" || activeFilter === "EVIDENCE") && results.evidence.length > 0 && (
              <div className="results-group-section">
                <h3 className="results-group-title">
                  <FileCheck size={18} className="text-emerald" />
                  <span>Secured Evidence Artifacts ({results.evidence.length})</span>
                </h3>

                <div className="results-list">
                  {results.evidence.map((ev) => (
                    <Link key={ev.id} to={`/evidence/${ev.id}`} className="search-result-card">
                      <div className="result-card-top">
                        <span className="badge badge-cyan">{ev.category}</span>
                        <span className="badge badge-emerald">{ev.integrity_status}</span>
                      </div>
                      <h4 className="result-card-title">{ev.file_name}</h4>
                      <div className="result-hash-snippet">
                        <Hash size={12} />
                        <code>{ev.hash}</code>
                      </div>
                      <div className="result-card-meta">
                        <span>{ev.description || "Forensic artifact"}</span>
                        <span>&bull;</span>
                        <span>{formatDate(ev.created_at)}</span>
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </AppLayout>
  );
}
