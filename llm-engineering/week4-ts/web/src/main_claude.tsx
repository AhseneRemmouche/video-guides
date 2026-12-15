// Entry point of the Claude edition page (index_claude.html).
import React from "react";
import { createRoot } from "react-dom/client";
import { AppClaude } from "./App_claude";
import "./styles.css";

createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <AppClaude />
  </React.StrictMode>,
);
