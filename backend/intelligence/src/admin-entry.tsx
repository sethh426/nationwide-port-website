import React from "react";
import {createRoot} from "react-dom/client";
import {AdminAccess} from "./components/AdminAccess";
import "./admin.css";
createRoot(document.getElementById("root")!).render(<AdminAccess/>);
