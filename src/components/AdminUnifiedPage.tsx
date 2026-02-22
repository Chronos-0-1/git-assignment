import { AdminApp } from "../admin/AdminApp";
import "../admin/admin.css";
import "../admin/admin-light-overrides.css";

export function AdminUnifiedPage() {
  return (
    <div className="admin-light-theme">
      <AdminApp />
    </div>
  );
}

