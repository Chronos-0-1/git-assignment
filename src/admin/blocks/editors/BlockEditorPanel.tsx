import { useEffect, useMemo, useState } from "react";
import type { BlockValidationIssue, EditableBlock, KnownBlock } from "../registry";
import { getBlockType } from "../registry";
import { ADMIN_API_BASE_URL, listAdminAssets, uploadAdminAsset } from "../../adminApiClient";
import type { AdminAssetItem } from "../../types";
import { resolveRenderableAssetUrl } from "../../../lib/assetUrl";
import { toErrorText } from "../../utils";

interface BlockEditorPanelProps {
  block: EditableBlock | null;
  blockIndex: number;
  issues: BlockValidationIssue[];
  onChange: (nextBlock: EditableBlock) => void;
}

interface EditorProps<T extends KnownBlock> {
  block: T;
  issues: BlockValidationIssue[];
  onChange: (nextBlock: T) => void;
}

function renderIssueText(issue: BlockValidationIssue) {
  const pathLabel = issue.path ? ` (${issue.path})` : "";
  return `${issue.message}${pathLabel}`;
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function ParagraphEditor({ block, issues, onChange }: EditorProps<Extract<KnownBlock, { type: "paragraph" }>>) {
  return (
    <div className="admin-block-editor-fields">
      <label htmlFor="block-paragraph-text">Text</label>
      <textarea
        id="block-paragraph-text"
        value={block.text}
        onChange={(event) => onChange({ ...block, text: event.target.value })}
        rows={8}
      />
      {issues.length > 0 ? (
        <ul className="admin-issues-list">
          {issues.map((issue, index) => (
            <li key={`${issue.code}-${index}`}>{renderIssueText(issue)}</li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

function HeadingEditor({ block, issues, onChange }: EditorProps<Extract<KnownBlock, { type: "heading" }>>) {
  return (
    <div className="admin-block-editor-fields">
      <label htmlFor="block-heading-level">Level</label>
      <select
        id="block-heading-level"
        value={block.level}
        onChange={(event) => onChange({ ...block, level: Number(event.target.value) })}
      >
        <option value={1}>H1</option>
        <option value={2}>H2</option>
        <option value={3}>H3</option>
        <option value={4}>H4</option>
        <option value={5}>H5</option>
        <option value={6}>H6</option>
      </select>

      <label htmlFor="block-heading-text">Text</label>
      <input
        id="block-heading-text"
        value={block.text}
        onChange={(event) => onChange({ ...block, text: event.target.value })}
      />
      {issues.length > 0 ? (
        <ul className="admin-issues-list">
          {issues.map((issue, index) => (
            <li key={`${issue.code}-${index}`}>{renderIssueText(issue)}</li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

function FigureEditor({ block, issues, onChange }: EditorProps<Extract<KnownBlock, { type: "figure" }>>) {
  return (
    <div className="admin-block-editor-fields">
      <label htmlFor="block-figure-url">Image URL</label>
      <input
        id="block-figure-url"
        value={block.figure.url}
        onChange={(event) =>
          onChange({
            ...block,
            figure: { ...block.figure, url: event.target.value },
          })
        }
      />

      <label htmlFor="block-figure-alt">Alt</label>
      <input
        id="block-figure-alt"
        value={block.figure.alt}
        onChange={(event) =>
          onChange({
            ...block,
            figure: { ...block.figure, alt: event.target.value },
          })
        }
      />

      <label htmlFor="block-figure-caption">Caption</label>
      <input
        id="block-figure-caption"
        value={block.figure.caption ?? ""}
        onChange={(event) =>
          onChange({
            ...block,
            figure: { ...block.figure, caption: event.target.value },
          })
        }
      />

      <label htmlFor="block-figure-credit">Credit</label>
      <input
        id="block-figure-credit"
        value={block.figure.credit ?? ""}
        onChange={(event) =>
          onChange({
            ...block,
            figure: { ...block.figure, credit: event.target.value },
          })
        }
      />
      {issues.length > 0 ? (
        <ul className="admin-issues-list">
          {issues.map((issue, index) => (
            <li key={`${issue.code}-${index}`}>{renderIssueText(issue)}</li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

function PullQuoteEditor({ block, issues, onChange }: EditorProps<Extract<KnownBlock, { type: "pullQuote" }>>) {
  return (
    <div className="admin-block-editor-fields">
      <label htmlFor="block-pull-quote">Quote</label>
      <textarea
        id="block-pull-quote"
        value={block.quote}
        onChange={(event) => onChange({ ...block, quote: event.target.value })}
        rows={5}
      />

      <label htmlFor="block-pull-attribution">Attribution</label>
      <input
        id="block-pull-attribution"
        value={block.attribution ?? ""}
        onChange={(event) => onChange({ ...block, attribution: event.target.value })}
      />
      {issues.length > 0 ? (
        <ul className="admin-issues-list">
          {issues.map((issue, index) => (
            <li key={`${issue.code}-${index}`}>{renderIssueText(issue)}</li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

function NoteEditor({ block, issues, onChange }: EditorProps<Extract<KnownBlock, { type: "note" }>>) {
  return (
    <div className="admin-block-editor-fields">
      <label htmlFor="block-note-tone">Tone</label>
      <select
        id="block-note-tone"
        value={block.tone ?? ""}
        onChange={(event) =>
          onChange({
            ...block,
            tone: event.target.value
              ? (event.target.value as "info" | "warning" | "success")
              : undefined,
          })
        }
      >
        <option value="">(none)</option>
        <option value="info">info</option>
        <option value="warning">warning</option>
        <option value="success">success</option>
      </select>

      <label htmlFor="block-note-text">Text</label>
      <textarea
        id="block-note-text"
        value={block.text}
        onChange={(event) => onChange({ ...block, text: event.target.value })}
        rows={6}
      />
      {issues.length > 0 ? (
        <ul className="admin-issues-list">
          {issues.map((issue, index) => (
            <li key={`${issue.code}-${index}`}>{renderIssueText(issue)}</li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

function ThreeEmbedEditor({ block, issues, onChange }: EditorProps<Extract<KnownBlock, { type: "threeEmbed" }>>) {
  return (
    <div className="admin-block-editor-fields">
      <label htmlFor="block-embed-provider">Provider</label>
      <input
        id="block-embed-provider"
        value={block.provider}
        onChange={(event) => onChange({ ...block, provider: event.target.value })}
      />

      <label htmlFor="block-embed-id">Embed ID</label>
      <input
        id="block-embed-id"
        value={block.embedId}
        onChange={(event) => onChange({ ...block, embedId: event.target.value })}
      />

      <label htmlFor="block-embed-url">URL</label>
      <input
        id="block-embed-url"
        value={block.url ?? ""}
        onChange={(event) => onChange({ ...block, url: event.target.value })}
      />

      <label htmlFor="block-embed-title">Title</label>
      <input
        id="block-embed-title"
        value={block.title ?? ""}
        onChange={(event) => onChange({ ...block, title: event.target.value })}
      />
      {issues.length > 0 ? (
        <ul className="admin-issues-list">
          {issues.map((issue, index) => (
            <li key={`${issue.code}-${index}`}>{renderIssueText(issue)}</li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

function inferMediaTypeFromAsset(asset: AdminAssetItem): "image" | "video" {
  if (asset.mimeType?.toLowerCase().startsWith("video/")) {
    return "video";
  }
  return "image";
}

function StickySceneEditor({
  block,
  issues,
  onChange,
}: EditorProps<Extract<KnownBlock, { type: "stickyScene" }>>) {
  const [pickerOpen, setPickerOpen] = useState(false);
  const [assetQuery, setAssetQuery] = useState("");
  const [assetPage, setAssetPage] = useState(1);
  const [assets, setAssets] = useState<AdminAssetItem[]>([]);
  const [assetsLoading, setAssetsLoading] = useState(false);
  const [assetsError, setAssetsError] = useState<string | null>(null);
  const [hasAssetNextPage, setHasAssetNextPage] = useState(false);
  const [hasAssetPreviousPage, setHasAssetPreviousPage] = useState(false);

  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploadAlt, setUploadAlt] = useState("");
  const [uploadCaption, setUploadCaption] = useState("");
  const [uploadCredit, setUploadCredit] = useState("");
  const [uploadLoading, setUploadLoading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const captionInputs = useMemo(
    () => Array.from({ length: 4 }, (_, index) => block.captionLines[index] ?? ""),
    [block.captionLines],
  );

  useEffect(() => {
    if (!pickerOpen) {
      return;
    }
    let cancelled = false;
    setAssetsLoading(true);
    setAssetsError(null);
    void listAdminAssets({
      q: assetQuery.trim() || undefined,
      page: assetPage,
      pageSize: 12,
    })
      .then((response) => {
        if (cancelled) return;
        setAssets(response.items);
        setHasAssetNextPage(response.pageInfo.hasNextPage);
        setHasAssetPreviousPage(response.pageInfo.hasPreviousPage);
      })
      .catch((error) => {
        if (cancelled) return;
        setAssets([]);
        setHasAssetNextPage(false);
        setHasAssetPreviousPage(false);
        setAssetsError(toErrorText(error));
      })
      .finally(() => {
        if (cancelled) return;
        setAssetsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [assetPage, assetQuery, pickerOpen]);

  const applyScenePatch = (
    patch: Partial<Extract<KnownBlock, { type: "stickyScene" }>>,
  ) => {
    onChange({
      ...block,
      ...patch,
    });
  };

  const applyCaption = (lineIndex: number, value: string) => {
    const nextDraft = [...captionInputs];
    nextDraft[lineIndex] = value;
    const captionLines = nextDraft
      .map((line) => line.trim())
      .filter((line) => line.length > 0)
      .slice(0, 4);
    applyScenePatch({ captionLines });
  };

  const toPanX = (value: number) => clamp(value, 0, 500);
  const toPanDuration = (value: number) => Math.round(clamp(value, 400, 12000));
  const toSwipeDistance = (value: number) => Math.round(clamp(value, 40, 260));
  const toGroupId = (value: string) => {
    const normalized = value.trim().slice(0, 40);
    return normalized.length > 0 ? normalized : undefined;
  };

  const selectAsset = (asset: AdminAssetItem) => {
    applyScenePatch({
      assetId: asset.id,
      mediaUrl: resolveRenderableAssetUrl(asset.url, ADMIN_API_BASE_URL),
      mediaAlt: asset.alt,
      mediaType: inferMediaTypeFromAsset(asset),
    });
    setPickerOpen(false);
  };

  const handleUpload = async () => {
    if (!uploadFile) {
      setUploadError("업로드할 파일을 선택하세요.");
      return;
    }
    const alt = uploadAlt.trim() || block.title.trim();
    if (!alt) {
      setUploadError("대체 텍스트(alt)를 입력하세요.");
      return;
    }

    setUploadLoading(true);
    setUploadError(null);
    try {
      const asset = await uploadAdminAsset({
        file: uploadFile,
        alt,
        caption: uploadCaption.trim() || undefined,
        credit: uploadCredit.trim() || undefined,
      });
      selectAsset(asset);
      setUploadFile(null);
      setUploadAlt(asset.alt);
      setUploadCaption(asset.caption ?? "");
      setUploadCredit(asset.credit ?? "");
      setAssetPage(1);
      setAssetQuery("");
    } catch (error) {
      setUploadError(toErrorText(error));
    } finally {
      setUploadLoading(false);
    }
  };

  return (
    <div className="admin-block-editor-fields">
      <label htmlFor="block-scene-index">Index Label</label>
      <input
        id="block-scene-index"
        value={block.indexLabel}
        onChange={(event) => applyScenePatch({ indexLabel: event.target.value })}
        placeholder="01"
      />

      <label htmlFor="block-scene-id">Scene ID</label>
      <input
        id="block-scene-id"
        value={block.id}
        onChange={(event) => applyScenePatch({ id: event.target.value })}
        placeholder="scene-id"
      />

      <label htmlFor="block-scene-title">Title</label>
      <input
        id="block-scene-title"
        value={block.title}
        onChange={(event) => applyScenePatch({ title: event.target.value })}
        placeholder="Scene title"
      />

      <label htmlFor="block-scene-asset-id">Asset ID</label>
      <input
        id="block-scene-asset-id"
        value={block.assetId}
        onChange={(event) => applyScenePatch({ assetId: event.target.value.trim() })}
        placeholder="asset_..."
      />

      <label htmlFor="block-scene-media-url">Media URL</label>
      <input
        id="block-scene-media-url"
        value={block.mediaUrl ?? ""}
        onChange={(event) => {
          const nextValue = event.target.value.trim();
          applyScenePatch({ mediaUrl: nextValue ? nextValue : undefined });
        }}
        placeholder="https://..."
      />

      <label htmlFor="block-scene-media-alt">Media Alt</label>
      <input
        id="block-scene-media-alt"
        value={block.mediaAlt ?? ""}
        onChange={(event) => {
          const nextValue = event.target.value.trim();
          applyScenePatch({ mediaAlt: nextValue ? nextValue : undefined });
        }}
        placeholder="배경 설명"
      />

      <label htmlFor="block-scene-media-type">Media Type</label>
      <select
        id="block-scene-media-type"
        value={block.mediaType ?? ""}
        onChange={(event) =>
          applyScenePatch({
            mediaType: event.target.value
              ? (event.target.value as "image" | "video")
              : undefined,
          })
        }
      >
        <option value="">(auto)</option>
        <option value="image">image</option>
        <option value="video">video</option>
      </select>

      <div className="admin-filter-row">
        <button
          type="button"
          onClick={() => {
            setPickerOpen((prev) => !prev);
            if (!pickerOpen) {
              setAssetPage(1);
            }
          }}
        >
          {pickerOpen ? "Close Asset Picker" : "Open Asset Picker"}
        </button>
      </div>

      {pickerOpen ? (
        <div className="admin-scene-asset-picker">
          <div className="admin-filter-row">
            <input
              value={assetQuery}
              onChange={(event) => {
                setAssetQuery(event.target.value);
                setAssetPage(1);
              }}
              placeholder="alt/caption 검색"
              aria-label="Search assets"
            />
          </div>
          {assetsError ? <p className="admin-error">{assetsError}</p> : null}
          {assetsLoading ? <p className="admin-muted">Assets loading...</p> : null}
          {!assetsLoading && assets.length === 0 ? (
            <p className="admin-muted">조회된 에셋이 없습니다.</p>
          ) : null}
          {!assetsLoading && assets.length > 0 ? (
            <ul className="admin-scene-asset-list">
              {assets.map((asset) => (
                <li key={asset.id}>
                  <button type="button" onClick={() => selectAsset(asset)}>
                    {asset.mimeType?.toLowerCase().startsWith("video/") ? (
                      <video
                        src={resolveRenderableAssetUrl(asset.url, ADMIN_API_BASE_URL)}
                        muted
                        playsInline
                        preload="metadata"
                      />
                    ) : (
                      <img
                        src={resolveRenderableAssetUrl(asset.url, ADMIN_API_BASE_URL)}
                        alt={asset.alt}
                        loading="lazy"
                      />
                    )}
                    <div>
                      <strong>{asset.alt}</strong>
                      <p>{asset.id}</p>
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
          <div className="admin-pagination">
            <button
              type="button"
              onClick={() => setAssetPage((prev) => Math.max(1, prev - 1))}
              disabled={!hasAssetPreviousPage}
            >
              Prev
            </button>
            <span>page {assetPage}</span>
            <button
              type="button"
              onClick={() => setAssetPage((prev) => prev + 1)}
              disabled={!hasAssetNextPage}
            >
              Next
            </button>
          </div>
          <div className="admin-scene-upload">
            <label htmlFor="scene-upload-file">Upload</label>
            <input
              id="scene-upload-file"
              type="file"
              accept="image/*,video/*"
              onChange={(event) => {
                const file = event.target.files?.[0] ?? null;
                setUploadFile(file);
                setUploadError(null);
              }}
            />
            <input
              value={uploadAlt}
              onChange={(event) => setUploadAlt(event.target.value)}
              placeholder="alt (required)"
              aria-label="Upload alt"
            />
            <input
              value={uploadCaption}
              onChange={(event) => setUploadCaption(event.target.value)}
              placeholder="caption (optional)"
              aria-label="Upload caption"
            />
            <input
              value={uploadCredit}
              onChange={(event) => setUploadCredit(event.target.value)}
              placeholder="credit (optional)"
              aria-label="Upload credit"
            />
            <button
              type="button"
              onClick={() => {
                void handleUpload();
              }}
              disabled={uploadLoading}
            >
              {uploadLoading ? "Uploading..." : "Upload & Select"}
            </button>
            {uploadError ? <p className="admin-error">{uploadError}</p> : null}
          </div>
        </div>
      ) : null}

      <label htmlFor="block-scene-scrim">Scrim</label>
      <select
        id="block-scene-scrim"
        value={block.options?.scrim ?? ""}
        onChange={(event) =>
          applyScenePatch({
            options: {
              ...block.options,
              scrim: event.target.value
                ? (event.target.value as "weak" | "medium" | "strong")
                : undefined,
            },
          })
        }
      >
        <option value="">(default)</option>
        <option value="weak">weak</option>
        <option value="medium">medium</option>
        <option value="strong">strong</option>
      </select>

      <label htmlFor="block-scene-align">Text Align</label>
      <select
        id="block-scene-align"
        value={block.options?.align ?? ""}
        onChange={(event) =>
          applyScenePatch({
            options: {
              ...block.options,
              align: event.target.value
                ? (event.target.value as "left" | "center")
                : undefined,
            },
          })
        }
      >
        <option value="">(default)</option>
        <option value="left">left</option>
        <option value="center">center</option>
      </select>

      <label htmlFor="block-scene-tone">Tone</label>
      <select
        id="block-scene-tone"
        value={block.options?.tone ?? ""}
        onChange={(event) =>
          applyScenePatch({
            options: {
              ...block.options,
              tone: event.target.value
                ? (event.target.value as "neutral" | "film")
                : undefined,
            },
          })
        }
      >
        <option value="">(default)</option>
        <option value="neutral">neutral</option>
        <option value="film">film</option>
      </select>

      <label htmlFor="block-scene-transition">전환 애니메이션</label>
      <select
        id="block-scene-transition"
        value={block.options?.transition ?? "auto"}
        onChange={(event) =>
          applyScenePatch({
            options: {
              ...block.options,
              transition: event.target.value as
                | "auto"
                | "smart"
                | "zoom"
                | "slide"
                | "crossfade",
            },
          })
        }
      >
        <option value="auto">auto (같은 이미지면 smart 자동 연동)</option>
        <option value="smart">smart (같은 이미지 연결 강조)</option>
        <option value="zoom">zoom</option>
        <option value="slide">slide</option>
        <option value="crossfade">crossfade</option>
      </select>
      <p className="admin-muted">
        같은 이미지끼리 자연스럽게 이어지게 하려면 `auto` 또는 `smart`를 사용하세요.
      </p>

      <label htmlFor="block-scene-trigger-mode">전환 트리거</label>
      <select
        id="block-scene-trigger-mode"
        value={block.options?.triggerMode ?? "scroll"}
        onChange={(event) =>
          applyScenePatch({
            options: {
              ...block.options,
              triggerMode: event.target.value as "scroll" | "touch",
            },
          })
        }
      >
        <option value="scroll">scroll (스크롤 진행)</option>
        <option value="touch">touch (터치/스와이프 진행)</option>
      </select>

      {block.options?.triggerMode === "touch" ? (
        <>
          <label htmlFor="block-scene-touch-swipe-distance">터치 이동 거리(px)</label>
          <input
            id="block-scene-touch-swipe-distance"
            type="number"
            min={40}
            max={260}
            step={5}
            value={block.options?.touchSwipeDistance ?? 120}
            onChange={(event) =>
              applyScenePatch({
                options: {
                  ...block.options,
                  touchSwipeDistance: toSwipeDistance(Number(event.target.value)),
                },
              })
            }
          />
        </>
      ) : null}

      <label htmlFor="block-scene-smart-link-mode">같은 이미지 연동 기준</label>
      <select
        id="block-scene-smart-link-mode"
        value={block.options?.smartLinkMode ?? "auto"}
        onChange={(event) =>
          applyScenePatch({
            options: {
              ...block.options,
              smartLinkMode: event.target.value as "auto" | "manual",
            },
          })
        }
      >
        <option value="auto">auto (asset/path 자동 연동)</option>
        <option value="manual">manual (그룹 ID 수동 연동)</option>
      </select>

      <label htmlFor="block-scene-smart-group-id">Smart 그룹 ID (선택)</label>
      <input
        id="block-scene-smart-group-id"
        value={block.options?.smartGroupId ?? ""}
        onChange={(event) =>
          applyScenePatch({
            options: {
              ...block.options,
              smartGroupId: toGroupId(event.target.value),
            },
          })
        }
        placeholder="ex) hero-wide-1"
      />
      <p className="admin-muted">
        manual 모드에서는 같은 그룹 ID끼리 Smart Animate가 연결됩니다.
      </p>

      <label htmlFor="block-scene-pan-x-start">팬 X 시작</label>
      <input
        id="block-scene-pan-x-start"
        type="number"
        min={0}
        max={500}
        step={10}
        value={block.options?.panXStart ?? 0}
        onChange={(event) =>
          applyScenePatch({
            options: {
              ...block.options,
              panXStart: toPanX(Number(event.target.value)),
            },
          })
        }
      />

      <label htmlFor="block-scene-pan-x-end">팬 X 종료</label>
      <input
        id="block-scene-pan-x-end"
        type="number"
        min={0}
        max={500}
        step={10}
        value={block.options?.panXEnd ?? 500}
        onChange={(event) =>
          applyScenePatch({
            options: {
              ...block.options,
              panXEnd: toPanX(Number(event.target.value)),
            },
          })
        }
      />

      <label htmlFor="block-scene-pan-direction">팬 방향</label>
      <select
        id="block-scene-pan-direction"
        value={block.options?.panDirection ?? "auto"}
        onChange={(event) =>
          applyScenePatch({
            options: {
              ...block.options,
              panDirection: event.target.value as
                | "auto"
                | "forward"
                | "reverse"
                | "alternate",
            },
          })
        }
      >
        <option value="auto">auto (2개=분할 정방향, 3개+=왕복)</option>
        <option value="forward">forward (분할 정방향)</option>
        <option value="reverse">reverse (분할 역방향)</option>
        <option value="alternate">alternate (씬마다 왕복)</option>
      </select>

      <label htmlFor="block-scene-pan-duration">팬 시간 (ms)</label>
      <input
        id="block-scene-pan-duration"
        type="number"
        min={400}
        max={12000}
        step={100}
        value={block.options?.panDurationMs ?? 3200}
        onChange={(event) =>
          applyScenePatch({
            options: {
              ...block.options,
              panDurationMs: toPanDuration(Number(event.target.value)),
            },
          })
        }
      />
      <p className="admin-muted">
        예: x 0→500, 씬 2개면 `0→250 / 250→500`, 씬 3개 이상 auto면 씬마다 방향이 번갈아 적용됩니다.
      </p>

      <fieldset className="admin-scene-caption-grid">
        <legend>Caption lines (max 4)</legend>
        {captionInputs.map((line, index) => (
          <input
            key={`scene-caption-line-${index + 1}`}
            value={line}
            onChange={(event) => applyCaption(index, event.target.value)}
            placeholder={`Line ${index + 1}`}
          />
        ))}
      </fieldset>

      {block.mediaUrl ? (
        <div className="admin-scene-preview">
          {block.mediaType === "video" ? (
            <video
              src={resolveRenderableAssetUrl(block.mediaUrl, ADMIN_API_BASE_URL)}
              controls
              muted
              playsInline
            />
          ) : (
            <img
              src={resolveRenderableAssetUrl(block.mediaUrl, ADMIN_API_BASE_URL)}
              alt={block.mediaAlt ?? block.title}
              loading="lazy"
            />
          )}
        </div>
      ) : (
        <p className="admin-muted">미디어를 선택하세요. (assetId + mediaUrl 필요)</p>
      )}

      {issues.length > 0 ? (
        <ul className="admin-issues-list">
          {issues.map((issue, index) => (
            <li key={`${issue.code}-${index}`}>{renderIssueText(issue)}</li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

function UnknownBlockEditor({
  block,
  blockIndex,
  issues,
  onChange,
}: {
  block: EditableBlock;
  blockIndex: number;
  issues: BlockValidationIssue[];
  onChange: (nextBlock: EditableBlock) => void;
}) {
  const [jsonText, setJsonText] = useState(() => JSON.stringify(block, null, 2));
  const [jsonError, setJsonError] = useState<string | null>(null);

  useEffect(() => {
    setJsonText(JSON.stringify(block, null, 2));
    setJsonError(null);
  }, [block, blockIndex]);

  const applyJson = () => {
    try {
      const parsed = JSON.parse(jsonText);
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        throw new Error("Block JSON must be an object.");
      }
      onChange(parsed as EditableBlock);
      setJsonError(null);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Invalid JSON";
      setJsonError(message);
    }
  };

  return (
    <div className="admin-block-editor-fields">
      <p className="admin-muted">
        알 수 없는 블록 타입입니다. JSON으로 직접 수정하세요.
      </p>
      <label htmlFor="block-unknown-json">Block JSON</label>
      <textarea
        id="block-unknown-json"
        value={jsonText}
        onChange={(event) => setJsonText(event.target.value)}
        rows={12}
      />
      <button type="button" onClick={applyJson} aria-label="Apply unknown block JSON">
        Apply JSON
      </button>
      {jsonError ? <p className="admin-error">{jsonError}</p> : null}
      {issues.length > 0 ? (
        <ul className="admin-issues-list">
          {issues.map((issue, index) => (
            <li key={`${issue.code}-${index}`}>{renderIssueText(issue)}</li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

export function BlockEditorPanel({
  block,
  blockIndex,
  issues,
  onChange,
}: BlockEditorPanelProps) {
  if (!block) {
    return <p className="admin-muted">좌측에서 블록을 선택하세요.</p>;
  }

  const type = getBlockType(block);
  if (type === "paragraph") {
    return (
      <ParagraphEditor
        block={block as Extract<KnownBlock, { type: "paragraph" }>}
        issues={issues}
        onChange={onChange}
      />
    );
  }

  if (type === "heading") {
    return (
      <HeadingEditor
        block={block as Extract<KnownBlock, { type: "heading" }>}
        issues={issues}
        onChange={onChange}
      />
    );
  }

  if (type === "figure") {
    return (
      <FigureEditor
        block={block as Extract<KnownBlock, { type: "figure" }>}
        issues={issues}
        onChange={onChange}
      />
    );
  }

  if (type === "pullQuote") {
    return (
      <PullQuoteEditor
        block={block as Extract<KnownBlock, { type: "pullQuote" }>}
        issues={issues}
        onChange={onChange}
      />
    );
  }

  if (type === "note") {
    return (
      <NoteEditor
        block={block as Extract<KnownBlock, { type: "note" }>}
        issues={issues}
        onChange={onChange}
      />
    );
  }

  if (type === "threeEmbed") {
    return (
      <ThreeEmbedEditor
        block={block as Extract<KnownBlock, { type: "threeEmbed" }>}
        issues={issues}
        onChange={onChange}
      />
    );
  }

  if (type === "stickyScene") {
    return (
      <StickySceneEditor
        block={block as Extract<KnownBlock, { type: "stickyScene" }>}
        issues={issues}
        onChange={onChange}
      />
    );
  }

  return (
    <UnknownBlockEditor
      block={block}
      blockIndex={blockIndex}
      issues={issues}
      onChange={onChange}
    />
  );
}
