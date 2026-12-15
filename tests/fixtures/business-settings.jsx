import "../../src/index.css";
import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { AuthContext } from "../../src/context/AuthContext";
import BusinessSettingsPage from "../../src/pages/settings/BusinessSettingsPage";
const params = new URLSearchParams(location.search);
createRoot(document.getElementById("root")).render(<AuthContext.Provider value={{ user: { id: "business", profileAccountType: params.has("business") ? "business" : "personal" } }}><QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter initialEntries={[params.has("offer") ? "/settings/business?offer=sample" : "/settings/business"]}><div style={{ maxWidth: 484, margin: "auto" }}><BusinessSettingsPage /></div></MemoryRouter></QueryClientProvider></AuthContext.Provider>);
