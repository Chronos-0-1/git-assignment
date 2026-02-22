import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import {
  archiveAdminArticle,
  clearAdminArticleSchedule,
  createAdminArticle,
  createArticlePreviewLink,
  getAdminArticle,
  getArticleContentLint,
  listAdminArticles,
  listArticleRevisions,
  publishAdminArticle,
  rebuildArticleDerived,
  rollbackArticle,
  scheduleAdminArticle,
  unpublishAdminArticle,
  updateAdminArticle,
} from "../adminApiClient";
import {
  BlockEditorPanel,
  SUPPORTED_BLOCK_TYPES,
  blockTitle,
  cloneEditableBlock,
  createDefaultBlock,
  getBlockType,
  validateBlocks,
  type EditableBlock,
  type SupportedBlockType,
} from "../blocks";
import type {
  AdminArticleDetail,
  AdminArticleListItem,
  AdminArticleRevisionItem,
  AdminArticleStatus,
  AdminContentLintIssue,
  PageInfo,
} from "../types";
import { isEndpointUnsupported, toErrorText, toKoreanDateTime } from "../utils";

const STATUS_OPTIONS: Array<{ value: AdminArticleStatus | "all"; label: string }> = [
  { value: "all", label: "전체" },
  { value: "draft", label: "초안" },
  { value: "scheduled", label: "예약됨" },
  { value: "published", label: "발행됨" },
  { value: "archived", label: "보관됨" },
];

type SceneTransitionMode = "auto" | "smart" | "zoom" | "slide" | "crossfade";

const SCENE_TRANSITION_OPTIONS: Array<{ value: SceneTransitionMode; label: string }> = [
  { value: "auto", label: "auto (같은 이미지면 smart 자동 연동)" },
  { value: "smart", label: "smart (같은 이미지 연결 강조)" },
  { value: "zoom", label: "zoom" },
  { value: "slide", label: "slide" },
  { value: "crossfade", label: "crossfade" },
];

const EMPTY_PAGE_INFO: PageInfo = {
  page: 1,
  pageSize: 20,
  totalItems: 0,
  totalPages: 1,
  hasNextPage: false,
  hasPreviousPage: false,
};

function toLocalDateTimeInputValue(iso?: string | null) {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const offset = date.getTimezoneOffset();
  const adjusted = new Date(date.getTime() - offset * 60_000);
  return adjusted.toISOString().slice(0, 16);
}

function toTwoDigitSceneLabel(value: number) {
  return String(Math.max(1, value)).padStart(2, "0");
}

function createSceneId() {
  const generated = globalThis.crypto?.randomUUID?.();
  if (generated) return generated;
  return `scene_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

function parseArticleTargetFromHash() {
  if (typeof window === "undefined") return null;
  const raw = window.location.hash.replace(/^#\/?/, "").trim();
  const [, search = ""] = raw.split("?");
  if (!search) return null;
  const params = new URLSearchParams(search);
  const candidate = params.get("article") ?? params.get("slug") ?? params.get("id");
  if (!candidate) return null;
  const trimmed = candidate.trim();
  return trimmed ? trimmed : null;
}

function isStickySceneBlock(
  block: EditableBlock,
): block is Extract<AdminArticleDetail["blocks"][number], { type: "stickyScene" }> {
  return getBlockType(block) === "stickyScene";
}

function normalizeSceneTransition(value: unknown): SceneTransitionMode {
  if (
    value === "auto"
    || value === "smart"
    || value === "zoom"
    || value === "slide"
    || value === "crossfade"
  ) {
    return value;
  }
  return "auto";
}

export function ArticlesScreen() {
  const [query, setQuery] = useState("");
  const [appliedQuery, setAppliedQuery] = useState("");
  const [status, setStatus] = useState<AdminArticleStatus | "all">("all");
  const [page, setPage] = useState(1);

  const [loadingList, setLoadingList] = useState(true);
  const [listError, setListError] = useState<string | null>(null);
  const [unsupported, setUnsupported] = useState(false);
  const [items, setItems] = useState<AdminArticleListItem[]>([]);
  const [pageInfo, setPageInfo] = useState<PageInfo>(EMPTY_PAGE_INFO);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const [detail, setDetail] = useState<AdminArticleDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);

  const [titleInput, setTitleInput] = useState("");
  const [dekInput, setDekInput] = useState("");
  const [scheduleInput, setScheduleInput] = useState("");
  const [revisionInput, setRevisionInput] = useState("");

  const [blocksDraft, setBlocksDraft] = useState<EditableBlock[]>([]);
  const [selectedBlockIndex, setSelectedBlockIndex] = useState(0);
  const [addBlockType, setAddBlockType] = useState<SupportedBlockType>("paragraph");
  const [showImportEditor, setShowImportEditor] = useState(false);
  const [importJsonText, setImportJsonText] = useState("[]");

  const [actionError, setActionError] = useState<string | null>(null);
  const [actionStatus, setActionStatus] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [revisions, setRevisions] = useState<AdminArticleRevisionItem[]>([]);
  const [lintIssues, setLintIssues] = useState<AdminContentLintIssue[]>([]);
  const [lintUnsupported, setLintUnsupported] = useState(false);
  const [rebuildUnsupported, setRebuildUnsupported] = useState(false);
  const [previewLink, setPreviewLink] = useState<string | null>(null);

  const [isDirty, setIsDirty] = useState(false);
  const [detailTab, setDetailTab] = useState<"metadata" | "scenes" | "blocks" | "publish">("metadata");
  const [showPreview, setShowPreview] = useState(false);
  const [sceneTransitionPreset, setSceneTransitionPreset] = useState<SceneTransitionMode>("auto");

  const [createTitle, setCreateTitle] = useState("");
  const [createSlug, setCreateSlug] = useState("");
  const [createLoading, setCreateLoading] = useState(false);
  const [targetArticle, setTargetArticle] = useState<string | null>(() => parseArticleTargetFromHash());

  const selectedItem = useMemo(
    () => items.find((item) => item.id === selectedId) ?? null,
    [items, selectedId],
  );

  const selectedBlock = blocksDraft[selectedBlockIndex] ?? null;
  const selectedIsScene = isStickySceneBlock(selectedBlock ?? {});
  const sceneEntries = useMemo(() => {
    return blocksDraft
      .map((block, blockIndex) => {
        if (!isStickySceneBlock(block)) return null;
        return {
          blockIndex,
          block,
        };
      })
      .filter((entry): entry is { blockIndex: number; block: Extract<AdminArticleDetail["blocks"][number], { type: "stickyScene" }> } => Boolean(entry));
  }, [blocksDraft]);
  const sceneBlockIndices = useMemo(
    () => sceneEntries.map((entry) => entry.blockIndex),
    [sceneEntries],
  );
  const selectedScenePosition = useMemo(
    () => sceneBlockIndices.indexOf(selectedBlockIndex),
    [sceneBlockIndices, selectedBlockIndex],
  );
  const sceneWarnings = useMemo(() => {
    const warnings: string[] = [];
    sceneEntries.forEach((entry, index) => {
      const label = entry.block.indexLabel || toTwoDigitSceneLabel(index + 1);
      const captionCount = entry.block.captionLines.filter((line) => line.trim().length > 0).length;
      if (!entry.block.assetId.trim()) {
        warnings.push(`Scene ${label}: assetId가 비어 있습니다.`);
      }
      if (!(entry.block.mediaUrl ?? "").trim()) {
        warnings.push(`Scene ${label}: mediaUrl이 비어 있습니다.`);
      }
      if (captionCount === 0) {
        warnings.push(`Scene ${label}: captionLines를 최소 1줄 입력하세요.`);
      }
    });
    return warnings;
  }, [sceneEntries]);
  const blockValidation = useMemo(() => validateBlocks(blocksDraft), [blocksDraft]);
  const selectedBlockIssues = useMemo(
    () => blockValidation.issues.filter((issue) => issue.index === selectedBlockIndex),
    [blockValidation.issues, selectedBlockIndex],
  );

  const hydrateDetail = useCallback((article: AdminArticleDetail) => {
    setDetail(article);
    setTitleInput(article.title);
    setDekInput(article.dek ?? "");
    setScheduleInput(toLocalDateTimeInputValue(article.scheduledAt));
    setBlocksDraft(article.blocks.map((block) => cloneEditableBlock(block)));
    const firstScene = article.blocks.find((block) =>
      isStickySceneBlock(block as EditableBlock),
    ) as Extract<AdminArticleDetail["blocks"][number], { type: "stickyScene" }> | undefined;
    setSceneTransitionPreset(normalizeSceneTransition(firstScene?.options?.transition));
    setSelectedBlockIndex(0);
    setPreviewLink(null);
    setLintIssues([]);
    setIsDirty(false);
    setActionError(null);
  }, []);

  const loadList = useCallback(async () => {
    setLoadingList(true);
    setListError(null);
    setUnsupported(false);
    try {
      const response = await listAdminArticles({
        q: appliedQuery || undefined,
        status: status === "all" ? undefined : status,
        page,
        pageSize: 20,
      });
      setItems(response.items);
      setPageInfo(response.pageInfo);
      setSelectedId((prev) => {
        if (targetArticle) return targetArticle;
        if (response.items.length === 0) return null;
        if (!prev || !response.items.some((item) => item.id === prev)) {
          return response.items[0].id;
        }
        return prev;
      });
    } catch (error) {
      setItems([]);
      setPageInfo(EMPTY_PAGE_INFO);
      setSelectedId(null);
      if (isEndpointUnsupported(error)) {
        setUnsupported(true);
      } else {
        setListError(toErrorText(error));
      }
    } finally {
      setLoadingList(false);
    }
  }, [appliedQuery, page, status, targetArticle]);

  const loadDetail = useCallback(
    async (idOrSlug: string) => {
      setDetailLoading(true);
      setDetailError(null);
      try {
        const response = await getAdminArticle(idOrSlug);
        hydrateDetail(response);
        if (targetArticle && (idOrSlug === targetArticle || response.id === targetArticle || response.slug === targetArticle)) {
          setSelectedId(response.id);
          setTargetArticle(null);
          if (typeof window !== "undefined" && window.location.hash.startsWith("#/articles?")) {
            window.history.replaceState(null, "", `${window.location.pathname}${window.location.search}#/articles`);
          }
        }

        const revisionsResponse = await listArticleRevisions(response.id, {
          page: 1,
          pageSize: 20,
        });
        setRevisions(revisionsResponse.items);
      } catch (error) {
        setDetail(null);
        setRevisions([]);
        setDetailError(toErrorText(error));
        if (targetArticle && idOrSlug === targetArticle) {
          setTargetArticle(null);
        }
      } finally {
        setDetailLoading(false);
      }
    },
    [hydrateDetail, targetArticle],
  );

  useEffect(() => {
    void loadList();
  }, [loadList]);

  useEffect(() => {
    const onHashChange = () => {
      setTargetArticle(parseArticleTargetFromHash());
    };
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  useEffect(() => {
    if (!selectedId) {
      setDetail(null);
      setRevisions([]);
      setBlocksDraft([]);
      return;
    }
    void loadDetail(selectedId);
  }, [loadDetail, selectedId]);

  useEffect(() => {
    if (!isDirty) return undefined;
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [isDirty]);

  const confirmDiscardChanges = useCallback(() => {
    if (!isDirty) return true;
    return window.confirm("저장되지 않은 변경사항이 있습니다. 이동하시겠습니까?");
  }, [isDirty]);

  const runAction = useCallback(
    async (runner: () => Promise<void>) => {
      setActionLoading(true);
      setActionError(null);
      setActionStatus(null);
      try {
        await runner();
        await loadList();
        if (selectedId) {
          await loadDetail(selectedId);
        }
      } catch (error) {
        setActionError(toErrorText(error));
      } finally {
        setActionLoading(false);
      }
    },
    [loadDetail, loadList, selectedId],
  );

  const handleSave = useCallback(async () => {
    if (!detail) return;
    if (!titleInput.trim()) {
      setActionError("제목을 입력하세요.");
      return;
    }
    if (!blockValidation.ok) {
      const firstIssue = blockValidation.issues[0];
      if (firstIssue) {
        setSelectedBlockIndex(Math.max(0, firstIssue.index));
      }
      setActionError("Blocks 검증에 실패했습니다. 우측 에러를 확인하세요.");
      return;
    }

    await runAction(async () => {
      await updateAdminArticle(detail.id, {
        title: titleInput.trim(),
        dek: dekInput.trim(),
        blocks: blockValidation.data,
      });
      setActionStatus("초안을 저장했습니다.");
      setIsDirty(false);
    });
  }, [blockValidation, detail, dekInput, runAction, titleInput]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey)) return;
      if (event.key.toLowerCase() !== "s") return;
      event.preventDefault();
      void handleSave();
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleSave]);

  const handleSearchSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!confirmDiscardChanges()) return;
    setPage(1);
    setAppliedQuery(query.trim());
  };

  const handleCreateDraft = async (event: FormEvent) => {
    event.preventDefault();
    const title = createTitle.trim();
    if (!title) {
      setActionError("새 초안 제목을 입력하세요.");
      return;
    }

    setCreateLoading(true);
    setActionError(null);
    setActionStatus(null);

    try {
      const created = await createAdminArticle({
        title,
        slug: createSlug.trim() || undefined,
        blocks: [],
      });
      setCreateTitle("");
      setCreateSlug("");
      setSelectedId(created.id);
      await loadList();
      await loadDetail(created.id);
      setActionStatus("새 초안을 생성했습니다.");
    } catch (error) {
      setActionError(toErrorText(error));
    } finally {
      setCreateLoading(false);
    }
  };

  const updateBlocks = (updater: (prev: EditableBlock[]) => EditableBlock[]) => {
    setBlocksDraft((prev) => updater(prev));
    setIsDirty(true);
  };

  const handleAddBlock = () => {
    const nextIndex = blocksDraft.length;
    setBlocksDraft((prev) => {
      const nextBlock = cloneEditableBlock(createDefaultBlock(addBlockType));
      if (isStickySceneBlock(nextBlock)) {
        nextBlock.indexLabel = toTwoDigitSceneLabel(sceneEntries.length + 1);
        if (!nextBlock.id.trim()) {
          nextBlock.id = createSceneId();
        }
      }
      return [...prev, nextBlock];
    });
    setSelectedBlockIndex(nextIndex);
    setIsDirty(true);
  };

  const handleAddScene = () => {
    const nextIndex = blocksDraft.length;
    const nextScene = cloneEditableBlock(createDefaultBlock("stickyScene"));
    if (isStickySceneBlock(nextScene)) {
      nextScene.indexLabel = toTwoDigitSceneLabel(sceneEntries.length + 1);
      if (!nextScene.id.trim()) {
        nextScene.id = createSceneId();
      }
      setBlocksDraft((prev) => [...prev, nextScene]);
      setSelectedBlockIndex(nextIndex);
      setAddBlockType("stickyScene");
      setIsDirty(true);
    }
  };

  const handleMoveBlock = (direction: -1 | 1) => {
    if (!selectedBlock) return;
    const nextIndex = selectedBlockIndex + direction;
    if (nextIndex < 0 || nextIndex >= blocksDraft.length) return;

    updateBlocks((prev) => {
      const next = [...prev];
      const temp = next[selectedBlockIndex];
      next[selectedBlockIndex] = next[nextIndex];
      next[nextIndex] = temp;
      return next;
    });
    setSelectedBlockIndex(nextIndex);
  };

  const handleDuplicateBlock = () => {
    if (!selectedBlock) return;
    updateBlocks((prev) => {
      const next = [...prev];
      next.splice(selectedBlockIndex + 1, 0, cloneEditableBlock(prev[selectedBlockIndex]));
      return next;
    });
    setSelectedBlockIndex(selectedBlockIndex + 1);
  };

  const handleDeleteBlock = () => {
    if (!selectedBlock) return;
    if (!window.confirm("선택한 블록을 삭제하시겠습니까?")) return;

    const nextLength = Math.max(0, blocksDraft.length - 1);
    const nextIndex = Math.max(0, Math.min(selectedBlockIndex, nextLength - 1));
    setBlocksDraft((prev) => {
      const next = [...prev];
      next.splice(selectedBlockIndex, 1);
      return next;
    });
    setSelectedBlockIndex(nextIndex);
    setIsDirty(true);
  };

  const handleUpdateCurrentBlock = (nextBlock: EditableBlock) => {
    updateBlocks((prev) => {
      const next = [...prev];
      next[selectedBlockIndex] = cloneEditableBlock(nextBlock);
      return next;
    });
  };

  const handleMoveScene = (direction: -1 | 1) => {
    if (!selectedIsScene || selectedScenePosition < 0) return;
    const targetScenePosition = selectedScenePosition + direction;
    if (targetScenePosition < 0 || targetScenePosition >= sceneBlockIndices.length) return;

    const currentBlockIndex = sceneBlockIndices[selectedScenePosition];
    const targetBlockIndex = sceneBlockIndices[targetScenePosition];

    updateBlocks((prev) => {
      const next = [...prev];
      const temp = next[currentBlockIndex];
      next[currentBlockIndex] = next[targetBlockIndex];
      next[targetBlockIndex] = temp;
      return next;
    });
    setSelectedBlockIndex(targetBlockIndex);
  };

  const handleDuplicateScene = () => {
    if (!selectedIsScene || !selectedBlock) return;
    updateBlocks((prev) => {
      const next = [...prev];
      const duplicate = cloneEditableBlock(prev[selectedBlockIndex]);
      if (isStickySceneBlock(duplicate)) {
        duplicate.id = createSceneId();
      }
      next.splice(selectedBlockIndex + 1, 0, duplicate);
      return next;
    });
    setSelectedBlockIndex(selectedBlockIndex + 1);
  };

  const handleDeleteScene = () => {
    if (!selectedIsScene) return;
    if (!window.confirm("선택한 씬을 삭제하시겠습니까?")) return;
    const nextLength = Math.max(0, blocksDraft.length - 1);
    const nextIndex = Math.max(0, Math.min(selectedBlockIndex, nextLength - 1));
    setBlocksDraft((prev) => {
      const next = [...prev];
      next.splice(selectedBlockIndex, 1);
      return next;
    });
    setSelectedBlockIndex(nextIndex);
    setIsDirty(true);
  };

  const handleApplySceneTransitionPreset = () => {
    if (sceneEntries.length === 0) {
      setActionError("적용할 씬이 없습니다.");
      return;
    }

    let changedCount = 0;
    const nextBlocks = blocksDraft.map((block) => {
      if (!isStickySceneBlock(block)) return block;
      const currentMode = normalizeSceneTransition(block.options?.transition);
      if (currentMode === sceneTransitionPreset) {
        return block;
      }
      changedCount += 1;
      return {
        ...block,
        options: {
          ...block.options,
          transition: sceneTransitionPreset,
        },
      };
    });

    if (changedCount === 0) {
      setActionStatus(`모든 씬이 이미 ${sceneTransitionPreset} 상태입니다.`);
      setActionError(null);
      return;
    }

    setBlocksDraft(nextBlocks);
    setIsDirty(true);
    setActionError(null);
    setActionStatus(
      `씬 ${changedCount}개에 전환 ${sceneTransitionPreset}을(를) 적용했습니다. 저장 버튼으로 반영하세요.`,
    );
  };

  const handleExportBlocks = async () => {
    try {
      const payload = JSON.stringify(blocksDraft, null, 2);
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(payload);
        setActionStatus("Blocks JSON을 클립보드에 복사했습니다.");
        return;
      }
      setActionError("클립보드 복사를 지원하지 않는 환경입니다.");
    } catch (error) {
      setActionError(toErrorText(error));
    }
  };

  const handleImportBlocks = () => {
    try {
      const parsed = JSON.parse(importJsonText);
      if (!Array.isArray(parsed)) {
        setActionError("Import JSON은 배열이어야 합니다.");
        return;
      }
      const validated = validateBlocks(parsed as EditableBlock[]);
      if (!validated.ok) {
        setActionError("Import JSON이 blockSchema 검증을 통과하지 못했습니다.");
        return;
      }

      setBlocksDraft(validated.data.map((block) => cloneEditableBlock(block)));
      setSelectedBlockIndex(0);
      setIsDirty(true);
      setActionStatus("Blocks JSON import를 적용했습니다.");
      setShowImportEditor(false);
      setActionError(null);
    } catch (error) {
      setActionError(toErrorText(error));
    }
  };

  const handleSchedule = async () => {
    if (!detail || !scheduleInput) return;
    await runAction(async () => {
      const iso = new Date(scheduleInput).toISOString();
      await scheduleAdminArticle(detail.id, iso);
      setActionStatus("예약 발행 시간을 저장했습니다.");
      setIsDirty(false);
    });
  };

  const handlePublish = async () => {
    if (!detail) return;
    if (detail.status === "published") {
      setActionError(null);
      setActionStatus("이미 발행된 글입니다. 수정사항은 [초안 저장]으로 반영하세요.");
      return;
    }
    await runAction(async () => {
      if (!lintUnsupported) {
        try {
          const lintResult = await getArticleContentLint(detail.id);
          setLintIssues(lintResult.issues);
          if (lintResult.issues.some((issue) => issue.severity === "ERROR")) {
            throw new Error(
              "Content lint ERROR가 있어 발행할 수 없습니다. Lint 결과를 확인하세요.",
            );
          }
        } catch (error) {
          if (isEndpointUnsupported(error)) {
            setLintUnsupported(true);
          } else {
            throw error;
          }
        }
      }

      await publishAdminArticle(detail.id);
      setActionStatus("즉시 발행했습니다. 매거진 화면으로 이동합니다.");
      setIsDirty(false);
      window.setTimeout(() => {
        window.location.hash = "#/magazines";
      }, 350);
    });
  };

  const handleUnpublish = async () => {
    if (!detail) return;
    await runAction(async () => {
      await unpublishAdminArticle(detail.id);
      setActionStatus("초안 상태로 되돌렸습니다.");
      setIsDirty(false);
    });
  };

  const handleArchive = async () => {
    if (!detail) return;
    await runAction(async () => {
      await archiveAdminArticle(detail.id);
      setActionStatus("아카이브 처리했습니다.");
      setIsDirty(false);
    });
  };

  const handleCreatePreviewLink = async () => {
    if (!detail) return;
    setActionLoading(true);
    setActionError(null);
    setActionStatus(null);
    try {
      const url = await createArticlePreviewLink(detail.slug);
      setPreviewLink(url);
      setActionStatus("프리뷰 링크를 생성했습니다.");
    } catch (error) {
      setActionError(toErrorText(error));
    } finally {
      setActionLoading(false);
    }
  };

  const handleOpenPreview = () => {
    if (!previewLink) return;
    window.open(previewLink, "_blank", "noopener,noreferrer");
  };

  const handleOpenMobilePreview = () => {
    if (!detail) return;
    const path = `/articles/${encodeURIComponent(detail.slug)}`;
    window.open(path, "_blank", "noopener,noreferrer");
  };

  const handleCopyPreview = async () => {
    if (!previewLink) return;
    try {
      if (!navigator.clipboard?.writeText) {
        setActionError("클립보드 복사를 지원하지 않는 환경입니다.");
        return;
      }
      await navigator.clipboard.writeText(previewLink);
      setActionStatus("프리뷰 링크를 복사했습니다.");
    } catch (error) {
      setActionError(toErrorText(error));
    }
  };

  const handleClearSchedule = async () => {
    if (!detail) return;
    await runAction(async () => {
      await clearAdminArticleSchedule(detail.id);
      setActionStatus("예약 발행을 해제하고 draft로 전환했습니다.");
      setIsDirty(false);
    });
  };

  const handleRunLint = async () => {
    if (!detail) return;
    setActionLoading(true);
    setActionError(null);
    try {
      const lintResult = await getArticleContentLint(detail.id);
      setLintIssues(lintResult.issues);
      setLintUnsupported(false);
      if (lintResult.issues.length === 0) {
        setActionStatus("Lint 결과: 이슈 없음");
      } else {
        setActionStatus(`Lint 결과: ${lintResult.issues.length}개 이슈`);
      }
    } catch (error) {
      if (isEndpointUnsupported(error)) {
        setLintUnsupported(true);
        setActionStatus("Content lint endpoint가 아직 없습니다.");
      } else {
        setActionError(toErrorText(error));
      }
    } finally {
      setActionLoading(false);
    }
  };

  const handleRebuildDerived = async () => {
    if (!detail) return;
    setActionLoading(true);
    setActionError(null);
    try {
      const result = await rebuildArticleDerived(detail.id, false);
      setRebuildUnsupported(false);
      setActionStatus(
        `Derived 갱신 완료 (updated=${String(result.updated)}, figures=${result.figuresCount})`,
      );
    } catch (error) {
      if (isEndpointUnsupported(error)) {
        setRebuildUnsupported(true);
        setActionStatus("Rebuild endpoint가 아직 없습니다.");
      } else {
        setActionError(toErrorText(error));
      }
    } finally {
      setActionLoading(false);
    }
  };

  const handleRollback = async () => {
    if (!detail) return;
    const revision = Number(revisionInput);
    if (!Number.isInteger(revision) || revision <= 0) {
      setActionError("롤백할 revision 번호를 입력하세요.");
      return;
    }

    await runAction(async () => {
      await rollbackArticle(detail.id, revision);
      setActionStatus(`Revision ${revision}으로 롤백했습니다.`);
      setIsDirty(false);
    });
  };

  return (
    <section className="admin-screen">
      <h2>아티클</h2>
      <p className="admin-muted">블록 리치 편집 · 저장 · 예약 발행 · 프리뷰 · 리비전 롤백</p>

      <form className="admin-filter-row" onSubmit={handleCreateDraft}>
        <label htmlFor="create-article-title">새 초안</label>
        <input
          id="create-article-title"
          value={createTitle}
          onChange={(event) => setCreateTitle(event.target.value)}
          placeholder="제목"
          aria-label="New draft title"
        />
        <input
          value={createSlug}
          onChange={(event) => setCreateSlug(event.target.value)}
          placeholder="슬러그 (선택사항)"
          aria-label="New draft slug"
        />
        <button type="submit" disabled={createLoading} aria-label="Create draft">
          {createLoading ? "생성 중..." : "초안 생성"}
        </button>
      </form>

      <form className="admin-filter-row" onSubmit={handleSearchSubmit}>
        <label htmlFor="articles-search">필터</label>
        <input
          id="articles-search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="title/slug 검색"
          aria-label="Filter articles by keyword"
        />
        <select
          value={status}
          onChange={(event) => {
            if (!confirmDiscardChanges()) return;
            setStatus(event.target.value as AdminArticleStatus | "all");
            setPage(1);
          }}
          aria-label="Filter articles by status"
        >
          {STATUS_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <button type="submit" aria-label="필터 적용">
          검색
        </button>
      </form>

      {listError ? <p className="admin-error">{listError}</p> : null}
      {unsupported ? <p className="admin-muted">backend에 articles admin endpoint가 아직 없습니다.</p> : null}
      {loadingList ? <p className="admin-muted">아티클 목록을 불러오는 중...</p> : null}
      {actionError ? <p className="admin-error">{actionError}</p> : null}
      {actionStatus ? <p className="admin-ok">{actionStatus}</p> : null}
      {isDirty ? <p className="admin-muted">저장되지 않은 변경사항이 있습니다.</p> : null}

      {!unsupported ? (
        <div className="admin-grid-two">
          <div className="admin-card">
            <h3>아티클 목록</h3>
            {!loadingList && items.length === 0 ? (
              <p className="admin-muted">조건에 맞는 글이 없습니다.</p>
            ) : null}

            <ul className="admin-list admin-list-selectable">
              {items.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    className={selectedItem?.id === item.id ? "is-active" : ""}
                    onClick={() => {
                      if (selectedId === item.id) return;
                      if (!confirmDiscardChanges()) return;
                      setSelectedId(item.id);
                    }}
                    aria-label={`Open article ${item.title}`}
                  >
                    <div>
                      <strong>{item.title}</strong>
                      <p>
                        {item.slug} · {item.status}
                      </p>
                    </div>
                    <span>{toKoreanDateTime(item.updatedAt)}</span>
                  </button>
                </li>
              ))}
            </ul>

            <div className="admin-pagination">
              <button
                type="button"
                onClick={() => {
                  if (!confirmDiscardChanges()) return;
                  setPage((prev) => Math.max(1, prev - 1));
                }}
                disabled={!pageInfo.hasPreviousPage}
                aria-label="Previous articles page"
              >
                이전
              </button>
              <span>
                {pageInfo.page} / {pageInfo.totalPages}
              </span>
              <button
                type="button"
                onClick={() => {
                  if (!confirmDiscardChanges()) return;
                  setPage((prev) => prev + 1);
                }}
                disabled={!pageInfo.hasNextPage}
                aria-label="Next articles page"
              >
                다음
              </button>
            </div>
          </div>

          <div className="admin-card">
            <h3>아티클 편집기</h3>
            {detailLoading ? <p className="admin-muted">상세 로딩 중...</p> : null}
            {detailError ? <p className="admin-error">{detailError}</p> : null}

            {!detailLoading && !detailError && !detail ? (
              <p className="admin-muted">좌측에서 글을 선택하세요.</p>
            ) : null}

            {detail ? (
              <div className="admin-editor-split">
                {/* ── Editor Pane (Left) ── */}
                <div className="admin-editor-pane">

                  {/* Header */}
                  <div className="admin-editor-header">
                    <div className="admin-editor-header-top">
                      <span className="admin-detail-badge" data-status={detail.status}>{detail.status}</span>
                      <span className="admin-muted" style={{ margin: 0, fontSize: 10 }}>ID: {detail.id}</span>
                    </div>
                    <h2 className="admin-editor-title">{detail.title || "제목 없음"}</h2>
                    <p className="admin-muted" style={{ margin: 0 }}>
                      슬러그: {detail.slug} · 발행일: {toKoreanDateTime(detail.publishedAt)} · 예약: {toKoreanDateTime(detail.scheduledAt)}
                    </p>
                  </div>

                  {/* Tabs */}
                  <div className="admin-tabs">
                    <button type="button" className={detailTab === "metadata" ? "is-active" : ""} onClick={() => setDetailTab("metadata")}>
                      <svg width="13" height="13" viewBox="0 0 13 13" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round"><rect x="1" y="1" width="11" height="11" rx="2" /><path d="M4 4h5M4 6.5h3" /></svg>
                      메타데이터
                    </button>
                    <button type="button" className={detailTab === "scenes" ? "is-active" : ""} onClick={() => setDetailTab("scenes")}>
                      <svg width="13" height="13" viewBox="0 0 13 13" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round"><rect x="1" y="2" width="11" height="9" rx="1.5" /><path d="M4 5.5h5M4 7.5h3" /></svg>
                      씬 편집
                    </button>
                    <button type="button" className={detailTab === "blocks" ? "is-active" : ""} onClick={() => setDetailTab("blocks")}>
                      <svg width="13" height="13" viewBox="0 0 13 13" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round"><rect x="1" y="1" width="5" height="5" rx="1" /><rect x="7" y="1" width="5" height="5" rx="1" /><rect x="1" y="7" width="11" height="5" rx="1" /></svg>
                      블록 편집
                    </button>
                    <button type="button" className={detailTab === "publish" ? "is-active" : ""} onClick={() => setDetailTab("publish")}>
                      <svg width="13" height="13" viewBox="0 0 13 13" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round"><path d="M6.5 1v8M3.5 6l3 3 3-3" /><path d="M1 10v1.5a.5.5 0 0 0 .5.5h10a.5.5 0 0 0 .5-.5V10" /></svg>
                      발행 · QA
                    </button>
                  </div>

                  {/* ── 메타데이터 탭 ── */}
                  {detailTab === "metadata" ? (
                    <div className="admin-editor-sections">
                      {/* 콘텐츠 정보 카드 */}
                      <div className="admin-editor-card">
                        <div className="admin-editor-card-header">
                          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round"><path d="M11 1H5a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2V3a2 2 0 0 0-2-2z" /><path d="M6 5h4M6 8h2" /></svg>
                          <span>콘텐츠 정보</span>
                        </div>
                        <div className="admin-editor-card-body">
                          <div className="admin-editor-field">
                            <label htmlFor="article-title">제목</label>
                            <input
                              id="article-title"
                              value={titleInput}
                              onChange={(event) => { setTitleInput(event.target.value); setIsDirty(true); }}
                              placeholder="아티클 제목을 입력하세요"
                            />
                          </div>
                          <div className="admin-editor-field">
                            <label htmlFor="article-dek">부제 (Dek)</label>
                            <textarea
                              id="article-dek"
                              value={dekInput}
                              onChange={(event) => { setDekInput(event.target.value); setIsDirty(true); }}
                              rows={3}
                              placeholder="부제목 또는 요약을 입력하세요"
                            />
                          </div>
                        </div>
                      </div>

                      {/* 저장 */}
                      <div className="admin-editor-actions">
                        <button type="button" className="admin-btn admin-btn-primary" onClick={() => void handleSave()} disabled={actionLoading}>
                          {isDirty ? "💾 초안 저장" : "✓ 저장됨"}
                        </button>
                      </div>
                    </div>
                  ) : null}

                  {/* ── 씬 편집 탭 ── */}
                  {detailTab === "scenes" ? (
                    <div className="admin-editor-sections">
                      <div className="admin-editor-card">
                        <div className="admin-editor-card-header">
                          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round"><rect x="1" y="2.5" width="14" height="11" rx="1.5" /><circle cx="5.5" cy="6.5" r="1.5" /><path d="M1 11l4-3.5 2.5 2L10 7.5l5 4" /></svg>
                          <span>배경 미디어 및 씬 관리</span>
                        </div>
                        <p className="admin-editor-card-desc">stickyScene 블록을 추가하고 순서를 변경할 수 있습니다. 각 씬은 배경 이미지와 텍스트로 구성됩니다.</p>
                        <div className="admin-editor-card-body">
                          <div className="admin-editor-toolbar">
                            <button type="button" className="admin-btn admin-btn-sm" onClick={handleAddScene}>+ 씬 추가</button>
                            <button type="button" className="admin-btn admin-btn-sm" onClick={() => handleMoveScene(-1)} disabled={!selectedIsScene || selectedScenePosition <= 0}>↑ 위로</button>
                            <button type="button" className="admin-btn admin-btn-sm" onClick={() => handleMoveScene(1)} disabled={!selectedIsScene || selectedScenePosition < 0 || selectedScenePosition >= sceneEntries.length - 1}>↓ 아래로</button>
                            <button type="button" className="admin-btn admin-btn-sm" onClick={handleDuplicateScene} disabled={!selectedIsScene}>복제</button>
                            <button type="button" className="admin-btn admin-btn-sm admin-btn-danger" onClick={handleDeleteScene} disabled={!selectedIsScene}>삭제</button>
                          </div>
                          <div className="admin-scene-transition-batch">
                            <label htmlFor="scene-transition-batch">전환 프리셋 (전체 씬)</label>
                            <select
                              id="scene-transition-batch"
                              value={sceneTransitionPreset}
                              onChange={(event) => setSceneTransitionPreset(event.target.value as SceneTransitionMode)}
                            >
                              {SCENE_TRANSITION_OPTIONS.map((option) => (
                                <option key={option.value} value={option.value}>
                                  {option.label}
                                </option>
                              ))}
                            </select>
                            <button type="button" className="admin-btn admin-btn-sm" onClick={handleApplySceneTransitionPreset}>
                              전체 씬에 적용
                            </button>
                            <p className="admin-muted">
                              `auto/smart`는 같은 이미지를 자동 연결하고, 긴 가로 사진 이동 속도는 매거진 화면 재생 패널의 `가로 팬`에서 조절합니다.
                            </p>
                          </div>

                          {sceneEntries.length === 0 ? (
                            <div className="admin-editor-empty">
                              <svg width="32" height="32" viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round" opacity="0.35">
                                <rect x="4" y="6" width="24" height="20" rx="3" />
                                <circle cx="12" cy="14" r="3" />
                                <path d="M4 22l7-6 5 4 4-3 8 5" />
                              </svg>
                              <p>아직 씬이 없습니다</p>
                              <span>위의 + 씬 추가 버튼으로 시작하세요</span>
                            </div>
                          ) : (
                            <ul className="admin-list admin-list-selectable">
                              {sceneEntries.map((entry, index) => (
                                <li key={`${entry.block.id}-${entry.blockIndex}`}>
                                  <button
                                    type="button"
                                    className={selectedBlockIndex === entry.blockIndex ? "is-active" : ""}
                                    onClick={() => setSelectedBlockIndex(entry.blockIndex)}
                                  >
                                    <div>
                                      <strong>
                                        {entry.block.indexLabel || toTwoDigitSceneLabel(index + 1)} · {entry.block.title || "제목 없는 씬"}
                                      </strong>
                                      <p>
                                        블록 #{entry.blockIndex + 1} · 에셋 {entry.block.assetId ? "설정됨" : "미설정"}
                                      </p>
                                    </div>
                                    <span>{entry.block.mediaUrl ? "✓" : "⚠"}</span>
                                  </button>
                                </li>
                              ))}
                            </ul>
                          )}
                          {sceneWarnings.length > 0 ? (
                            <ul className="admin-issues-list">
                              {sceneWarnings.map((warning, index) => (
                                <li key={`scene-warning-${index}`}>{warning}</li>
                              ))}
                            </ul>
                          ) : null}
                        </div>
                      </div>

                      {/* 씬 편집 패널 */}
                      {selectedIsScene && selectedBlock ? (
                        <div className="admin-editor-card">
                          <div className="admin-editor-card-header">
                            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round"><path d="M12 1l3 3-9 9H3v-3z" /><path d="M10 3l3 3" /></svg>
                            <span>씬 상세 편집</span>
                          </div>
                          <div className="admin-editor-card-body">
                            <BlockEditorPanel
                              block={selectedBlock}
                              blockIndex={selectedBlockIndex}
                              issues={selectedBlockIssues}
                              onChange={handleUpdateCurrentBlock}
                            />
                          </div>
                        </div>
                      ) : null}
                    </div>
                  ) : null}

                  {/* ── 블록 편집 탭 ── */}
                  {detailTab === "blocks" ? (
                    <div className="admin-editor-sections">
                      <div className="admin-editor-card">
                        <div className="admin-editor-card-header">
                          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round"><rect x="1" y="1" width="6" height="6" rx="1" /><rect x="9" y="1" width="6" height="6" rx="1" /><rect x="1" y="9" width="14" height="6" rx="1" /></svg>
                          <span>콘텐츠 블록</span>
                        </div>
                        <div className="admin-editor-card-body">
                          <div className="admin-editor-toolbar">
                            <select
                              value={addBlockType}
                              onChange={(event) => setAddBlockType(event.target.value as SupportedBlockType)}
                              aria-label="블록 유형 선택"
                            >
                              {SUPPORTED_BLOCK_TYPES.map((option) => (
                                <option key={option.type} value={option.type}>{option.label}</option>
                              ))}
                            </select>
                            <button type="button" className="admin-btn admin-btn-sm" onClick={handleAddBlock}>추가</button>
                            <button type="button" className="admin-btn admin-btn-sm" onClick={() => handleMoveBlock(-1)} disabled={!selectedBlock || selectedBlockIndex <= 0}>↑</button>
                            <button type="button" className="admin-btn admin-btn-sm" onClick={() => handleMoveBlock(1)} disabled={!selectedBlock || selectedBlockIndex >= blocksDraft.length - 1}>↓</button>
                            <button type="button" className="admin-btn admin-btn-sm" onClick={handleDuplicateBlock} disabled={!selectedBlock}>복제</button>
                            <button type="button" className="admin-btn admin-btn-sm admin-btn-danger" onClick={handleDeleteBlock} disabled={!selectedBlock}>삭제</button>
                            <button type="button" className="admin-btn admin-btn-sm" onClick={() => void handleExportBlocks()}>내보내기</button>
                            <button type="button" className="admin-btn admin-btn-sm" onClick={() => setShowImportEditor((prev) => !prev)}>
                              {showImportEditor ? "닫기" : "가져오기"}
                            </button>
                          </div>

                          {showImportEditor ? (
                            <div className="admin-editor-import">
                              <label htmlFor="blocks-import-json">블록 JSON 가져오기</label>
                              <textarea
                                id="blocks-import-json"
                                value={importJsonText}
                                onChange={(event) => setImportJsonText(event.target.value)}
                                rows={6}
                                placeholder='[{"type": "paragraph", "text": "..."}]'
                              />
                              <button type="button" className="admin-btn admin-btn-sm" onClick={handleImportBlocks}>적용</button>
                            </div>
                          ) : null}

                          <div className="admin-block-editor-layout">
                            <aside className="admin-block-list">
                              {blocksDraft.length === 0 ? (
                                <div className="admin-editor-empty">
                                  <p>블록이 없습니다</p>
                                  <span>위의 추가 버튼으로 블록을 추가하세요</span>
                                </div>
                              ) : (
                                <ul className="admin-list admin-list-selectable">
                                  {blocksDraft.map((block, index) => {
                                    const type = getBlockType(block);
                                    const hasIssue = blockValidation.issues.some((issue) => issue.index === index);
                                    return (
                                      <li key={`block-${index}`}>
                                        <button
                                          type="button"
                                          className={selectedBlockIndex === index ? "is-active" : ""}
                                          onClick={() => setSelectedBlockIndex(index)}
                                        >
                                          <div>
                                            <strong>#{index + 1} · {type}</strong>
                                            <p>{blockTitle(block)}</p>
                                          </div>
                                          <span>{hasIssue ? "⚠" : "✓"}</span>
                                        </button>
                                      </li>
                                    );
                                  })}
                                </ul>
                              )}
                            </aside>

                            <div className="admin-block-editor-panel">
                              <BlockEditorPanel
                                block={selectedBlock}
                                blockIndex={selectedBlockIndex}
                                issues={selectedBlockIssues}
                                onChange={handleUpdateCurrentBlock}
                              />
                            </div>
                          </div>

                          {blockValidation.ok ? null : (
                            <p className="admin-error">
                              블록 검증 문제 {blockValidation.issues.length}개 — 저장 전 수정이 필요합니다
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="admin-editor-actions">
                        <button type="button" className="admin-btn admin-btn-primary" onClick={() => void handleSave()} disabled={actionLoading}>
                          💾 블록 저장
                        </button>
                      </div>
                    </div>
                  ) : null}

                  {/* ── 발행 · QA 탭 ── */}
                  {detailTab === "publish" ? (
                    <div className="admin-editor-sections">
                      {/* 발행 액션 카드 */}
                      <div className="admin-editor-card">
                        <div className="admin-editor-card-header">
                          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round"><path d="M8 1v10M4 7l4 4 4-4" /><path d="M1 12v2a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-2" /></svg>
                          <span>발행 관리</span>
                        </div>
                        <div className="admin-editor-card-body">
                          <div className="admin-editor-toolbar">
                            <button type="button" className="admin-btn admin-btn-sm" onClick={() => void handleSave()} disabled={actionLoading}>초안 저장</button>
                            <button
                              type="button"
                              className="admin-btn admin-btn-sm admin-btn-primary"
                              onClick={() => void handlePublish()}
                              disabled={actionLoading || detail.status === "published"}
                            >
                              {detail.status === "published" ? "이미 발행됨" : "발행"}
                            </button>
                            <button type="button" className="admin-btn admin-btn-sm" onClick={() => void handleUnpublish()} disabled={actionLoading}>발행 취소</button>
                            <button type="button" className="admin-btn admin-btn-sm" onClick={() => void handleArchive()} disabled={actionLoading}>보관</button>
                          </div>

                          <div className="admin-editor-field" style={{ marginTop: 12 }}>
                            <label htmlFor="schedule-at-publish">예약 발행 시간</label>
                            <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                              <input
                                id="schedule-at-publish"
                                type="datetime-local"
                                value={scheduleInput}
                                onChange={(event) => setScheduleInput(event.target.value)}
                              />
                              <button type="button" className="admin-btn admin-btn-sm" onClick={() => void handleSchedule()} disabled={actionLoading || !scheduleInput}>예약</button>
                              <button type="button" className="admin-btn admin-btn-sm" onClick={() => void handleClearSchedule()} disabled={actionLoading}>예약 취소</button>
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* QA 도구 카드 */}
                      <div className="admin-editor-card">
                        <div className="admin-editor-card-header">
                          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round"><circle cx="8" cy="8" r="6.5" /><path d="M6 6a2 2 0 0 1 4 0c0 1.5-2 2-2 3.5M8 12h.01" /></svg>
                          <span>QA 도구</span>
                        </div>
                        <div className="admin-editor-card-body">
                          <div className="admin-editor-toolbar">
                            <button type="button" className="admin-btn admin-btn-sm" onClick={() => void handleCreatePreviewLink()} disabled={actionLoading}>프리뷰 링크 생성</button>
                            <button type="button" className="admin-btn admin-btn-sm" onClick={handleOpenMobilePreview} disabled={actionLoading}>모바일 프리뷰</button>
                            <button type="button" className="admin-btn admin-btn-sm" onClick={() => void handleRunLint()} disabled={actionLoading}>콘텐츠 검사</button>
                            <button type="button" className="admin-btn admin-btn-sm" onClick={() => void handleRebuildDerived()} disabled={actionLoading}>파생 데이터 재빌드</button>
                          </div>

                          {previewLink ? (
                            <div className="admin-editor-preview-link">
                              <input value={previewLink} readOnly aria-label="프리뷰 URL" />
                              <div style={{ display: "flex", gap: 6 }}>
                                <button type="button" className="admin-btn admin-btn-sm" onClick={handleOpenPreview}>열기</button>
                                <button type="button" className="admin-btn admin-btn-sm" onClick={() => void handleCopyPreview()}>복사</button>
                              </div>
                            </div>
                          ) : null}

                          {lintUnsupported ? <p className="admin-muted">콘텐츠 검사 API가 아직 구현되지 않았습니다.</p> : null}
                          {rebuildUnsupported ? <p className="admin-muted">파생 데이터 재빌드 API가 아직 구현되지 않았습니다.</p> : null}

                          {lintIssues.length > 0 ? (
                            <div className="admin-lint-box">
                              <h4>검사 결과</h4>
                              <ul className="admin-list">
                                {lintIssues.map((issue, index) => (
                                  <li key={`${issue.code}-${index}`}>
                                    <div>
                                      <strong>{issue.severity} · {issue.code}</strong>
                                      <p>{issue.message}</p>
                                    </div>
                                    <span>{typeof issue.order === "number" ? `블록 #${issue.order + 1}` : "-"}</span>
                                  </li>
                                ))}
                              </ul>
                            </div>
                          ) : null}
                        </div>
                      </div>

                      {/* 리비전 카드 */}
                      <div className="admin-editor-card">
                        <div className="admin-editor-card-header">
                          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round"><circle cx="8" cy="8" r="6.5" /><path d="M8 4v4l2.5 2.5" /></svg>
                          <span>리비전 기록</span>
                        </div>
                        <div className="admin-editor-card-body">
                          <div className="admin-editor-field">
                            <label htmlFor="rollback-revision">롤백 대상 리비전</label>
                            <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                              <input
                                id="rollback-revision"
                                value={revisionInput}
                                onChange={(event) => setRevisionInput(event.target.value)}
                                placeholder="리비전 번호"
                              />
                              <button type="button" className="admin-btn admin-btn-sm admin-btn-danger" onClick={() => void handleRollback()} disabled={actionLoading}>롤백</button>
                            </div>
                          </div>

                          {revisions.length === 0 ? (
                            <p className="admin-muted">리비전 기록이 없습니다.</p>
                          ) : (
                            <ul className="admin-list">
                              {revisions.map((item) => (
                                <li key={item.id}>
                                  <div>
                                    <strong>r{item.revision}</strong>
                                    <p>{item.reason ?? "업데이트"}</p>
                                  </div>
                                  <span>{toKoreanDateTime(item.createdAt)}</span>
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                      </div>
                    </div>
                  ) : null}

                  {/* 상태 메시지 */}
                  {actionError ? <p className="admin-error">{actionError}</p> : null}
                  {actionStatus ? <p className="admin-ok">{actionStatus}</p> : null}
                </div>

                {/* ── Preview Pane (Right) ── */}
                <aside className="admin-preview-pane">
                  <div className="admin-preview-pane-header">
                    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round">
                      <rect x="3" y="0.5" width="8" height="13" rx="2" />
                      <path d="M5.5 12h3" />
                    </svg>
                    <span>리더 프리뷰</span>
                    <span className="admin-muted" style={{ fontSize: 10, marginLeft: "auto" }}>실제 화면과 동일</span>
                  </div>
                  <div className="admin-preview-pane-device">
                    <iframe
                      key={`preview-${detail.slug}`}
                      src={`/articles/${encodeURIComponent(detail.slug)}`}
                      title="아티클 프리뷰"
                      sandbox="allow-same-origin allow-scripts"
                    />
                  </div>
                </aside>
              </div>
            ) : null}
          </div>
        </div>
      ) : null}
    </section>
  );
}
