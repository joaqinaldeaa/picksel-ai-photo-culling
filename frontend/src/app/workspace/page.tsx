"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Download, Plus, Sliders, ArrowLeft } from "lucide-react";
import { API_BASE_URL } from "@/lib/api";
import type { EngineMode, GroupCountsResponse, SessionRecord } from "@/lib/types";
import {
  checkEngineHealth,
  getGroups,
  getSavedEngineMode,
  listSessions,
  revokeAllObjectUrls,
  setSavedEngineMode,
} from "@/lib/engine/unifiedClient";
import { AnalysisProgress } from "@/components/AnalysisProgress";
import { FinalSelectionView } from "@/components/FinalSelectionView";
import { PickselLogo } from "@/components/PickselLogo";
import { ReviewWorkspace } from "@/components/ReviewWorkspace";
import { SettingsDrawer } from "@/components/SettingsDrawer";
import { UploadView } from "@/components/UploadView";

type AppTab = "upload" | "progress" | "review" | "export";

export default function WorkspacePage() {
  const [engineMode, setEngineMode] = useState<EngineMode>("browser");
  const [hydrated, setHydrated] = useState(false);
  const [tab, setTab] = useState<AppTab>("upload");
  const [sessions, setSessions] = useState<SessionRecord[]>([]);
  const [activeSession, setActiveSession] = useState<SessionRecord | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [refreshToken, setRefreshToken] = useState(0);
  const [keepCount, setKeepCount] = useState(0);
  const [fastapiOnline, setFastapiOnline] = useState(false);
  const [activeModelVersion, setActiveModelVersion] = useState<string>("browser_local");
  const [engineBanner, setEngineBanner] = useState<string | null>(null);

  const requestIdRef = useRef(0);

  useEffect(() => {
    setEngineMode(getSavedEngineMode());
    setHydrated(true);
  }, []);

  const refreshSessions = useCallback(async (mode: EngineMode) => {
    const reqId = ++requestIdRef.current;
    try {
      const [browserHealth, faHealth] = await Promise.all([
        checkEngineHealth("browser"),
        checkEngineHealth("fastapi"),
      ]);
      if (reqId !== requestIdRef.current) return;
      setFastapiOnline(faHealth.online);

      if (mode === "fastapi" && !faHealth.online) {
        setActiveModelVersion("offline");
        setEngineBanner(
          `FastAPI local (${API_BASE_URL}) is not running. Use Browser Local ML or run start-backend.ps1.`
        );
        setSessions([]);
        return;
      }

      setActiveModelVersion(mode === "fastapi" ? faHealth.modelVersion : browserHealth.modelVersion);
      setEngineBanner(null);

      const list = await listSessions(mode);
      if (reqId !== requestIdRef.current) return;
      setSessions(list);
    } catch {
      if (reqId !== requestIdRef.current) return;
      setSessions([]);
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    void refreshSessions(engineMode);
  }, [hydrated, engineMode, refreshSessions]);

  const syncKeepCount = useCallback(
    async (mode: EngineMode, sessionId: string) => {
      try {
        const g = await getGroups(mode, sessionId);
        setKeepCount(g.decisions.keep ?? 0);
      } catch {
        setKeepCount(0);
      }
    },
    []
  );

  const handleGroupsUpdated = useCallback((counts: GroupCountsResponse) => {
    setKeepCount(counts.decisions.keep ?? 0);
  }, []);

  const handleSwitchEngine = (nextMode: EngineMode) => {
    if (nextMode === engineMode) return;
    revokeAllObjectUrls();
    setSavedEngineMode(nextMode);
    setActiveSession(null);
    setKeepCount(0);
    setTab("upload");
    setEngineMode(nextMode);
  };

  const handleSelectSession = (sessionId: string) => {
    const found = sessions.find((s) => s.id === sessionId);
    if (!found) return;
    revokeAllObjectUrls();
    setActiveSession(found);
    setKeepCount(0);
    if (found.status === "running") {
      setTab("progress");
    } else if (found.totalPhotos > 0) {
      setTab("review");
      void syncKeepCount(engineMode, found.id);
    } else {
      setTab("upload");
    }
  };

  const handleResumeSession = (session: SessionRecord) => {
    revokeAllObjectUrls();
    setActiveSession(session);
    setKeepCount(0);
    if (session.status === "running") {
      setTab("progress");
    } else {
      setTab("review");
      void syncKeepCount(engineMode, session.id);
    }
  };

  const handleNewSession = () => {
    revokeAllObjectUrls();
    setActiveSession(null);
    setKeepCount(0);
    setTab("upload");
  };

  const isDarkroom = tab !== "upload";

  return (
    <div
      className={`min-h-screen transition-colors ${
        isDarkroom
          ? "bg-darkroom-canvas text-darkroom-ink"
          : "bg-paper-canvas text-paper-ink"
      }`}
    >
      {/* Top Studio Bar */}
      <header
        className={`sticky top-0 z-30 border-b ${
          isDarkroom
            ? "border-darkroom-border bg-darkroom-surface/95 backdrop-blur-sm"
            : "border-paper-border bg-paper-card/95 backdrop-blur-sm"
        }`}
      >
        <div className="mx-auto flex h-[53px] max-w-[1600px] items-center justify-between gap-3 px-4 sm:px-6">
          {/* Left: Brand & Session Switcher */}
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={handleNewSession}
              className="shrink-0 text-left focus:outline-none"
            >
              <PickselLogo theme={isDarkroom ? "dark" : "light"} size={24} />
            </button>

            <Link
              href="/"
              className={`inline-flex shrink-0 items-center gap-1.5 font-mono text-[11px] ${
                isDarkroom
                  ? "text-darkroom-muted hover:text-darkroom-ink"
                  : "text-paper-muted hover:text-paper-ink"
              }`}
            >
              <ArrowLeft className="h-3 w-3" />
              <span className="hidden sm:inline">Home</span>
            </Link>

            {isDarkroom && sessions.length > 0 && (
              <div className="hidden items-center gap-2 sm:flex">
                <span className="text-darkroom-muted">/</span>
                <select
                  aria-label="Select session"
                  value={activeSession?.id ?? ""}
                  onChange={(e) => handleSelectSession(e.target.value)}
                  className="max-w-[220px] truncate rounded-[3px] border border-darkroom-border bg-darkroom-elevated px-2.5 py-1 font-mono text-[11px] text-darkroom-ink outline-none focus:border-vermilion-500"
                >
                  {sessions.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name || `Session ${s.id.slice(0, 6)}`} ({s.totalPhotos})
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {/* Center: Workspace Mode Tabs */}
          {isDarkroom && activeSession ? (
            <nav className="flex items-center gap-1 font-mono text-[11px]">
              <button
                type="button"
                onClick={handleNewSession}
                className="inline-flex items-center gap-1 rounded-[3px] px-2.5 py-1.5 text-darkroom-muted hover:text-darkroom-ink"
              >
                <Plus className="h-3.5 w-3.5" /> Ingest
              </button>
              <button
                type="button"
                onClick={() => setTab("review")}
                className={`rounded-[3px] px-2.5 py-1.5 transition ${
                  tab === "review"
                    ? "bg-darkroom-elevated font-medium text-darkroom-ink"
                    : "text-darkroom-muted hover:text-darkroom-ink"
                }`}
              >
                Contact Sheet
              </button>
              <button
                type="button"
                onClick={() => setTab("export")}
                className={`rounded-[3px] px-2.5 py-1.5 transition ${
                  tab === "export"
                    ? "bg-darkroom-elevated font-medium text-darkroom-ink"
                    : "text-darkroom-muted hover:text-darkroom-ink"
                }`}
              >
                Final Selection
              </button>
            </nav>
          ) : (
            <nav className="hidden items-center gap-5 text-xs text-paper-muted sm:flex">
              {sessions.length > 0 && (
                <button
                  type="button"
                  onClick={() => handleResumeSession(sessions[0])}
                  className="hover:text-paper-ink"
                >
                  Workspace
                </button>
              )}
              <Link href="/ethics" className="hover:text-paper-ink">
                Dataset & Ethics
              </Link>
            </nav>
          )}

          {/* Right: Engine Status, Settings, Export */}
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              title={`Active model: ${activeModelVersion}`}
              className={`inline-flex items-center gap-1.5 rounded-[3px] border px-2.5 py-1.5 font-mono text-[11px] transition ${
                isDarkroom
                  ? "border-darkroom-border bg-darkroom-elevated text-darkroom-ink hover:border-darkroom-muted"
                  : "border-paper-border bg-paper-canvas text-paper-ink hover:border-paper-ink"
              }`}
            >
              <Sliders className="h-3.5 w-3.5 text-vermilion-500" />
              <span className="hidden md:inline">
                {engineMode === "browser" ? "Browser ML" : "FastAPI ML"}
              </span>
            </button>

            {isDarkroom && activeSession && (
              <button
                type="button"
                onClick={() => setTab("export")}
                className="inline-flex items-center gap-1.5 rounded-[3px] bg-vermilion-500 px-3 py-1.5 font-mono text-[11px] font-medium text-white hover:bg-vermilion-600"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Export {keepCount}</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Engine Warning Banner */}
      {engineBanner && (
        <div className="border-b border-vermilion-500/40 bg-vermilion-500/10 px-6 py-2 text-center font-mono text-xs text-vermilion-600">
          {engineBanner}
        </div>
      )}

      {/* Active View */}
      <main>
        {tab === "upload" && (
          <UploadView
            engineMode={engineMode}
            sessions={sessions}
            onSessionReady={(s) => setActiveSession(s)}
            onAnalysisStarted={(s) => {
              setActiveSession(s);
              setTab("progress");
              void refreshSessions(engineMode);
            }}
            onResumeSession={handleResumeSession}
            onSessionsChanged={() => void refreshSessions(engineMode)}
          />
        )}

        {tab === "progress" && activeSession && (
          <AnalysisProgress
            key={activeSession.id}
            engineMode={engineMode}
            sessionId={activeSession.id}
            onComplete={() => {
              setTab("review");
              void refreshSessions(engineMode);
            }}
            onOpenReviewNow={() => setTab("review")}
          />
        )}

        {tab === "review" && activeSession && (
          <ReviewWorkspace
            key={activeSession.id}
            engineMode={engineMode}
            session={activeSession}
            refreshToken={refreshToken}
            settingsOpen={settingsOpen}
            onOpenSettings={() => setSettingsOpen(true)}
            onSessionUpdated={(s) => setActiveSession(s)}
            onGroupsUpdated={handleGroupsUpdated}
            onGoToExport={() => setTab("export")}
          />
        )}

        {tab === "export" && activeSession && (
          <FinalSelectionView
            key={activeSession.id}
            engineMode={engineMode}
            sessionId={activeSession.id}
            onBackToReview={() => setTab("review")}
            onGroupsUpdated={handleGroupsUpdated}
          />
        )}
      </main>

      {/* Settings & Dual-Engine Drawer */}
      <SettingsDrawer
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        engineMode={engineMode}
        onEngineModeChange={handleSwitchEngine}
        fastapiOnline={fastapiOnline}
        session={activeSession}
        onApplied={(updated) => {
          setActiveSession(updated);
          setRefreshToken((n) => n + 1);
        }}
      />
    </div>
  );
}
