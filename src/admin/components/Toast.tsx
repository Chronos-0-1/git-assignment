import { useCallback, useEffect, useState } from "react";

export interface ToastItem {
    id: string;
    type: "success" | "error" | "warning" | "info";
    message: string;
}

let toastId = 0;
const listeners: Set<(items: ToastItem[]) => void> = new Set();
let toastQueue: ToastItem[] = [];

function notify() {
    listeners.forEach((fn) => fn([...toastQueue]));
}

export function showToast(type: ToastItem["type"], message: string) {
    const id = `toast_${++toastId}`;
    toastQueue = [...toastQueue, { id, type, message }];
    notify();

    setTimeout(() => {
        toastQueue = toastQueue.filter((t) => t.id !== id);
        notify();
    }, 5000);
}

export function useToast() {
    const [items, setItems] = useState<ToastItem[]>([]);

    useEffect(() => {
        listeners.add(setItems);
        return () => { listeners.delete(setItems); };
    }, []);

    const dismiss = useCallback((id: string) => {
        toastQueue = toastQueue.filter((t) => t.id !== id);
        notify();
    }, []);

    return { items, dismiss };
}

export function ToastContainer() {
    const { items, dismiss } = useToast();

    if (items.length === 0) return null;

    return (
        <div className="admin-toast-container" aria-live="polite">
            {items.map((item) => (
                <div
                    key={item.id}
                    className="admin-toast"
                    data-type={item.type}
                    role="alert"
                >
                    <span>{item.message}</span>
                    <button
                        type="button"
                        onClick={() => dismiss(item.id)}
                        aria-label="토스트 닫기"
                        style={{
                            background: "none",
                            border: "none",
                            color: "inherit",
                            cursor: "pointer",
                            padding: "2px 4px",
                            fontSize: "14px",
                        }}
                    >
                        ✕
                    </button>
                </div>
            ))}
        </div>
    );
}
