import { createRoot } from "react-dom/client";
import { AdminApp } from "./AdminApp";
import "../index.css";
import "./admin.css";
import "./admin-light-overrides.css";

createRoot(document.getElementById("root")!).render(
  <div className="admin-light-theme">
    <AdminApp />
  </div>,
);
