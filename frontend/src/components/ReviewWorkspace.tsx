"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import {
  ArrowRight,
  Check,
  Columns2,
  EyeOff,
  FastForward,
  Layers,
  PanelRight,
  Search,
  SlidersHorizontal,
  Sparkles,
  Star,
  Undo2,
  User,
  X,
} from "lucide-react";
import {
  COLOR_LABELS,
  GROUP_LABELS,
  GROUP_ORDER,
  type ColorLabel,
  type DecisionStatus,
  type EngineMode,
  type GroupCountsResponse,
  type GroupKey,
  type PhotoCardItem,
  type PhotoDetail,
  type SessionRecord,
  type SortMode,
} from "@/lib/types";
import {
  bulkDecisions,
  getGroups,
  getPhotoDetail,
  listPhotos,
  patchDecision,
  resolveThumbUrl,
} from "@/lib/engine/unifiedClient";
import { CompareModal } from "./CompareModal";
import { PhotoDetailModal } from "./PhotoDetailModal";
import { PhotoInspectorPanel } from "./PhotoInspectorPanel";
import { SurveyModal } from "./SurveyModal";

interface ReviewWorkspaceProps {
  engineMode: EngineMode;
  session: SessionRecord;
  refreshToken: number;
  settingsOpen: boolean;
  onOpenSettings: () => void;
  onSessionUpdated: (session: SessionRecord) => void;
  onGroupsUpdated: (counts: GroupCountsResponse) => void;
  onGoToExport: () => void;
}

type GridDensity = "compact" | "standard" | "large";
type SpecialFilter = "all" | "ai_picks" | "duplicates" | "eyes_closed";

/** Atomic Age hex colors per category (inline-style variant of CATEGORY_TEXT_COLORS) */
const CATEGORY_HEX: Record<string, string> = {
  bagus: "#7BD0A2",
  blur: "#E5B95E",
  off_center: "#9FC9DA",
  poor_quality: "#D0A5C4",
  overexposed: "#E57A50",
  underexposed: "#A9A4C4",
};

interface UndoEntry {
  photoId: string;
  prevDecision: {
    status: DecisionStatus;
    overriddenCategory: Exclude<GroupKey, "all"> | null;
    starRating?: number;
    colorLabel?: ColorLabel;
  };
}

export function ReviewWorkspace({
  engineMode,
  session,
  refreshToken,
  settingsOpen,
  onOpenSettings,
  onGroupsUpdated,
  onGoToExport,
}: ReviewWorkspaceProps) {
  const [counts, setCounts] = useState<GroupCountsResponse | null>(null);
  const [items, setItems] = useState<PhotoCardItem[]>([]);
  const [activeGroup, setActiveGroup] = useState<GroupKey>("all");
  const [decisionFilter, setDecisionFilter] = useState<DecisionStatus | "all">("all");
  const [specialFilter, setSpecialFilter] = useState<SpecialFilter>("all");
  const [minStars, setMinStars] = useState(0);
  const [colorFilter, setColorFilter] = useState<ColorLabel | "all">("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState<SortMode>("time");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalFiltered, setTotalFiltered] = useState(0);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [density, setDensity] = useState<GridDensity>("standard");
  const [faceCropGrid, setFaceCropGrid] = useState(false);
  const [autoAdvance, setAutoAdvance] = useState(true);
  const [mobileInspectorOpen, setMobileInspectorOpen] = useState(false);

  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [lastClickedIdx, setLastClickedIdx] = useState<number | null>(null);
  const [focusedIndex, setFocusedIndex] = useState(0);
  const [focusedDetail, setFocusedDetail] = useState<PhotoDetail | null>(null);
  const [saving, setSaving] = useState(false);

  const [loupePhotoId, setLoupePhotoId] = useState<string | null>(null);
  const [comparePair, setComparePair] = useState<[string, string] | null>(null);
  const [surveyClusterId, setSurveyClusterId] = useState<string | null>(null);
  const [undoStack, setUndoStack] = useState<UndoEntry[]>([]);

  const cardRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const onGroupsUpdatedRef = useRef(onGroupsUpdated);
  onGroupsUpdatedRef.current = onGroupsUpdated;

  const fetchAll = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [g, list] = await Promise.all([
        getGroups(engineMode, session.id),
        listPhotos(engineMode, session.id, {
          group: activeGroup,
          decision: decisionFilter,
          specialFilter,
          minStars,
          colorLabel: colorFilter,
          search: searchQuery,
          sortBy,
          page,
          pageSize: 60,
        }),
      ]);
      setCounts(g);
      onGroupsUpdatedRef.current(g);
      setItems(list.items);
      setTotalFiltered(list.total);
      setTotalPages(list.totalPages);
      if (list.page !== page) setPage(list.page);
      setFocusedIndex((idx) => Math.min(idx, Math.max(0, list.items.length - 1)));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal memuat daftar foto.");
    } finally {
      setLoading(false);
    }
  }, [
    engineMode,
    session.id,
    activeGroup,
    decisionFilter,
    specialFilter,
    minStars,
    colorFilter,
    searchQuery,
    sortBy,
    page,
  ]);

  useEffect(() => {
    void fetchAll();
  }, [fetchAll, refreshToken]);

  // Lazy-reload thumbnails that lost their object URL after page refresh (hasThumb=true but thumbUrl=null)
  useEffect(() => {
    if (engineMode !== "browser") return;
    const missing = items.filter((it) => it.hasThumb && !it.thumbUrl);
    if (missing.length === 0) return;
    let cancelled = false;
    void (async () => {
      for (const item of missing) {
        if (cancelled) break;
        const url = await resolveThumbUrl(item.id, true);
        if (url && !cancelled) {
          setItems((prev) =>
            prev.map((it) => (it.id === item.id ? { ...it, thumbUrl: url } : it))
          );
        }
      }
    })();
    return () => { cancelled = true; };
  }, [items, engineMode]);

  // Clear cross-page/cross-filter selection so invisible off-screen IDs never mutate (Fixes Audit Bug #9)
  useEffect(() => {
    setSelectedIds(new Set());
    setLastClickedIdx(null);
  }, [activeGroup, decisionFilter, specialFilter, minStars, colorFilter, searchQuery, sortBy, page]);

  const focusedItem = items[focusedIndex] ?? null;

  // Fetch focused photo detail ONLY when focused ID or its decision changes (Fixes Audit Bug #2)
  useEffect(() => {
    if (!focusedItem) {
      setFocusedDetail(null);
      return;
    }
    let active = true;
    getPhotoDetail(engineMode, focusedItem.id)
      .then((d) => {
        if (active) setFocusedDetail(d);
      })
      .catch(() => {
        if (active) setFocusedDetail(null);
      });
    return () => {
      active = false;
    };
  }, [
    engineMode,
    focusedItem?.id,
    focusedItem?.decision.status,
    focusedItem?.decision.overriddenCategory,
    focusedItem?.decision.starRating,
    focusedItem?.decision.colorLabel,
    refreshToken,
  ]);

  // Auto-scroll focused card into view on arrow-key navigation (Fixes Audit Bug #15)
  useEffect(() => {
    if (!focusedItem) return;
    const el = cardRefs.current.get(focusedItem.id);
    el?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [focusedItem?.id]);

  const applyDecision = useCallback(
    async (
      target: PhotoCardItem,
      patch: {
        status?: DecisionStatus;
        overriddenCategory?: Exclude<GroupKey, "all"> | null;
        clearOverride?: boolean;
        starRating?: number;
        colorLabel?: ColorLabel;
      },
      allowAutoAdvance = false
    ) => {
      if (saving) return;
      setSaving(true);
      setErrorMsg(null);
      try {
        setUndoStack((prev) => [
          ...prev.slice(-24),
          {
            photoId: target.id,
            prevDecision: {
              status: target.decision.status,
              overriddenCategory: target.decision.overriddenCategory,
              starRating: target.decision.starRating ?? 0,
              colorLabel: target.decision.colorLabel ?? "none",
            },
          },
        ]);

        const updated = await patchDecision(engineMode, target.id, patch);
        setFocusedDetail((cur) => (cur?.id === updated.id ? updated : cur));

        if (allowAutoAdvance && autoAdvance && focusedIndex < items.length - 1) {
          setFocusedIndex((i) => Math.min(items.length - 1, i + 1));
        }
        await fetchAll();
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : "Gagal menyimpan keputusan.");
      } finally {
        setSaving(false);
      }
    },
    [engineMode, saving, autoAdvance, focusedIndex, items.length, fetchAll]
  );

  const handleUndo = useCallback(async () => {
    if (undoStack.length === 0 || saving) return;
    const last = undoStack[undoStack.length - 1];
    setUndoStack((prev) => prev.slice(0, -1));
    setSaving(true);
    try {
      await patchDecision(engineMode, last.photoId, {
        status: last.prevDecision.status,
        overriddenCategory: last.prevDecision.overriddenCategory,
        clearOverride: last.prevDecision.overriddenCategory === null,
        starRating: last.prevDecision.starRating ?? 0,
        colorLabel: last.prevDecision.colorLabel ?? "none",
      });
      await fetchAll();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal membatalkan aksi terakhir.");
    } finally {
      setSaving(false);
    }
  }, [engineMode, undoStack, saving, fetchAll]);

  const runBulkAction = async (payload: {
    photoIds?: string[];
    group?: GroupKey;
    status?: DecisionStatus;
    ignoreFlags?: boolean;
    onlyUndecided?: boolean;
  }) => {
    if (saving) return;
    setSaving(true);
    setErrorMsg(null);
    try {
      await bulkDecisions(engineMode, session.id, payload);
      setSelectedIds(new Set());
      await fetchAll();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Aksi massal gagal.");
    } finally {
      setSaving(false);
    }
  };

  const openCompareFromSelection = useCallback(() => {
    const chosen = Array.from(selectedIds);
    if (chosen.length >= 2) {
      setComparePair([chosen[0], chosen[1]]);
      return;
    }
    if (items.length >= 2) {
      const a = items[focusedIndex] ?? items[0];
      const b = items[focusedIndex + 1] ?? items[focusedIndex - 1] ?? items[1];
      if (a && b && a.id !== b.id) {
        setComparePair([a.id, b.id]);
      }
    }
  }, [selectedIds, items, focusedIndex]);

  const openSurveyForFocused = useCallback(() => {
    if (focusedItem?.clusterId) {
      setSurveyClusterId(focusedItem.clusterId);
      return;
    }
    const anyBurst = items.find((i) => i.clusterId);
    if (anyBurst?.clusterId) {
      setSurveyClusterId(anyBurst.clusterId);
    } else {
      setErrorMsg("Belum ada grup burst/duplikat pada tampilan ini. Coba naikkan sensitivitas burst di Pengaturan.");
    }
  }, [focusedItem, items]);

  // Stable Keyboard Handler (Fixes Audit Bug #6 — Ctrl/Cmd guards + SettingsDrawer isolation + Undo!)
  const kbRef = useRef({
    focusedItem,
    items,
    focusedIndex,
    loupePhotoId,
    comparePair,
    surveyClusterId,
    settingsOpen,
    density,
    applyDecision,
    handleUndo,
    openCompareFromSelection,
    openSurveyForFocused,
  });
  kbRef.current = {
    focusedItem,
    items,
    focusedIndex,
    loupePhotoId,
    comparePair,
    surveyClusterId,
    settingsOpen,
    density,
    applyDecision,
    handleUndo,
    openCompareFromSelection,
    openSurveyForFocused,
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const cur = kbRef.current;
      if (cur.loupePhotoId || cur.comparePair || cur.surveyClusterId || cur.settingsOpen) return;

      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;

      // Support Ctrl+Z / Cmd+Z Undo explicitly; ignore ALL other Ctrl/Cmd/Alt combinations!
      if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === "z") {
        e.preventDefault();
        void cur.handleUndo();
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey) return;

      const cols = cur.density === "compact" ? 5 : cur.density === "large" ? 2 : 3;
      const k = e.key.toLowerCase();

      if (e.key === "ArrowRight") {
        e.preventDefault();
        setFocusedIndex((i) => Math.min(cur.items.length - 1, i + 1));
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        setFocusedIndex((i) => Math.max(0, i - 1));
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        setFocusedIndex((i) => Math.min(cur.items.length - 1, i + cols));
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setFocusedIndex((i) => Math.max(0, i - cols));
      } else if (e.key === " " && cur.focusedItem) {
        e.preventDefault();
        setLoupePhotoId(cur.focusedItem.id);
      } else if (k === "c") {
        e.preventDefault();
        cur.openCompareFromSelection();
      } else if (k === "n") {
        e.preventDefault();
        cur.openSurveyForFocused();
      } else if (k === "f") {
        e.preventDefault();
        setFaceCropGrid((v) => !v);
      } else if ((k === "k" || k === "p") && cur.focusedItem) {
        e.preventDefault();
        void cur.applyDecision(cur.focusedItem, { status: "keep" }, true);
      } else if ((k === "r" || k === "x") && cur.focusedItem) {
        e.preventDefault();
        void cur.applyDecision(cur.focusedItem, { status: "reject" }, true);
      } else if (k === "u" && cur.focusedItem) {
        e.preventDefault();
        void cur.applyDecision(cur.focusedItem, { status: "undecided" }, false);
      } else if (["1", "2", "3", "4", "5"].includes(e.key) && cur.focusedItem) {
        e.preventDefault();
        void cur.applyDecision(cur.focusedItem, { starRating: Number(e.key) }, true);
      } else if (e.key === "0" && cur.focusedItem) {
        e.preventDefault();
        void cur.applyDecision(cur.focusedItem, { starRating: 0 }, false);
      } else if (["6", "7", "8", "9"].includes(e.key) && cur.focusedItem) {
        e.preventDefault();
        const colorMap: Record<string, ColorLabel> = {
          "6": "red",
          "7": "yellow",
          "8": "green",
          "9": "blue",
        };
        const chosen = colorMap[e.key];
        const next = cur.focusedItem.decision.colorLabel === chosen ? "none" : chosen;
        void cur.applyDecision(cur.focusedItem, { colorLabel: next }, false);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const handleCardSelectToggle = (e: React.MouseEvent, idx: number, photoId: string) => {
    e.stopPropagation();
    if (e.shiftKey && lastClickedIdx !== null) {
      const lo = Math.min(lastClickedIdx, idx);
      const hi = Math.max(lastClickedIdx, idx);
      setSelectedIds((prev) => {
        const next = new Set(prev);
        for (let i = lo; i <= hi; i++) {
          if (items[i]) next.add(items[i].id);
        }
        return next;
      });
    } else {
      setSelectedIds((prev) => {
        const next = new Set(prev);
        if (next.has(photoId)) next.delete(photoId);
        else next.add(photoId);
        return next;
      });
    }
    setLastClickedIdx(idx);
  };

  const allVisibleSelected = items.length > 0 && items.every((i) => selectedIds.has(i.id));
  const gridColsClass =
    density === "compact"
      ? "grid-cols-2 sm:grid-cols-4 lg:grid-cols-5"
      : density === "large"
        ? "grid-cols-1 sm:grid-cols-2"
        : "grid-cols-2 md:grid-cols-3";

  const loupeIndex = loupePhotoId ? items.findIndex((i) => i.id === loupePhotoId) : -1;

  // ── Vintage Fallout color helpers ──────────────────────────────────────────
  const SIDEBAR_BG = "linear-gradient(180deg, #0D0F0A 0%, #0A0C08 60%, #0D0F0A 100%)";
  const PANEL_BORDER = "1px solid rgba(180,154,98,0.22)";
  const RAIL_HEADER = {
    fontFamily: "var(--font-display, 'Bungee', serif)" as const,
    fontSize: "9px",
    letterSpacing: "0.18em",
    textTransform: "uppercase" as const,
    color: "#E5B95E",
    textShadow: "0 0 10px rgba(229,185,94,0.5), 0 0 20px rgba(229,185,94,0.15)",
  };

  const SidebarSection = ({ label, children }: { label: string; children: ReactNode }) => (
    <div>
      <div className="mb-2 flex items-center gap-2">
        {/* Corner bracket decoration */}
        <span style={{ color: "rgba(185,99,60,0.7)", fontFamily: "monospace", fontSize: "10px", lineHeight: 1 }}>▸</span>
        <span style={RAIL_HEADER}>{label}</span>
        <div className="flex-1" style={{ height: "1px", background: "linear-gradient(90deg, rgba(229,185,94,0.3), transparent)" }} />
      </div>
      {children}
    </div>
  );

  return (
    <div className="flex flex-col lg:h-[calc(100vh-53px)] lg:overflow-hidden"
      style={{ background: "#0D0F0A", color: "rgba(220,210,185,0.9)" }}>

      {/* Main 3-Pane Studio Shell */}
      <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[248px_1fr] xl:grid-cols-[248px_1fr_344px]">

        {/* ═══════════════════════════════════════════════════════════════════
            LEFT RAIL — Fallout PIP-Boy style navigation panel
            ═══════════════════════════════════════════════════════════════════ */}
        <aside
          className="ws-sidebar overflow-y-auto border-b p-3.5 lg:border-b-0 lg:border-r"
          style={{
            background: SIDEBAR_BG,
            borderColor: "rgba(180,154,98,0.22)",
            borderRight: "1px solid rgba(180,154,98,0.22)",
            boxShadow: "inset -1px 0 0 rgba(0,0,0,0.5), 2px 0 8px rgba(0,0,0,0.3)",
          }}
        >
          {/* Top panel label — matches landing page .stencil style */}
          <div className="mb-4 pb-3" style={{ borderBottom: "1px solid rgba(229,185,94,0.2)" }}>
            <div style={{
              fontFamily: "var(--font-display, 'Bungee', serif)",
              fontSize: "11px",
              letterSpacing: "0.2em",
              color: "#E5B95E",
              textShadow: "0 0 12px rgba(229,185,94,0.6)",
              textTransform: "uppercase",
            }}>
              ◈ Picksel Lab
            </div>
            <div style={{ fontFamily: "var(--font-mono)", fontSize: "8px", color: "rgba(180,154,98,0.5)", letterSpacing: "0.1em", marginTop: "2px" }}>
              CONTACT SHEET INTERFACE v7
            </div>
          </div>

          <div className="space-y-4">

            {/* ── FILTER CERDAS ─────────────────────────────────────────────── */}
            <SidebarSection label="Filter Cerdas">
              <div className="space-y-0.5">
                {(
                  [
                    ["all", "Semua Bingkai", counts?.total ?? 0, null],
                    ["ai_picks", "AI Pilihan / Best Burst", null, Sparkles],
                    ["duplicates", "Grup Burst / Duplikat", counts?.extras?.clustersCount ?? 0, Layers],
                    ["eyes_closed", "Mata Tertutup (Kedip)", counts?.extras?.eyesClosedCount ?? 0, EyeOff],
                  ] as const
                ).map(([key, label, badge, Icon]) => {
                  const active = specialFilter === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => { setSpecialFilter(key); setPage(1); }}
                      className="flex w-full items-center justify-between px-2.5 py-1.5 text-left transition-all"
                      style={{
                        fontFamily: "var(--font-mono, monospace)",
                        fontSize: "10px",
                        letterSpacing: "0.05em",
                        borderRadius: "0",
                        background: active ? "linear-gradient(90deg,rgba(229,185,94,0.14) 0%,rgba(229,185,94,0.05) 100%)" : "transparent",
                        borderLeft: active ? "2px solid #E5B95E" : "2px solid transparent",
                        borderTop: "none", borderRight: "none", borderBottom: "none",
                        color: active ? "#E5B95E" : "rgba(180,154,98,0.65)",
                        paddingLeft: active ? "10px" : "10px",
                      }}
                    >
                      <span className="flex items-center gap-1.5 truncate">
                        {Icon && <Icon className="h-3 w-3 shrink-0" />}
                        <span className="truncate">{label}</span>
                      </span>
                      {badge !== null && (
                        <span style={{ fontFamily: "var(--font-mono)", fontSize: "9px", opacity: 0.8 }}>{badge}</span>
                      )}
                    </button>
                  );
                })}
              </div>
            </SidebarSection>

            {/* ── GRUP DETEKSI AI ───────────────────────────────────────────── */}
            <div style={{ borderTop: "1px solid rgba(180,154,98,0.14)", paddingTop: "1rem" }}>
              <SidebarSection label="Deteksi AI">
                <div className="space-y-0.5">
                  {GROUP_ORDER.map((g) => {
                    const active = activeGroup === g;
                    const count = counts?.groups[g] ?? 0;
                    const catColor: Record<string, string> = {
                      all: "#E5B95E", bagus: "#7BD0A2", blur: "#E5B95E",
                      off_center: "#9FC9DA", poor_quality: "#D0A5C4",
                      overexposed: "#E57A50", underexposed: "#A9A4C4",
                    };
                    const col = catColor[g] ?? "#E5B95E";
                    return (
                      <button
                        key={g}
                        type="button"
                        onClick={() => { setActiveGroup(g); setPage(1); }}
                        className="flex w-full items-center justify-between px-2.5 py-1.5 transition-all"
                        style={{
                          fontFamily: "var(--font-mono, monospace)",
                          fontSize: "10px",
                          letterSpacing: "0.05em",
                          background: active ? `linear-gradient(90deg,${col}18 0%,${col}08 100%)` : "transparent",
                          borderLeft: active ? `2px solid ${col}` : "2px solid transparent",
                          borderTop: "none", borderRight: "none", borderBottom: "none",
                          color: active ? col : "rgba(180,154,98,0.65)",
                          paddingLeft: "10px",
                        }}
                      >
                        <span>{GROUP_LABELS[g]}</span>
                        <span style={{ fontFamily: "var(--font-mono)", fontSize: "9px", opacity: 0.75 }}>{count}</span>
                      </button>
                    );
                  })}
                </div>
              </SidebarSection>
            </div>

            {/* ── STATUS KEPUTUSAN ──────────────────────────────────────────── */}
            <div style={{ borderTop: "1px solid rgba(180,154,98,0.14)", paddingTop: "1rem" }}>
              <SidebarSection label="Status Keputusan">
                <div className="space-y-0.5">
                  {(
                    [
                      ["all",       "Semua Status",     counts?.total ?? 0,            "#E5B95E"],
                      ["keep",      "Simpan (Keep)",    counts?.decisions.keep ?? 0,   "#7BD0A2"],
                      ["reject",    "Tolak (Reject)",   counts?.decisions.reject ?? 0, "#E57A50"],
                      ["undecided", "Belum Diputuskan", counts?.decisions.undecided ?? 0, "rgba(180,154,98,0.6)"],
                    ] as Array<[DecisionStatus | "all", string, number, string]>
                  ).map(([st, lbl, cnt, col]) => {
                    const active = decisionFilter === st;
                    return (
                      <button
                        key={st}
                        type="button"
                        onClick={() => { setDecisionFilter(st); setPage(1); }}
                        className="flex w-full items-center justify-between px-2.5 py-1.5 transition-all"
                        style={{
                          fontFamily: "var(--font-mono, monospace)",
                          fontSize: "10px",
                          letterSpacing: "0.05em",
                          background: active ? `linear-gradient(90deg,${col}18 0%,transparent 100%)` : "transparent",
                          borderLeft: active ? `2px solid ${col}` : "2px solid transparent",
                          borderTop: "none", borderRight: "none", borderBottom: "none",
                          color: active ? col : "rgba(180,154,98,0.65)",
                          paddingLeft: "10px",
                        }}
                      >
                        <span>{lbl}</span>
                        <span style={{ fontFamily: "var(--font-mono)", fontSize: "9px", opacity: 0.75 }}>{cnt}</span>
                      </button>
                    );
                  })}
                </div>
              </SidebarSection>
            </div>

            {/* ── BINTANG & LABEL WARNA ─────────────────────────────────────── */}
            <div className="space-y-3" style={{ borderTop: "1px solid rgba(180,154,98,0.14)", paddingTop: "1rem" }}>
              <SidebarSection label="Minimal Bintang">
                <div className="flex items-center gap-2 px-2.5">
                  <div className="flex items-center gap-1">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button key={n} type="button"
                        onClick={() => { setMinStars((cur) => (cur === n ? 0 : n)); setPage(1); }}
                        className="p-0.5 transition-transform hover:scale-110">
                        <Star className="h-3.5 w-3.5"
                          style={{ color: n <= minStars ? "#E5B95E" : "rgba(180,154,98,0.25)",
                            fill: n <= minStars ? "#E5B95E" : "none" }} />
                      </button>
                    ))}
                  </div>
                  {minStars > 0 && (
                    <button type="button" onClick={() => setMinStars(0)}
                      style={{ fontFamily: "var(--font-mono)", fontSize: "8px", color: "#E57A50" }}>
                      ✕
                    </button>
                  )}
                </div>
              </SidebarSection>

              <SidebarSection label="Label Warna">
                <div className="flex items-center gap-2 px-2.5">
                  {COLOR_LABELS.map((c) => (
                    <button key={c.id} type="button" title={c.name}
                      onClick={() => { setColorFilter((cur) => (cur === c.id ? "all" : c.id)); setPage(1); }}
                      className="transition-all"
                      style={{
                        width: "14px", height: "14px",
                        borderRadius: "2px",
                        backgroundColor: c.hex,
                        border: colorFilter === c.id ? "2px solid #E5B95E" : "1px solid rgba(255,255,255,0.2)",
                        opacity: colorFilter !== "all" && colorFilter !== c.id ? 0.3 : 1,
                        boxShadow: colorFilter === c.id ? `0 0 8px ${c.hex}80` : "none",
                      }}
                      aria-label={c.name}
                    />
                  ))}
                  {colorFilter !== "all" && (
                    <button type="button" onClick={() => setColorFilter("all")}
                      style={{ fontFamily: "var(--font-mono)", fontSize: "8px", color: "#E57A50" }}>✕</button>
                  )}
                </div>
              </SidebarSection>
            </div>

            {/* ── SETTINGS SHORTCUT ─────────────────────────────────────────── */}
            <div style={{ borderTop: "1px solid rgba(180,154,98,0.14)", paddingTop: "1rem" }}>
              <button
                type="button"
                onClick={onOpenSettings}
                className="flex w-full items-center justify-center gap-2 py-2 transition-all"
                style={{
                  fontFamily: "var(--font-display, 'Bungee', serif)",
                  fontSize: "9px",
                  letterSpacing: "0.14em",
                  textTransform: "uppercase",
                  color: "#E5B95E",
                  background: "linear-gradient(180deg,#1A1C17 0%,#141610 100%)",
                  border: "1px solid rgba(229,185,94,0.3)",
                  borderRadius: "1px",
                  boxShadow: "inset 0 1px 0 rgba(229,185,94,0.1), 0 1px 0 rgba(0,0,0,0.5)",
                }}
                onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.borderColor = "rgba(229,185,94,0.6)"; }}
                onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.borderColor = "rgba(229,185,94,0.3)"; }}
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                Preset &amp; Sensitivitas AI
              </button>
            </div>

          </div>
        </aside>

        {/* ═══════════════════════════════════════════════════════════════════
            CENTER — Contact Sheet (Pro Toolbar + Film-Frame Grid)
            ═══════════════════════════════════════════════════════════════════ */}
        <section className="flex min-h-0 flex-col" style={{ background: "#0D0F0A" }}>

          {/* ── Top Pro Toolbar — Atomic Age Fallout ───────────────────────── */}
          <div
            className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5"
            style={{
              borderBottom: "1px solid rgba(180,154,98,0.22)",
              background: "linear-gradient(180deg,#141610 0%,#0D0F0A 100%)",
              boxShadow: "0 1px 0 rgba(0,0,0,0.5)",
            }}
          >
            {/* Search & Sort */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2" style={{ color: "rgba(180,154,98,0.4)" }} />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => { setSearchQuery(e.target.value); setPage(1); }}
                  placeholder="Cari file / EXIF..."
                  className="w-36 py-1 pl-8 pr-2 outline-none sm:w-44"
                  style={{
                    borderRadius: "1px",
                    border: "1px solid rgba(140,117,68,0.3)",
                    background: "#080908",
                    color: "#E5B95E",
                    fontFamily: "var(--font-mono)",
                    fontSize: "11px",
                  }}
                  onFocus={e => (e.currentTarget.style.borderColor = "rgba(229,185,94,0.6)")}
                  onBlur={e => (e.currentTarget.style.borderColor = "rgba(140,117,68,0.3)")}
                />
              </div>

              <select
                aria-label="Urutkan"
                value={sortBy}
                onChange={(e) => { setSortBy(e.target.value as SortMode); setPage(1); }}
                style={{
                  borderRadius: "1px",
                  border: "1px solid rgba(140,117,68,0.3)",
                  background: "#080908",
                  color: "#E5B95E",
                  fontFamily: "var(--font-mono)",
                  fontSize: "11px",
                  padding: "4px 8px",
                  outline: "none",
                }}
              >
                <option value="time">Urut: Waktu Ambil</option>
                <option value="cluster">Urut: Grup Burst</option>
                <option value="score">Urut: Skor AI</option>
                <option value="sharpness">Urut: Ketajaman</option>
                <option value="stars">Urut: Bintang</option>
                <option value="filename">Urut: Nama File</option>
              </select>

              {/* Density S/M/L */}
              <div
                className="hidden items-center sm:flex"
                style={{ border: "1px solid rgba(140,117,68,0.3)", borderRadius: "1px", background: "#080908", fontFamily: "var(--font-mono)", fontSize: "10px" }}
              >
                {([ ["compact", "S"], ["standard", "M"], ["large", "L"] ] as Array<[GridDensity, string]>).map(([d, lbl]) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setDensity(d)}
                    style={{
                      padding: "2px 8px",
                      background: density === d ? "rgba(229,185,94,0.2)" : "transparent",
                      color: density === d ? "#E5B95E" : "rgba(180,154,98,0.4)",
                      fontFamily: "var(--font-mono)",
                      borderRight: d !== "large" ? "1px solid rgba(140,117,68,0.2)" : "none",
                    }}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex flex-wrap items-center gap-1.5" style={{ fontFamily: "var(--font-mono)", fontSize: "10px" }}>
              {[
                { label: "Survey (N)", icon: Layers, onClick: openSurveyForFocused },
                { label: "A/B (C)", icon: Columns2, onClick: openCompareFromSelection },
              ].map(({ label, icon: Icon, onClick }) => (
                <button
                  key={label}
                  type="button"
                  onClick={onClick}
                  className="inline-flex items-center gap-1 px-2 py-1 transition-all"
                  style={{
                    borderRadius: "1px",
                    border: "1px solid rgba(140,117,68,0.3)",
                    background: "linear-gradient(180deg,#1A1C17 0%,#141610 100%)",
                    color: "#E5B95E",
                    boxShadow: "inset 0 1px 0 rgba(229,185,94,0.08)",
                  }}
                  onMouseEnter={e => ((e.currentTarget as HTMLButtonElement).style.borderColor = "rgba(229,185,94,0.6)")}
                  onMouseLeave={e => ((e.currentTarget as HTMLButtonElement).style.borderColor = "rgba(140,117,68,0.3)")}
                >
                  <Icon className="h-3 w-3" /> {label}
                </button>
              ))}

              <button
                type="button"
                onClick={() => setFaceCropGrid((v) => !v)}
                className="inline-flex items-center gap-1 px-2 py-1 transition-all"
                style={{
                  borderRadius: "1px",
                  border: faceCropGrid ? "1px solid rgba(185,99,60,0.7)" : "1px solid rgba(140,117,68,0.3)",
                  background: faceCropGrid ? "rgba(185,99,60,0.2)" : "linear-gradient(180deg,#1A1C17 0%,#141610 100%)",
                  color: faceCropGrid ? "#E57A50" : "#E5B95E",
                  boxShadow: "inset 0 1px 0 rgba(229,185,94,0.08)",
                }}
              >
                <User className="h-3 w-3" /> Wajah (F)
              </button>

              <button
                type="button"
                onClick={() => setAutoAdvance((v) => !v)}
                className="inline-flex items-center gap-1 px-2 py-1 transition-all"
                style={{
                  borderRadius: "1px",
                  border: autoAdvance ? "1px solid rgba(77,129,126,0.6)" : "1px solid rgba(140,117,68,0.3)",
                  background: autoAdvance ? "rgba(77,129,126,0.15)" : "linear-gradient(180deg,#1A1C17 0%,#141610 100%)",
                  color: autoAdvance ? "#7BD0A2" : "#E5B95E",
                  boxShadow: "inset 0 1px 0 rgba(229,185,94,0.08)",
                }}
              >
                <FastForward className="h-3 w-3" /> Auto
              </button>

              <button
                type="button"
                disabled={undoStack.length === 0 || saving}
                onClick={() => void handleUndo()}
                className="inline-flex items-center gap-1 px-2 py-1 transition-all disabled:opacity-30"
                style={{
                  borderRadius: "1px",
                  border: "1px solid rgba(140,117,68,0.3)",
                  background: "linear-gradient(180deg,#1A1C17 0%,#141610 100%)",
                  color: "#E5B95E",
                  boxShadow: "inset 0 1px 0 rgba(229,185,94,0.08)",
                }}
                title="Batalkan aksi terakhir (Ctrl+Z)"
              >
                <Undo2 className="h-3 w-3" />
              </button>

              <button
                type="button"
                onClick={() => setMobileInspectorOpen((v) => !v)}
                className="inline-flex items-center gap-1 px-2 py-1 xl:hidden"
                style={{ borderRadius: "1px", border: "1px solid rgba(140,117,68,0.3)", background: "linear-gradient(180deg,#1A1C17 0%,#141610 100%)", color: "#E5B95E" }}
              >
                <PanelRight className="h-3 w-3" />
              </button>
            </div>
          </div>

          {/* ── Bulk Action Bar ─────────────────────────────────────────────── */}
          <div
            className="flex flex-wrap items-center justify-between gap-2 px-4 py-1.5"
            style={{
              borderBottom: "1px solid rgba(180,154,98,0.14)",
              background: "#0A0C08",
              fontFamily: "var(--font-mono)",
              fontSize: "10px",
              color: "rgba(180,154,98,0.5)",
            }}
          >
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => { if (allVisibleSelected) setSelectedIds(new Set()); else setSelectedIds(new Set(items.map((i) => i.id))); }}
                style={{ color: "rgba(180,154,98,0.65)" }}
                onMouseEnter={e => ((e.currentTarget as HTMLButtonElement).style.color = "#E5B95E")}
                onMouseLeave={e => ((e.currentTarget as HTMLButtonElement).style.color = "rgba(180,154,98,0.65)")}
              >
                {allVisibleSelected ? "Batal Pilih Halaman" : `Pilih Halaman (${items.length})`}
              </button>
              <span>·</span>
              <span>
                {items.length} / {totalFiltered} foto
                {selectedIds.size > 0 ? ` · ${selectedIds.size} dipilih` : ""}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {selectedIds.size > 0 ? (
                <>
                  <button type="button" disabled={saving}
                    onClick={() => void runBulkAction({ photoIds: Array.from(selectedIds), status: "keep" })}
                    style={{ borderRadius: "1px", border: "1px solid rgba(77,129,126,0.5)", background: "rgba(77,129,126,0.12)", color: "#7BD0A2", padding: "2px 8px" }}>
                    Simpan ({selectedIds.size})
                  </button>
                  <button type="button" disabled={saving}
                    onClick={() => void runBulkAction({ photoIds: Array.from(selectedIds), status: "reject" })}
                    style={{ borderRadius: "1px", border: "1px solid rgba(185,99,60,0.5)", background: "rgba(185,99,60,0.12)", color: "#E57A50", padding: "2px 8px" }}>
                    Tolak ({selectedIds.size})
                  </button>
                  <button type="button" disabled={saving}
                    onClick={() => void runBulkAction({ photoIds: Array.from(selectedIds), ignoreFlags: true })}
                    style={{ borderRadius: "1px", border: "1px solid rgba(140,117,68,0.3)", background: "rgba(255,255,255,0.03)", color: "rgba(180,154,98,0.6)", padding: "2px 8px" }}>
                    Abaikan Flag
                  </button>
                </>
              ) : (
                activeGroup !== "all" && activeGroup !== "bagus" && (
                  <button type="button" disabled={saving}
                    onClick={() => { if (window.confirm(`Tolak semua foto yang BELUM DIPUTUSKAN di grup "${GROUP_LABELS[activeGroup]}"?`)) void runBulkAction({ group: activeGroup, status: "reject", onlyUndecided: true }); }}
                    style={{ borderRadius: "1px", border: "1px solid rgba(185,99,60,0.4)", background: "rgba(185,99,60,0.08)", color: "#E57A50", padding: "2px 8px" }}>
                    Tolak Sisa Grup {GROUP_LABELS[activeGroup]}
                  </button>
                )
              )}
            </div>
          </div>

          {errorMsg && (
            <div className="mx-4 mt-3 flex items-center justify-between px-3 py-2 text-xs font-mono"
              style={{ border: "1px solid rgba(185,99,60,0.5)", background: "rgba(185,99,60,0.08)", color: "#E57A50", borderRadius: "1px" }}>
              <span>{errorMsg}</span>
              <button type="button" onClick={() => setErrorMsg(null)}><X className="h-3.5 w-3.5" /></button>
            </div>
          )}

          {/* ── Scrollable Contact Sheet Grid ──────────────────────────────── */}
          <div className="min-h-0 flex-1 overflow-y-auto p-3">
            {loading && items.length === 0 ? (
              <div className="py-20 text-center" style={{ fontFamily: "var(--font-display, 'Bungee')", fontSize: "10px", letterSpacing: "0.2em", color: "rgba(180,154,98,0.3)" }}>
                MEMUAT CONTACT SHEET...
              </div>
            ) : items.length === 0 ? (
              <div className="py-16 text-center" style={{ border: "1px solid rgba(140,117,68,0.2)", background: "rgba(255,255,255,0.01)" }}>
                <p className="text-sm font-mono" style={{ color: "rgba(180,154,98,0.6)" }}>Tidak ada foto yang cocok.</p>
                <button type="button"
                  onClick={() => { setActiveGroup("all"); setDecisionFilter("all"); setSpecialFilter("all"); setMinStars(0); setColorFilter("all"); setSearchQuery(""); setPage(1); }}
                  className="mt-3 px-3 py-1.5 font-mono text-[11px] transition-all"
                  style={{ borderRadius: "1px", border: "1px solid rgba(140,117,68,0.3)", color: "#E5B95E", background: "transparent" }}>
                  Reset Semua Filter
                </button>
              </div>
            ) : (
              <>
                <div className={`grid gap-2.5 ${gridColsClass}`}>
                  {items.map((item, idx) => {
                    const isFocused = idx === focusedIndex;
                    const isSelected = selectedIds.has(item.id);
                    const isPending = !item.primaryCategory && !item.decision.overriddenCategory && !item.analysisError;
                    const isError = Boolean(item.analysisError);
                    const face = item.faces?.[0] ?? null;
                    const cxPct = face ? Math.max(0, Math.min(100, (face.x + face.w / 2) * 100)) : 50;
                    const cyPct = face ? Math.max(0, Math.min(100, (face.y + face.h / 2) * 100)) : 40;
                    const zoomScale = face ? Math.max(2.0, Math.min(4.2, 0.7 / Math.max(face.w, face.h, 0.16))) : 1.7;
                    const colorObj = COLOR_LABELS.find((c) => c.id === item.decision.colorLabel);
                    const stars = item.decision.starRating ?? 0;
                    const catColor = CATEGORY_HEX[item.effectiveCategory] ?? "#E5B95E";

                    return (
                      <div
                        key={item.id}
                        ref={(el) => { if (el) cardRefs.current.set(item.id, el); else cardRefs.current.delete(item.id); }}
                        onClick={() => setFocusedIndex(idx)}
                        onDoubleClick={() => setLoupePhotoId(item.id)}
                        className="group cursor-pointer overflow-hidden transition-all"
                        style={{
                          /* Film-strip frame: thick outer border, inner inset highlight */
                          border: isFocused
                            ? "2px solid #E5B95E"
                            : isSelected
                              ? "2px solid rgba(229,185,94,0.5)"
                              : "2px solid rgba(60,55,40,0.9)",
                          background: "#080908",
                          boxShadow: isFocused
                            ? "0 0 0 1px rgba(229,185,94,0.2), 0 0 20px rgba(229,185,94,0.12), inset 0 0 0 1px rgba(229,185,94,0.1)"
                            : item.decision.status === "reject"
                              ? "none"
                              : "inset 0 0 0 1px rgba(255,250,220,0.04)",
                          transform: isFocused ? "scale(1.015)" : "none",
                          borderRadius: "0",
                        }}
                      >
                        {/* Sprocket-hole top bar — vintage film strip */}
                        <div style={{
                          height: "7px",
                          background: "repeating-linear-gradient(90deg, #0D0F0A 0px, #0D0F0A 6px, #1A1C14 6px, #1A1C14 10px, #0D0F0A 10px, #0D0F0A 14px)",
                          borderBottom: "1px solid rgba(60,55,40,0.8)",
                        }} />

                        {/* Thumbnail */}
                        <div className="relative overflow-hidden bg-[#050604]"
                          style={{ aspectRatio: "4/3" }}>
                          {item.thumbUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={item.thumbUrl}
                              alt={item.filename}
                              loading="lazy"
                              style={faceCropGrid ? { objectPosition: `${cxPct}% ${cyPct}%`, transform: `scale(${zoomScale})`, transformOrigin: `${cxPct}% ${cyPct}%` } : undefined}
                              className={`h-full w-full object-cover transition duration-150 ${item.decision.status === "reject" ? "opacity-30 grayscale-[70%]" : ""}`}
                            />
                          ) : (
                            <div className="flex h-full items-center justify-center" style={{ fontFamily: "var(--font-mono)", fontSize: "10px", color: "rgba(180,154,98,0.3)" }}>
                              {isError ? "GAGAL" : "PROSES..."}
                            </div>
                          )}

                          {/* Film grain overlay on photo */}
                          <div className="absolute inset-0 pointer-events-none" style={{
                            background: "url(\"data:image/svg+xml,%3Csvg viewBox='0 0 80 80' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='g'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23g)' opacity='0.04'/%3E%3C/svg%3E\")",
                            mixBlendMode: "overlay",
                            opacity: 0.6,
                          }} />

                          {/* Vignette on photo */}
                          <div className="absolute inset-0 pointer-events-none" style={{
                            background: "radial-gradient(ellipse at 50% 50%, transparent 55%, rgba(0,0,0,0.5) 100%)",
                          }} />

                          {/* Multi-select checkbox */}
                          <button
                            type="button"
                            onClick={(e) => handleCardSelectToggle(e, idx, item.id)}
                            aria-label={`Pilih ${item.filename}`}
                            className="absolute left-1.5 top-1.5 flex h-4 w-4 items-center justify-center transition"
                            style={{
                              border: isSelected ? "1px solid #E5B95E" : "1px solid rgba(255,255,255,0.3)",
                              background: isSelected ? "#E5B95E" : "rgba(0,0,0,0.6)",
                              color: isSelected ? "#0D0F0A" : "transparent",
                            }}
                          >
                            <Check className="h-2.5 w-2.5" />
                          </button>

                          {/* Badges top-right */}
                          <div className="absolute right-1.5 top-1.5 flex flex-wrap justify-end gap-1">
                            {item.eyesClosed && (
                              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5"
                                style={{ fontFamily: "var(--font-display, 'Bungee')", fontSize: "7px", letterSpacing: "0.1em", background: "#B9633C", color: "white" }}>
                                <EyeOff className="h-2.5 w-2.5" /> KEDIP
                              </span>
                            )}
                            {item.decision.status === "keep" && (
                              <span className="px-1.5 py-0.5"
                                style={{ fontFamily: "var(--font-display, 'Bungee')", fontSize: "7px", letterSpacing: "0.1em", background: "#4D817E", color: "white" }}>
                                SIMPAN
                              </span>
                            )}
                            {item.decision.status === "reject" && (
                              <span className="px-1.5 py-0.5"
                                style={{ fontFamily: "var(--font-display, 'Bungee')", fontSize: "7px", letterSpacing: "0.1em", background: "#7a3220", color: "#E57A50", border: "1px solid rgba(185,99,60,0.5)" }}>
                                TOLAK
                              </span>
                            )}
                          </div>

                          {/* Burst pill bottom-left */}
                          {item.clusterId && (item.clusterSize ?? 1) > 1 && (
                            <button
                              type="button"
                              onClick={(e) => { e.stopPropagation(); setSurveyClusterId(item.clusterId!); }}
                              className="absolute bottom-1.5 left-1.5 inline-flex items-center gap-1 px-1.5 py-0.5 backdrop-blur-sm transition-all"
                              style={{
                                fontFamily: "var(--font-mono)", fontSize: "8px", fontWeight: 700,
                                background: item.isClusterPick ? "rgba(77,129,126,0.92)" : "rgba(10,10,8,0.85)",
                                color: item.isClusterPick ? "white" : "rgba(180,154,98,0.9)",
                                border: item.isClusterPick ? "1px solid #4D817E" : "1px solid rgba(140,117,68,0.4)",
                                boxShadow: item.isClusterPick ? "0 0 10px rgba(77,129,126,0.4)" : "none",
                              }}
                              title="Klik untuk buka Survey Mode"
                            >
                              <Layers className="h-2.5 w-2.5" />
                              {item.isClusterPick ? `AI PICK · ${item.clusterSize}` : `BURST · ${item.clusterSize}`}
                            </button>
                          )}
                        </div>

                        {/* Sprocket-hole bottom bar */}
                        <div style={{
                          height: "7px",
                          background: "repeating-linear-gradient(90deg, #0D0F0A 0px, #0D0F0A 6px, #1A1C14 6px, #1A1C14 10px, #0D0F0A 10px, #0D0F0A 14px)",
                          borderTop: "1px solid rgba(60,55,40,0.8)",
                        }} />

                        {/* Card footer */}
                        <div className="px-2 py-1.5" style={{ background: "#0A0B08", borderTop: "1px solid rgba(50,45,30,0.6)" }}>
                          <div className="flex items-center justify-between gap-1">
                            <p className="truncate font-mono text-[9px] font-medium" style={{ color: "rgba(200,190,160,0.75)" }}>
                              {item.filename}
                            </p>
                            <div className="flex shrink-0 items-center gap-1">
                              {colorObj && (
                                <span className="h-2 w-2" style={{ backgroundColor: colorObj.hex, boxShadow: `0 0 4px ${colorObj.hex}80` }} />
                              )}
                              {stars > 0 && (
                                <span className="inline-flex items-center font-mono text-[8px]" style={{ color: "#E5B95E" }}>
                                  <Star className="mr-0.5 h-2 w-2 fill-[#E5B95E]" />{stars}
                                </span>
                              )}
                            </div>
                          </div>
                          <div className="mt-0.5 flex items-center justify-between gap-1 font-mono text-[8px]">
                            <span style={{
                              color: isPending ? "rgba(140,117,68,0.4)"
                                : isError ? "#E57A50"
                                : item.decision.status === "reject" ? "#E57A50"
                                : item.decision.status === "keep" ? "#7BD0A2"
                                : catColor,
                              fontWeight: 700,
                              letterSpacing: "0.08em",
                            }}>
                              {isPending ? "PROSES"
                                : isError ? "GAGAL"
                                : item.decision.status === "reject" ? "TOLAK"
                                : item.decision.status === "keep" ? "SIMPAN"
                                : (GROUP_LABELS[item.effectiveCategory as GroupKey] ?? item.effectiveCategory).toUpperCase()}
                            </span>
                            <span className="truncate" style={{ color: "rgba(120,110,80,0.8)" }}>
                              {item.exifSummary || (item.qualityScore ? `${item.qualityScore.toFixed(0)}` : "")}
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Pagination */}
                {totalPages > 1 && (
                  <div className="mt-5 flex items-center justify-center gap-3 font-mono text-xs">
                    <button type="button" disabled={page <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      className="px-3 py-1 transition-all disabled:opacity-30"
                      style={{ border: "1px solid rgba(140,117,68,0.3)", color: "#E5B95E", background: "linear-gradient(180deg,#1A1C17 0%,#141610 100%)", boxShadow: "inset 0 1px 0 rgba(229,185,94,0.08)" }}
                      onMouseEnter={e => ((e.currentTarget as HTMLButtonElement).style.borderColor = "rgba(229,185,94,0.6)")}
                      onMouseLeave={e => ((e.currentTarget as HTMLButtonElement).style.borderColor = "rgba(140,117,68,0.3)")}
                    >
                      Sebelumnya
                    </button>
                    <span style={{ color: "rgba(180,154,98,0.5)", fontFamily: "var(--font-mono)" }}>
                      {page} / {totalPages}
                    </span>
                    <button type="button" disabled={page >= totalPages}
                      onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                      className="px-3 py-1 transition-all disabled:opacity-30"
                      style={{ border: "1px solid rgba(140,117,68,0.3)", color: "#E5B95E", background: "linear-gradient(180deg,#1A1C17 0%,#141610 100%)", boxShadow: "inset 0 1px 0 rgba(229,185,94,0.08)" }}
                      onMouseEnter={e => ((e.currentTarget as HTMLButtonElement).style.borderColor = "rgba(229,185,94,0.6)")}
                      onMouseLeave={e => ((e.currentTarget as HTMLButtonElement).style.borderColor = "rgba(140,117,68,0.3)")}
                    >
                      Berikutnya
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </section>

        {/* ═══════════════════════════════════════════════════════════════════
            RIGHT PERSISTENT INSPECTOR — PIP-Boy diagnostics panel
            ═══════════════════════════════════════════════════════════════════ */}
        <aside
          className={`${mobileInspectorOpen ? "fixed inset-y-[53px] right-0 z-40 w-[344px] shadow-2xl" : "hidden xl:flex"} flex-col overflow-y-auto p-3.5`}
          style={{
            borderLeft: "1px solid rgba(180,154,98,0.22)",
            background: SIDEBAR_BG,
            boxShadow: "inset 1px 0 0 rgba(0,0,0,0.5)",
          }}
        >
          {/* Panel header */}
          <div className="mb-3 flex items-center gap-2 pb-2" style={{ borderBottom: "1px solid rgba(229,185,94,0.2)" }}>
            <span style={{ color: "rgba(185,99,60,0.8)", fontFamily: "monospace", fontSize: "10px" }}>▸</span>
            <span style={RAIL_HEADER}>Inspektor</span>
            <div className="flex-1" style={{ height: "1px", background: "linear-gradient(90deg, rgba(229,185,94,0.3), transparent)" }} />
            {mobileInspectorOpen && (
              <button type="button" onClick={() => setMobileInspectorOpen(false)} className="xl:hidden">
                <X className="h-4 w-4" style={{ color: "rgba(180,154,98,0.5)" }} />
              </button>
            )}
          </div>

          {focusedDetail ? (
            <div className="space-y-3.5">
              {/* Photo preview in film frame */}
              <div
                onClick={() => setLoupePhotoId(focusedDetail.id)}
                className="group relative w-full cursor-zoom-in overflow-hidden"
                style={{
                  background: "#050604",
                  border: "2px solid rgba(60,55,40,0.9)",
                  boxShadow: "inset 0 0 0 1px rgba(255,250,220,0.04)",
                }}
              >
                {/* Sprocket top */}
                <div style={{
                  height: "6px",
                  background: "repeating-linear-gradient(90deg, #0D0F0A 0px, #0D0F0A 6px, #1A1C14 6px, #1A1C14 10px, #0D0F0A 10px, #0D0F0A 14px)",
                }} />
                <div className="relative aspect-[4/3]">
                  {(focusedDetail.thumbUrl ?? focusedDetail.originalUrl) && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={focusedDetail.thumbUrl ?? focusedDetail.originalUrl} alt={focusedDetail.filename} className="h-full w-full object-contain" />
                  )}
                  {/* Vignette */}
                  <div className="absolute inset-0 pointer-events-none" style={{
                    background: "radial-gradient(ellipse at 50% 50%, transparent 60%, rgba(0,0,0,0.45) 100%)",
                  }} />
                  <span className="absolute bottom-1.5 right-1.5 px-1.5 py-0.5 opacity-70 group-hover:opacity-100 transition-opacity"
                    style={{ fontFamily: "var(--font-mono)", fontSize: "8px", background: "rgba(0,0,0,0.8)", color: "#E5B95E", border: "1px solid rgba(229,185,94,0.25)" }}>
                    SPACE = LOUPE 1:1
                  </span>
                </div>
                {/* Sprocket bottom */}
                <div style={{
                  height: "6px",
                  background: "repeating-linear-gradient(90deg, #0D0F0A 0px, #0D0F0A 6px, #1A1C14 6px, #1A1C14 10px, #0D0F0A 10px, #0D0F0A 14px)",
                }} />
              </div>

              <div>
                <h3 className="truncate" style={{ fontFamily: "var(--font-display, 'Bungee')", fontSize: "11px", letterSpacing: "0.06em", color: "#E5B95E", textShadow: "0 0 8px rgba(229,185,94,0.3)" }}>
                  {focusedDetail.filename}
                </h3>
                <p className="mt-0.5" style={{ fontFamily: "var(--font-mono)", fontSize: "9px", color: "rgba(180,154,98,0.55)", letterSpacing: "0.04em" }}>
                  {focusedDetail.width}×{focusedDetail.height}
                  {focusedDetail.exifSummary ? ` · ${focusedDetail.exifSummary}` : ""}
                </p>
              </div>

              <PhotoInspectorPanel
                detail={focusedDetail}
                saving={saving}
                onDecide={(patch) => { if (focusedItem) void applyDecision(focusedItem, patch, false); }}
                onOpenSurvey={(cid) => setSurveyClusterId(cid)}
              />
            </div>
          ) : (
            <div className="flex h-full items-center justify-center text-center px-4" style={{ fontFamily: "var(--font-mono)", fontSize: "10px", color: "rgba(140,117,68,0.45)", letterSpacing: "0.05em" }}>
              PILIH FOTO DI CONTACT SHEET UNTUK MELIHAT HISTOGRAM, DETEKSI WAJAH, DAN DIAGNOSTIK AI.
            </div>
          )}
        </aside>
      </div>

      {/* ═══════════════════════════════════════════════════════════════════
          Bottom Keyboard Status Bar — Fallout terminal strip
          ═══════════════════════════════════════════════════════════════════ */}
      <footer
        className="flex flex-wrap items-center justify-between gap-2 px-4 py-1.5"
        style={{
          borderTop: "1px solid rgba(229,185,94,0.25)",
          background: "linear-gradient(180deg,#0D0F0A 0%,#080908 100%)",
          boxShadow: "inset 0 1px 0 rgba(229,185,94,0.06)",
        }}
      >
        <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5" style={{ fontFamily: "var(--font-mono)", fontSize: "9px", letterSpacing: "0.04em", color: "rgba(140,117,68,0.6)" }}>
          {["[K/P] Simpan","[R/X] Tolak","[1–5] Bintang","[6–9] Warna","[N] Survey Burst","[F] Zoom Wajah","[C] A/B","[Space] Loupe 1:1","[Ctrl+Z] Undo"].map(k => (
            <span key={k}>{k}</span>
          ))}
        </div>
        <button
          type="button"
          onClick={onGoToExport}
          className="inline-flex items-center gap-1 transition-all hover:brightness-125"
          style={{
            fontFamily: "var(--font-display, 'Bungee')",
            fontSize: "9px",
            letterSpacing: "0.12em",
            color: "#E57A50",
            textShadow: "0 0 8px rgba(229,122,80,0.4)",
          }}
        >
          EKSPOR LIGHTROOM (.XMP) <ArrowRight className="h-3 w-3" />
        </button>
      </footer>

      {/* Modals */}
      {loupePhotoId && (
        <PhotoDetailModal
          engineMode={engineMode}
          photoId={loupePhotoId}
          filmstripItems={items}
          onClose={() => setLoupePhotoId(null)}
          onSelectPhoto={(id) => {
            setLoupePhotoId(id);
            const idx = items.findIndex((i) => i.id === id);
            if (idx >= 0) setFocusedIndex(idx);
          }}
          hasPrev={loupeIndex > 0}
          hasNext={loupeIndex >= 0 && loupeIndex < items.length - 1}
          onPrev={() => {
            if (loupeIndex > 0) {
              const prevId = items[loupeIndex - 1].id;
              setLoupePhotoId(prevId);
              setFocusedIndex(loupeIndex - 1);
            }
          }}
          onNext={() => {
            if (loupeIndex >= 0 && loupeIndex < items.length - 1) {
              const nextId = items[loupeIndex + 1].id;
              setLoupePhotoId(nextId);
              setFocusedIndex(loupeIndex + 1);
            }
          }}
          onDecisionChanged={(updated) => {
            setFocusedDetail((cur) => (cur?.id === updated.id ? updated : cur));
            // Advance Loupe cleanly if current item leaves filter (Fixes Audit Bug #8)
            if (decisionFilter !== "all" && updated.decision.status !== decisionFilter) {
              const nextItem = items[loupeIndex + 1] ?? items[loupeIndex - 1] ?? null;
              setLoupePhotoId(nextItem ? nextItem.id : null);
            }
            void fetchAll();
          }}
          onOpenSurvey={(cid) => {
            setLoupePhotoId(null);
            setSurveyClusterId(cid);
          }}
        />
      )}

      {comparePair && (
        <CompareModal
          engineMode={engineMode}
          photoIds={comparePair}
          onClose={() => setComparePair(null)}
          onDecisionChanged={() => void fetchAll()}
        />
      )}

      {surveyClusterId && (
        <SurveyModal
          engineMode={engineMode}
          sessionId={session.id}
          clusterId={surveyClusterId}
          onClose={() => setSurveyClusterId(null)}
          onChanged={() => void fetchAll()}
        />
      )}
    </div>
  );
}
