/** @vitest-environment jsdom */
/** @vitest-environment-options {"url":"https://tokens.example.test"} */
import React from "react";
import { cleanup, render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import App from "./App.jsx";
import { LOCALE_STORAGE_KEY } from "./lib/locale";

const auth = vi.hoisted(() => ({ enabled: true, signedIn: false, loading: false, user: null, getAccessToken: vi.fn() }));
vi.mock("./contexts/InsforgeAuthContext.jsx", () => ({ useInsforgeAuth: () => auth }));
vi.mock("./hooks/use-cloud-usage-sync", () => ({ useCloudUsageSync: vi.fn() }));
vi.mock("./lib/mock-mode", () => ({ isMockEnabled: () => false }));
vi.mock("./lib/dashboard-preload.js", () => ({ getLeaderboardPreloadContextKey: () => "t", markDashboardMainContentVisible: vi.fn(), preloadDashboardPageResources: vi.fn(), preloadLeaderboardDefaultState: vi.fn() }));
vi.mock("./contexts/LoginModalContext.jsx", () => ({ LoginModalProvider: ({ children }) => children }));
vi.mock("./components/LoginModal.jsx", () => ({ LoginModal: () => null }));
vi.mock("./ui/dashboard/components/CommandPalette.jsx", () => ({ CommandPalette: () => null }));
vi.mock("./ui/dashboard/components/LikeButton.jsx", () => ({ LikeButton: () => null }));
vi.mock("./ui/dashboard/components/TrendMonitorZoomModal", () => ({ TrendMonitorZoomModal: () => null }));
vi.mock("./lib/function-url", async (orig) => ({ ...(await orig()), fetchFunctionResponse: async () => ({ ok: true, status: 200, json: async () => ({ user_id: "synthetic-public" }) }) }));
vi.mock("./components/leaderboard/LeaderboardProfileModal.jsx", async (orig) => {
  const real = await orig();
  const data = { user: { user_id: "synthetic-public", display_name: "Synthetic public" }, totals: { total_tokens: 123456789, estimated_cost_usd: 12.5 }, streak: { current: 3, longest: 9 },
    models: { breakdown: [1,7,3,6,2,5,4].map(t => ({ total_tokens: t * 1e6, model_name: `model-${t}`, estimated_cost_usd: t })) },
    by_provider: [{ provider: "openai", total_tokens: 5e6, estimated_cost_usd: 3 }], heatmap: [{ date: "2026-11-17", total_tokens: 28000 }], badges: [], period: {} };
  return { ...real, useLeaderboardProfileData: () => ({ loading: false, error: null, data }) };
});

beforeEach(() => { window.matchMedia = window.matchMedia || ((q) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} })); localStorage.clear(); localStorage.setItem(LOCALE_STORAGE_KEY, "zh-CN"); localStorage.setItem("tt.tokenUnitSystem", "chinese"); });
afterEach(cleanup);

it("public home has no CJK text with a saved Chinese preference", async () => {
  const { container } = render(<MemoryRouter initialEntries={["/"]}><App /></MemoryRouter>);
  const github = await screen.findByRole("link", { name: "GitHub" });
  expect(github).toHaveAttribute("href", "https://github.com/aspi-rin/tokentracker-selfhost");
  const theme = screen.getByRole("button", { name: "Theme" });
  expect(github.nextElementSibling).toContainElement(theme);
  fireEvent.click(theme);
  for (const name of ["Light", "Dark", "System"]) {
    expect(screen.getByRole("button", { name })).toBeInTheDocument();
  }
  const cjk = /[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/u;
  expect(container.textContent).not.toMatch(cjk);
  for (const element of container.querySelectorAll("[aria-label], [title], [placeholder], [alt]")) {
    for (const attribute of ["aria-label", "title", "placeholder", "alt"]) {
      expect(element.getAttribute(attribute) ?? "").not.toMatch(cjk);
    }
  }
  expect(document.documentElement.lang).toBe("en");
});
