interface AutosaveIndicatorProps {
    state: "saved" | "saving" | "dirty" | "error";
    lastSavedLabel?: string;
}

const STATE_LABELS: Record<AutosaveIndicatorProps["state"], string> = {
    saved: "저장됨",
    saving: "저장 중...",
    dirty: "변경사항 있음",
    error: "저장 실패",
};

export function AutosaveIndicator({ state, lastSavedLabel }: AutosaveIndicatorProps) {
    return (
        <span className="admin-autosave" data-state={state} aria-live="polite">
            <span className="admin-autosave-dot" />
            <span>{STATE_LABELS[state]}</span>
            {state === "saved" && lastSavedLabel ? (
                <span style={{ marginLeft: 4, opacity: 0.7 }}>· {lastSavedLabel}</span>
            ) : null}
        </span>
    );
}
