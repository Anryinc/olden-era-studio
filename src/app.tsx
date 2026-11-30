import React from "react";
import { createRoot } from "react-dom/client";
import { StudioApp } from "@/studio/StudioApp";
import "./style.css";
import "./studio/studio.css";

const app = document.querySelector<HTMLDivElement>("#app");
if (!app) throw new Error("App root missing.");

createRoot(app).render(
  <React.StrictMode>
    <StudioApp />
  </React.StrictMode>
);
