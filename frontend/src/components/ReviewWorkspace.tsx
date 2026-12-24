"use client";

import { useCallback, useEffect, useRef, useState } from "react";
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

  return (
    <div className="flex flex-col lg:h-[calc(100vh-53px)] lg:overflow-hidden" style={{ background: "#1A1C17", color: "rgba(220,210,185,0.9)" }}>
      {/* Main 3-Pane Studio Shell (Locked Sticky Height on Desktop — Fixes Audit Bug #15!) */}
      <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[240px_1fr] xl:grid-cols-[240px_1fr_340px]">
        {/* LEFT RAIL — AI Groups, Smart Filters & Decisions — Atomic Age Fallout */}
        <aside
          className="overflow-y-auto border-b border-[var(--brass-deep)]/30 p-4 lg:border-b-0 lg:border-r"
          style={{ background: "linear-gradient(180deg,#1A1C17 0%,#161812 100%)", borderColor: "rgba(180,154,98,0.18)" }}
        >
          <div className="space-y-5">

            {/* ── FILTER CERDAS ─────────────────────────────────────────────── */}
            <div>
              {/* Stencil section header */}
              <div className="mb-2 flex items-center gap-2">
                <span className="stencil text-[var(--brass)] text-[9px] tracking-[0.18em]">Filter Cerdas</span>
                <div className="flex-1 h-px" style={{ background: "rgba(180,154,98,0.2)" }} />
              </div>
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
                      className="flex w-full items-center justify-between px-2.5 py-1.5 text-left text-xs transition-all"
                      style={{
                        fontFamily: "var(--font-mono, monospace)",
                        fontSize: "10px",
                        letterSpacing: "0.04em",
                        borderRadius: "2px",
                        background: active ? "rgba(229,185,94,0.10)" : "transparent",
                        border: active ? "1px solid rgba(229,185,94,0.35)" : "1px solid transparent",
                        color: active ? "var(--brass)" : "rgba(220,210,185,0.55)",
                        boxShadow: active ? "0 0 8px rgba(229,185,94,0.12) inset" : "none",
                      }}
                    >
                      <span className="flex items-center gap-1.5 truncate">
                        {Icon && <Icon className="h-3.5 w-3.5 shrink-0" style={{ color: active ? "var(--brass)" : "rgba(220,210,185,0.4)" }} />}
                        <span className="truncate">{label}</span>
                      </span>
                      {badge !== null && (
                        <span style={{ fontFamily: "var(--font-mono)", fontSize: "9px", color: active ? "var(--brass)" : "rgba(180,154,98,0.5)" }}>{badge}</span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* ── GRUP DETEKSI AI ───────────────────────────────────────────── */}
            <div style={{ borderTop: "1px solid rgba(180,154,98,0.15)", paddingTop: "1rem" }}>
              <div className="mb-2 flex items-center gap-2">
                <span className="stencil text-[var(--brass)] text-[9px] tracking-[0.18em]">Deteksi AI</span>
                <div className="flex-1 h-px" style={{ background: "rgba(180,154,98,0.2)" }} />
              </div>
              <div className="space-y-0.5">
                {GROUP_ORDER.map((g) => {
                  const active = activeGroup === g;
                  const count = counts?.groups[g] ?? 0;
                  return (
                    <button
                      key={g}
                      type="button"
                      onClick={() => { setActiveGroup(g); setPage(1); }}
                      className="flex w-full items-center justify-between px-2.5 py-1.5 transition-all"
                      style={{
                        fontFamily: "var(--font-mono, monospace)",
                        fontSize: "10px",
                        letterSpacing: "0.04em",
                        borderRadius: "2px",
                        background: active ? "rgba(77,129,126,0.12)" : "transparent",
                        border: active ? "1px solid rgba(77,129,126,0.35)" : "1px solid transparent",
                        color: active ? "var(--teal)" : "rgba(220,210,185,0.5)",
                        boxShadow: active ? "0 0 8px rgba(77,129,126,0.1) inset" : "none",
                      }}
                    >
                      <span>{GROUP_LABELS[g]}</span>
                      <span style={{ fontFamily: "var(--font-mono)", fontSize: "9px", color: active ? "var(--teal)" : "rgba(180,154,98,0.4)" }}>{count}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* ── STATUS KEPUTUSAN ──────────────────────────────────────────── */}
            <div style={{ borderTop: "1px solid rgba(180,154,98,0.15)", paddingTop: "1rem" }}>
              <div className="mb-2 flex items-center gap-2">
                <span className="stencil text-[var(--brass)] text-[9px] tracking-[0.18em]">Status Keputusan</span>
                <div className="flex-1 h-px" style={{ background: "rgba(180,154,98,0.2)" }} />
              </div>
              <div className="space-y-0.5">
                {(
                  [
                    ["all",       "Semua Status",     counts?.total ?? 0],
                    ["keep",      "Simpan (Keep)",    counts?.decisions.keep ?? 0],
                    ["reject",    "Tolak (Reject)",   counts?.decisions.reject ?? 0],
                    ["undecided", "Belum Diputuskan", counts?.decisions.undecided ?? 0],
                  ] as Array<[DecisionStatus | "all", string, number]>
                ).map(([st, lbl, cnt]) => {
                  const active = decisionFilter === st;
                  const accentColor = st === "keep" ? "rgba(127,214,163,0.9)" : st === "reject" ? "var(--rust)" : "var(--brass)";
                  return (
                    <button
                      key={st}
                      type="button"
                      onClick={() => { setDecisionFilter(st); setPage(1); }}
                      className="flex w-full items-center justify-between px-2.5 py-1.5 transition-all"
                      style={{
                        fontFamily: "var(--font-mono, monospace)",
                        fontSize: "10px",
                        letterSpacing: "0.04em",
                        borderRadius: "2px",
                        background: active ? "rgba(255,255,255,0.05)" : "transparent",
                        border: active ? `1px solid ${accentColor}50` : "1px solid transparent",
                        color: active ? accentColor : "rgba(220,210,185,0.5)",
                      }}
                    >
                      <span>{lbl}</span>
                      <span style={{ fontFamily: "var(--font-mono)", fontSize: "9px" }}>{cnt}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* ── BINTANG & LABEL WARNA ─────────────────────────────────────── */}
            <div className="space-y-3" style={{ borderTop: "1px solid rgba(180,154,98,0.15)", paddingTop: "1rem" }}>
              {/* Bintang */}
              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="stencil text-[var(--brass)] text-[9px] tracking-[0.18em]">Minimal Bintang</span>
                  {minStars > 0 && (
                    <button type="button" onClick={() => setMinStars(0)}
                      style={{ fontFamily: "var(--font-mono)", fontSize: "9px", color: "var(--rust)" }}
                      className="hover:underline">
                      Reset
                    </button>
                  )}
                </div>
                <div className="flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button key={n} type="button"
                      onClick={() => { setMinStars((cur) => (cur === n ? 0 : n)); setPage(1); }}
                      className="p-0.5">
                      <Star className={`h-3.5 w-3.5 ${n <= minStars ? "fill-[#E5B95E] text-[#E5B95E]" : ""}`}
                        style={{ color: n <= minStars ? "var(--brass)" : "rgba(180,154,98,0.3)" }} />
                    </button>
                  ))}
                </div>
              </div>

              {/* Label Warna */}
              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="stencil text-[var(--brass)] text-[9px] tracking-[0.18em]">Label Warna</span>
                  {colorFilter !== "all" && (
                    <button type="button" onClick={() => setColorFilter("all")}
                      style={{ fontFamily: "var(--font-mono)", fontSize: "9px", color: "var(--rust)" }}
                      className="hover:underline">
                      Reset
                    </button>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  {COLOR_LABELS.map((c) => (
                    <button key={c.id} type="button" title={c.name}
                      onClick={() => { setColorFilter((cur) => (cur === c.id ? "all" : c.id)); setPage(1); }}
                      style={{ backgroundColor: c.hex }}
                      className={`h-3.5 w-3.5 rounded-full transition ${
                        colorFilter === c.id
                          ? "ring-2 ring-[var(--brass)] ring-offset-1"
                          : "opacity-50 hover:opacity-100"
                      }`}
                      aria-label={c.name}
                    />
                  ))}
                </div>
              </div>
            </div>

            {/* ── SETTINGS SHORTCUT ─────────────────────────────────────────── */}
            <div style={{ borderTop: "1px solid rgba(180,154,98,0.15)", paddingTop: "1rem" }}>
              <button
                type="button"
                onClick={onOpenSettings}
                className="btn-dark flex w-full items-center justify-center gap-1.5 py-2 text-[11px]"
              >
                <SlidersHorizontal className="h-3.5 w-3.5" style={{ color: "var(--brass)" }} />
                Preset &amp; Sensitivitas AI
              </button>
            </div>

          </div>
        </aside>

        {/* CENTER — Pro Contact Sheet Toolbar + Scrollable Thumbnail Grid */}
        <section className="flex min-h-0 flex-col" style={{ background: "#161812" }}>
          {/* ── Top Pro Toolbar — Atomic Age Fallout ───────────────────────── */}
          <div
            className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5"
            style={{ borderBottom: "1px solid rgba(180,154,98,0.18)", background: "linear-gradient(180deg,#1E201A 0%,#161812 100%)" }}
          >
            {/* Search & Sort */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2" style={{ color: "rgba(180,154,98,0.5)" }} />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => { setSearchQuery(e.target.value); setPage(1); }}
                  placeholder="Cari file / EXIF..."
                  className="w-36 py-1 pl-8 pr-2 outline-none sm:w-44"
                  style={{
                    borderRadius: "2px",
                    border: "1px solid rgba(140,117,68,0.3)",
                    background: "#11100F",
                    color: "var(--brass)",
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
                  borderRadius: "2px",
                  border: "1px solid rgba(140,117,68,0.3)",
                  background: "#11100F",
                  color: "var(--brass)",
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
                className="hidden items-center p-0.5 sm:flex"
                style={{ border: "1px solid rgba(140,117,68,0.3)", borderRadius: "2px", background: "#11100F", fontFamily: "var(--font-mono)", fontSize: "10px" }}
              >
                {([ ["compact", "S"], ["standard", "M"], ["large", "L"] ] as Array<[GridDensity, string]>).map(([d, lbl]) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setDensity(d)}
                    style={{
                      borderRadius: "2px",
                      padding: "1px 8px",
                      background: density === d ? "rgba(140,117,68,0.3)" : "transparent",
                      color: density === d ? "var(--brass)" : "rgba(180,154,98,0.4)",
                      fontFamily: "var(--font-mono)",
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
                { label: "Survey (N)", icon: Layers, onClick: openSurveyForFocused, active: false, accent: "brass" },
                { label: "A/B (C)", icon: Columns2, onClick: openCompareFromSelection, active: false, accent: "none" },
              ].map(({ label, icon: Icon, onClick, accent }) => (
                <button
                  key={label}
                  type="button"
                  onClick={onClick}
                  className="inline-flex items-center gap-1 px-2 py-1 transition-all"
                  style={{
                    borderRadius: "2px",
                    border: "1px solid rgba(140,117,68,0.3)",
                    background: "rgba(255,255,255,0.03)",
                    color: accent === "brass" ? "var(--brass)" : "rgba(220,210,185,0.6)",
                  }}
                  onMouseEnter={e => ((e.currentTarget as HTMLButtonElement).style.borderColor = "rgba(229,185,94,0.5)")}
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
                  borderRadius: "2px",
                  border: faceCropGrid ? "1px solid var(--rust)" : "1px solid rgba(140,117,68,0.3)",
                  background: faceCropGrid ? "rgba(185,99,60,0.15)" : "rgba(255,255,255,0.03)",
                  color: faceCropGrid ? "var(--rust)" : "rgba(220,210,185,0.6)",
                }}
              >
                <User className="h-3 w-3" /> Wajah (F)
              </button>

              <button
                type="button"
                onClick={() => setAutoAdvance((v) => !v)}
                className="inline-flex items-center gap-1 px-2 py-1 transition-all"
                style={{
                  borderRadius: "2px",
                  border: autoAdvance ? "1px solid rgba(77,129,126,0.5)" : "1px solid rgba(140,117,68,0.3)",
                  background: autoAdvance ? "rgba(77,129,126,0.12)" : "rgba(255,255,255,0.03)",
                  color: autoAdvance ? "var(--teal)" : "rgba(220,210,185,0.5)",
                }}
              >
                <FastForward className="h-3 w-3" /> Auto
              </button>

              <button
                type="button"
                disabled={undoStack.length === 0 || saving}
                onClick={() => void handleUndo()}
                className="inline-flex items-center gap-1 px-2 py-1 transition-all disabled:opacity-30"
                style={{ borderRadius: "2px", border: "1px solid rgba(140,117,68,0.3)", background: "rgba(255,255,255,0.03)", color: "rgba(220,210,185,0.6)" }}
                title="Batalkan aksi terakhir (Ctrl+Z)"
              >
                <Undo2 className="h-3 w-3" />
              </button>

              <button
                type="button"
                onClick={() => setMobileInspectorOpen((v) => !v)}
                className="inline-flex items-center gap-1 px-2 py-1 xl:hidden"
                style={{ borderRadius: "2px", border: "1px solid rgba(140,117,68,0.3)", background: "rgba(255,255,255,0.03)", color: "rgba(220,210,185,0.6)" }}
              >
                <PanelRight className="h-3 w-3" />
              </button>
            </div>
          </div>

          {/* ── Bulk Action Bar ─────────────────────────────────────────────── */}
          <div
            className="flex flex-wrap items-center justify-between gap-2 px-4 py-1.5"
            style={{ borderBottom: "1px solid rgba(180,154,98,0.12)", background: "#13150F", fontFamily: "var(--font-mono)", fontSize: "10px" }}
          >
            <div className="flex items-center gap-2" style={{ color: "rgba(180,154,98,0.5)" }}>
              <button
                type="button"
                onClick={() => { if (allVisibleSelected) setSelectedIds(new Set()); else setSelectedIds(new Set(items.map((i) => i.id))); }}
                style={{ color: "rgba(220,210,185,0.7)" }}
                onMouseEnter={e => ((e.currentTarget as HTMLButtonElement).style.color = "var(--brass)")}
                onMouseLeave={e => ((e.currentTarget as HTMLButtonElement).style.color = "rgba(220,210,185,0.7)")}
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
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void runBulkAction({ photoIds: Array.from(selectedIds), status: "keep" })}
                    style={{ borderRadius: "2px", border: "1px solid rgba(77,129,126,0.5)", background: "rgba(77,129,126,0.12)", color: "var(--teal)", padding: "2px 8px" }}
                  >
                    Simpan ({selectedIds.size})
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void runBulkAction({ photoIds: Array.from(selectedIds), status: "reject" })}
                    style={{ borderRadius: "2px", border: "1px solid rgba(185,99,60,0.5)", background: "rgba(185,99,60,0.12)", color: "var(--rust)", padding: "2px 8px" }}
                  >
                    Tolak ({selectedIds.size})
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void runBulkAction({ photoIds: Array.from(selectedIds), ignoreFlags: true })}
                    style={{ borderRadius: "2px", border: "1px solid rgba(140,117,68,0.3)", background: "rgba(255,255,255,0.03)", color: "rgba(220,210,185,0.6)", padding: "2px 8px" }}
                  >
                    Abaikan Flag
                  </button>
                </>
              ) : (
                activeGroup !== "all" && activeGroup !== "bagus" && (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => { if (window.confirm(`Tolak semua foto yang BELUM DIPUTUSKAN di grup "${GROUP_LABELS[activeGroup]}"?`)) void runBulkAction({ group: activeGroup, status: "reject", onlyUndecided: true }); }}
                    style={{ borderRadius: "2px", border: "1px solid rgba(185,99,60,0.4)", background: "rgba(185,99,60,0.08)", color: "var(--rust)", padding: "2px 8px" }}
                  >
                    Tolak Sisa Grup {GROUP_LABELS[activeGroup]}
                  </button>
                )
              )}
            </div>
          </div>

          {errorMsg && (
            <div className="mx-4 mt-3 flex items-center justify-between rounded-[2px] px-3 py-2 text-xs font-mono" style={{ border: "1px solid rgba(185,99,60,0.5)", background: "rgba(185,99,60,0.08)", color: "var(--rust)" }}>
              <span>{errorMsg}</span>
              <button type="button" onClick={() => setErrorMsg(null)}>
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {/* ── Scrollable Contact Sheet Grid ──────────────────────────────── */}
          <div className="min-h-0 flex-1 overflow-y-auto p-4">
            {loading && items.length === 0 ? (
              <div className="py-20 text-center font-mono text-xs" style={{ color: "rgba(180,154,98,0.4)" }}>
                MEMUAT CONTACT SHEET...
              </div>
            ) : items.length === 0 ? (
              <div className="py-16 text-center rounded-[3px]" style={{ border: "1px solid rgba(140,117,68,0.2)", background: "rgba(255,255,255,0.02)" }}>
                <p className="text-sm font-mono" style={{ color: "rgba(220,210,185,0.6)" }}>Tidak ada foto yang cocok.</p>
                <button
                  type="button"
                  onClick={() => { setActiveGroup("all"); setDecisionFilter("all"); setSpecialFilter("all"); setMinStars(0); setColorFilter("all"); setSearchQuery(""); setPage(1); }}
                  className="mt-3 px-3 py-1.5 font-mono text-[11px] transition-all"
                  style={{ borderRadius: "2px", border: "1px solid rgba(140,117,68,0.3)", color: "var(--brass)", background: "transparent" }}
                  onMouseEnter={e => ((e.currentTarget as HTMLButtonElement).style.borderColor = "rgba(229,185,94,0.6)")}
                  onMouseLeave={e => ((e.currentTarget as HTMLButtonElement).style.borderColor = "rgba(140,117,68,0.3)")}
                >
                  Reset Semua Filter
                </button>
              </div>
            ) : (
              <>
                <div className={`grid gap-3 ${gridColsClass}`}>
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

                    return (
                      <div
                        key={item.id}
                        ref={(el) => { if (el) cardRefs.current.set(item.id, el); else cardRefs.current.delete(item.id); }}
                        onClick={() => setFocusedIndex(idx)}
                        onDoubleClick={() => setLoupePhotoId(item.id)}
                        className="group cursor-pointer overflow-hidden transition-all"
                        style={{
                          borderRadius: "2px",
                          border: isFocused
                            ? "1px solid var(--brass)"
                            : isSelected
                              ? "1px solid rgba(220,210,185,0.5)"
                              : "1px solid rgba(140,117,68,0.2)",
                          background: "#11100F",
                          boxShadow: isFocused ? "0 0 0 1px rgba(229,185,94,0.3), 0 0 12px rgba(229,185,94,0.08)" : "none",
                        }}
                      >
                        {/* Thumbnail */}
                        <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#0A0908]">
                          {item.thumbUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={item.thumbUrl}
                              alt={item.filename}
                              loading="lazy"
                              style={faceCropGrid ? { objectPosition: `${cxPct}% ${cyPct}%`, transform: `scale(${zoomScale})`, transformOrigin: `${cxPct}% ${cyPct}%` } : undefined}
                              className={`h-full w-full object-cover transition duration-150 ${item.decision.status === "reject" ? "opacity-35 grayscale-[50%]" : ""}`}
                            />
                          ) : (
                            <div className="flex h-full items-center justify-center font-mono text-[10px]" style={{ color: "rgba(180,154,98,0.4)" }}>
                              {isError ? "GAGAL DEKODE" : "MEMPROSES..."}
                            </div>
                          )}

                          {/* Multi-select checkbox */}
                          <button
                            type="button"
                            onClick={(e) => handleCardSelectToggle(e, idx, item.id)}
                            aria-label={`Pilih ${item.filename}`}
                            className="absolute left-2 top-2 flex h-4 w-4 items-center justify-center transition"
                            style={{
                              borderRadius: "2px",
                              border: isSelected ? "1px solid var(--brass)" : "1px solid rgba(255,255,255,0.4)",
                              background: isSelected ? "var(--brass)" : "rgba(0,0,0,0.5)",
                              color: isSelected ? "#11100F" : "transparent",
                              opacity: isSelected ? 1 : undefined,
                            }}
                          >
                            <Check className="h-3 w-3" />
                          </button>

                          {/* Badges top-right */}
                          <div className="absolute right-1.5 top-1.5 flex flex-wrap justify-end gap-1">
                            {item.eyesClosed && (
                              <span className="inline-flex items-center gap-0.5 px-1 py-0.5 font-mono text-[8px] font-bold" style={{ borderRadius: "2px", background: "var(--rust)", color: "white" }}>
                                <EyeOff className="h-2.5 w-2.5" /> KEDIP
                              </span>
                            )}
                            {item.decision.status === "keep" && (
                              <span className="px-1.5 py-0.5 font-mono text-[8px] font-bold" style={{ borderRadius: "2px", background: "var(--teal)", color: "white" }}>
                                SIMPAN
                              </span>
                            )}
                            {item.decision.status === "reject" && (
                              <span className="px-1.5 py-0.5 font-mono text-[8px] font-bold" style={{ borderRadius: "2px", background: "var(--rust)", color: "white" }}>
                                TOLAK
                              </span>
                            )}
                          </div>

                          {/* Burst pill bottom-left */}
                          {item.clusterId && (item.clusterSize ?? 1) > 1 && (
                            <button
                              type="button"
                              onClick={(e) => { e.stopPropagation(); setSurveyClusterId(item.clusterId!); }}
                              className="absolute bottom-1.5 left-1.5 inline-flex items-center gap-1 px-1.5 py-0.5 font-mono text-[8px] font-medium backdrop-blur-sm transition-all"
                              style={{
                                borderRadius: "2px",
                                background: item.isClusterPick ? "rgba(77,129,126,0.9)" : "rgba(0,0,0,0.75)",
                                color: item.isClusterPick ? "white" : "rgba(220,210,185,0.8)",
                                border: item.isClusterPick ? "1px solid var(--teal)" : "1px solid rgba(140,117,68,0.3)",
                              }}
                              title="Klik untuk buka Survey Mode"
                            >
                              <Layers className="h-2.5 w-2.5" />
                              {item.isClusterPick ? `AI PICK · ${item.clusterSize}` : `BURST · ${item.clusterSize}`}
                            </button>
                          )}
                        </div>

                        {/* Card footer */}
                        <div className="px-2.5 py-2" style={{ background: "#0D0E0A" }}>
                          <div className="flex items-center justify-between gap-1.5">
                            <p className="truncate font-mono text-[10px] font-medium" style={{ color: "rgba(220,210,185,0.8)" }}>
                              {item.filename}
                            </p>
                            <div className="flex shrink-0 items-center gap-1">
                              {colorObj && <span className="h-2 w-2 rounded-full" style={{ backgroundColor: colorObj.hex }} />}
                              {stars > 0 && (
                                <span className="inline-flex items-center font-mono text-[9px]" style={{ color: "var(--brass)" }}>
                                  <Star className="mr-0.5 h-2.5 w-2.5 fill-[var(--brass)]" />{stars}
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="mt-0.5 flex items-center justify-between gap-1 font-mono text-[9px]">
                            <span style={{ color: isPending ? "rgba(140,117,68,0.45)" : isError ? "var(--rust)" : CATEGORY_HEX[item.effectiveCategory] ?? "rgba(180,154,98,0.55)" }}>
                              {isPending ? "MENUNGGU" : isError ? "GAGAL" : (GROUP_LABELS[item.effectiveCategory as GroupKey] ?? item.effectiveCategory).toUpperCase()}
                            </span>
                            <span className="truncate" style={{ color: "rgba(140,117,68,0.6)" }}>
                              {item.exifSummary || (item.qualityScore ? `Skor ${item.qualityScore.toFixed(0)}` : "")}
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
                    <button
                      type="button"
                      disabled={page <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      className="px-3 py-1 transition-all disabled:opacity-30"
                      style={{ borderRadius: "2px", border: "1px solid rgba(140,117,68,0.3)", color: "var(--brass)", background: "transparent" }}
                      onMouseEnter={e => ((e.currentTarget as HTMLButtonElement).style.borderColor = "rgba(229,185,94,0.6)")}
                      onMouseLeave={e => ((e.currentTarget as HTMLButtonElement).style.borderColor = "rgba(140,117,68,0.3)")}
                    >
                      Sebelumnya
                    </button>
                    <span style={{ color: "rgba(180,154,98,0.5)", fontFamily: "var(--font-mono)" }}>
                      {page} / {totalPages}
                    </span>
                    <button
                      type="button"
                      disabled={page >= totalPages}
                      onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                      className="px-3 py-1 transition-all disabled:opacity-30"
                      style={{ borderRadius: "2px", border: "1px solid rgba(140,117,68,0.3)", color: "var(--brass)", background: "transparent" }}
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

        {/* RIGHT PERSISTENT INSPECTOR — Atomic Age Fallout */}
        <aside
          className={`${mobileInspectorOpen ? "fixed inset-y-[53px] right-0 z-40 w-[340px] shadow-2xl" : "hidden xl:flex"} flex-col overflow-y-auto p-4`}
          style={{ borderLeft: "1px solid rgba(180,154,98,0.18)", background: "linear-gradient(180deg,#1A1C17 0%,#161812 100%)" }}
        >
          {mobileInspectorOpen && (
            <div className="mb-3 flex items-center justify-between xl:hidden">
              <span className="stencil text-[var(--brass)] text-[9px] tracking-[0.18em]">Inspektor Foto</span>
              <button type="button" onClick={() => setMobileInspectorOpen(false)}>
                <X className="h-4 w-4" style={{ color: "rgba(180,154,98,0.5)" }} />
              </button>
            </div>
          )}

          {focusedDetail ? (
            <div className="space-y-4">
              <div
                onClick={() => setLoupePhotoId(focusedDetail.id)}
                className="group relative aspect-[4/3] w-full cursor-zoom-in overflow-hidden bg-[#0A0908]"
                style={{ borderRadius: "2px", border: "1px solid rgba(140,117,68,0.25)" }}
              >
                {(focusedDetail.thumbUrl ?? focusedDetail.originalUrl) && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={focusedDetail.thumbUrl ?? focusedDetail.originalUrl} alt={focusedDetail.filename} className="h-full w-full object-contain" />
                )}
                <span className="absolute bottom-1.5 right-1.5 px-1.5 py-0.5 font-mono text-[9px] opacity-70 group-hover:opacity-100" style={{ borderRadius: "2px", background: "rgba(0,0,0,0.75)", color: "var(--brass)" }}>
                  Space = Loupe 1:1
                </span>
              </div>

              <div>
                <h3 className="truncate font-mono text-xs font-medium" style={{ color: "rgba(220,210,185,0.9)" }}>
                  {focusedDetail.filename}
                </h3>
                <p className="mt-0.5 font-mono text-[10px]" style={{ color: "rgba(180,154,98,0.5)" }}>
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
            <div className="flex h-full items-center justify-center text-center font-mono text-[11px]" style={{ color: "rgba(140,117,68,0.4)" }}>
              Pilih foto di Contact Sheet untuk melihat histogram, deteksi wajah, dan diagnostik AI.
            </div>
          )}
        </aside>
      </div>

      {/* Bottom Keyboard Velocity Status Bar — Atomic Age Fallout */}
      <footer
        className="flex flex-wrap items-center justify-between gap-2 px-4 py-1.5 font-mono text-[10px]"
        style={{ borderTop: "1px solid rgba(180,154,98,0.18)", background: "#11100F", color: "rgba(140,117,68,0.55)" }}
      >
        <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5">
          {["[K/P] Simpan","[R/X] Tolak","[1–5] Bintang","[6–9] Warna","[N] Survey Burst","[F] Zoom Wajah","[C] A/B","[Space] Loupe 1:1","[Ctrl+Z] Undo"].map(k => (
            <span key={k} style={{ color: "rgba(140,117,68,0.5)" }}>{k}</span>
          ))}
        </div>
        <button
          type="button"
          onClick={onGoToExport}
          className="inline-flex items-center gap-1 transition-opacity hover:opacity-80"
          style={{ color: "var(--rust)", fontFamily: "var(--font-mono)" }}
        >
          Ekspor Lightroom (.xmp) <ArrowRight className="h-3 w-3" />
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
