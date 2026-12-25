import React from "react";
import {createRoot} from "react-dom/client";
import {AdminAccess} from "./components/AdminAccess";
import "./admin.css";
if(location.hash || location.search)history.replaceState(null,"",location.pathname);
window.addEventListener("pageshow",event=>{if(event.persisted)location.reload()});
createRoot(document.getElementById("root")!).render(<AdminAccess/>);
