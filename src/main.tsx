import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BathhouseApp } from "./components/BathhouseApp";
import "./styles/tokens.css";
import "./styles/global.css";
import "./styles/components.css";

const root = document.getElementById("root");
if (root === null) {
  throw new Error("root element #root not found");
}

createRoot(root).render(
  <StrictMode>
    <BathhouseApp />
  </StrictMode>
);
