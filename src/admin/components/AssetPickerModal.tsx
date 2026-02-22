import { useCallback, useEffect, useState } from "react";
import { resolveRenderableAssetUrl } from "../../lib/assetUrl";
import { ADMIN_API_BASE_URL, listAdminAssets, uploadAdminAsset } from "../adminApiClient";
import type { AdminAssetItem } from "../types";
import { toErrorText } from "../utils";

interface AssetPickerModalProps {
    open: boolean;
    onClose: () => void;
    onSelect: (asset: AdminAssetItem) => void;
}

function isVideoAsset(asset: AdminAssetItem) {
    const mime = (asset.mimeType || "").toLowerCase();
    if (mime.startsWith("video/")) return true;
    return /\.(mp4|mov|webm|m4v)(\?.*)?$/i.test(asset.url);
}

function shouldHideUnreachableAssetInDev(asset: AdminAssetItem) {
    if (!import.meta.env.DEV) return false;
    try {
        const parsed = new URL(asset.url);
        const host = parsed.hostname.toLowerCase();
        if (!host.endsWith(".example")) return false;
        return !parsed.pathname.includes("/uploads/");
    } catch {
        return false;
    }
}

function buildPreviewSrcCandidates(asset: AdminAssetItem) {
    const primary = resolveRenderableAssetUrl(asset.url, ADMIN_API_BASE_URL);
    const fallback = asset.url;
    if (!fallback || fallback === primary) {
        return [primary].filter(Boolean);
    }
    return [primary, fallback].filter(Boolean);
}

function AssetPreviewThumb({ asset }: { asset: AdminAssetItem }) {
    const candidates = buildPreviewSrcCandidates(asset);
    const [candidateIndex, setCandidateIndex] = useState(0);
    const activeSrc = candidates[candidateIndex];

    useEffect(() => {
        setCandidateIndex(0);
    }, [asset.id, asset.url]);

    const handleError = () => {
        setCandidateIndex((prev) => Math.min(prev + 1, candidates.length));
    };

    if (!activeSrc) {
        return <div className="admin-asset-thumb-fallback">미리보기 없음</div>;
    }

    if (isVideoAsset(asset)) {
        return (
            <video
                src={activeSrc}
                muted
                preload="metadata"
                onError={handleError}
            />
        );
    }

    return (
        <img
            src={activeSrc}
            alt={asset.alt || "Asset"}
            loading="lazy"
            onError={handleError}
        />
    );
}

export function AssetPickerModal({ open, onClose, onSelect }: AssetPickerModalProps) {
    const [assets, setAssets] = useState<AdminAssetItem[]>([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [search, setSearch] = useState("");
    const [typeFilter, setTypeFilter] = useState<"all" | "image" | "video">("all");
    const [selectedId, setSelectedId] = useState<string | null>(null);
    const [uploading, setUploading] = useState(false);

    const loadAssets = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const response = await listAdminAssets({
                q: search || undefined,
                page: 1,
                pageSize: 50,
            });
            setAssets(response.items);
        } catch (err) {
            setError(toErrorText(err));
        } finally {
            setLoading(false);
        }
    }, [search, typeFilter]);

    useEffect(() => {
        if (open) {
            void loadAssets();
            setSelectedId(null);
        }
    }, [open, loadAssets]);

    const handleUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (!file) return;

        setUploading(true);
        setError(null);
        try {
            const uploaded = await uploadAdminAsset({ file, alt: file.name });
            setAssets((prev) => [uploaded, ...prev]);
            setSelectedId(uploaded.id);
        } catch (err) {
            setError(toErrorText(err));
        } finally {
            setUploading(false);
            event.target.value = "";
        }
    };

    const handleSelect = () => {
        const asset = assets.find((a) => a.id === selectedId);
        if (asset) {
            onSelect(asset);
            onClose();
        }
    };

    if (!open) return null;

    const visibleAssets = assets.filter((asset) => {
        if (shouldHideUnreachableAssetInDev(asset)) return false;
        if (typeFilter === "all") return true;
        const video = isVideoAsset(asset);
        if (typeFilter === "video") return video;
        return !video;
    });
    const selectedAsset = assets.find((a) => a.id === selectedId);

    return (
        <div className="admin-modal-backdrop" onClick={onClose}>
            <div
                className="admin-modal"
                onClick={(e) => e.stopPropagation()}
                role="dialog"
                aria-label="Asset 선택"
                aria-modal="true"
            >
                <h3>Select Asset</h3>

                <div className="admin-filter-row">
                    <input
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="검색..."
                        aria-label="Asset 검색"
                        style={{ maxWidth: 200 }}
                    />
                    <select
                        value={typeFilter}
                        onChange={(e) => setTypeFilter(e.target.value as "all" | "image" | "video")}
                        aria-label="타입 필터"
                    >
                        <option value="all">All</option>
                        <option value="image">Image</option>
                        <option value="video">Video</option>
                    </select>
                    <label className="admin-btn admin-btn-sm" style={{ cursor: "pointer" }}>
                        {uploading ? "Uploading..." : "Upload New"}
                        <input
                            type="file"
                            accept="image/*,video/*"
                            onChange={handleUpload}
                            disabled={uploading}
                            style={{ display: "none" }}
                            aria-label="파일 업로드"
                        />
                    </label>
                </div>

                {error ? <p className="admin-error">{error}</p> : null}
                {loading ? <p className="admin-muted">불러오는 중...</p> : null}

                {!loading && visibleAssets.length === 0 ? (
                    <p className="admin-muted" style={{ marginTop: 16, textAlign: "center" }}>
                        등록된 에셋이 없습니다.
                    </p>
                ) : null}

                <div className="admin-asset-grid" style={{ marginTop: 16 }}>
                    {visibleAssets.map((asset) => (
                        <div
                            key={asset.id}
                            className={`admin-asset-card ${selectedId === asset.id ? "is-selected" : ""}`}
                            onClick={() => setSelectedId(asset.id)}
                            role="option"
                            aria-selected={selectedId === asset.id}
                            tabIndex={0}
                            onKeyDown={(e) => {
                                if (e.key === "Enter" || e.key === " ") {
                                    e.preventDefault();
                                    setSelectedId(asset.id);
                                }
                            }}
                        >
                            <AssetPreviewThumb asset={asset} />
                            <div className="admin-asset-card-info">
                                <p>{asset.alt || "No alt"}</p>
                                <p>
                                    {asset.width && asset.height ? `${asset.width}×${asset.height}` : ""}
                                    {asset.sizeBytes ? ` · ${(asset.sizeBytes / 1024).toFixed(0)}KB` : ""}
                                </p>
                            </div>
                        </div>
                    ))}
                </div>

                {selectedAsset ? (
                    <p className="admin-muted" style={{ marginTop: 12 }}>
                        선택: {selectedAsset.alt || selectedAsset.url.split("/").pop()} ·{" "}
                        {selectedAsset.width && selectedAsset.height
                            ? `${selectedAsset.width}×${selectedAsset.height}`
                            : "N/A"}
                    </p>
                ) : null}

                <div className="admin-modal-actions">
                    <button type="button" className="admin-btn" onClick={onClose}>
                        Cancel
                    </button>
                    <button
                        type="button"
                        className="admin-btn admin-btn-primary"
                        onClick={handleSelect}
                        disabled={!selectedId}
                    >
                        Select Asset
                    </button>
                </div>
            </div>
        </div>
    );
}
