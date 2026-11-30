/** @vitest-environment jsdom */
/** @vitest-environment-options {"url":"https://tokens.example.test"} */
import React from "react";
import { act, cleanup, render, screen } from "@testing-library/react";
import { Link, MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import App from "./App.jsx";
import { copy } from "./lib/copy";
import { useLocale } from "./hooks/useLocale.js";
import { useTokenFormat } from "./hooks/useTokenFormat.js";
import { LOCALE_STORAGE_KEY } from "./lib/locale";
import { TOKEN_UNIT_SYSTEM_STORAGE_KEY } from "./lib/token-format.js";

const auth = vi.hoisted(() => ({ enabled: true, signedIn: false, loading: false, user: null, getAccessToken: vi.fn() }));
vi.mock("./contexts/InsforgeAuthContext.jsx", () => ({ useInsforgeAuth: () => auth }));
vi.mock("./hooks/use-cloud-usage-sync", () => ({ useCloudUsageSync: vi.fn() }));
vi.mock("./lib/mock-mode", () => ({ isMockEnabled: () => false }));
vi.mock("./lib/dashboard-preload.js", () => ({
  getLeaderboardPreloadContextKey: () => "test", markDashboardMainContentVisible: vi.fn(),
  preloadDashboardPageResources: vi.fn(), preloadLeaderboardDefaultState: vi.fn(),
}));
vi.mock("./ui/foundation/ThemeProvider.jsx", () => ({ ThemeProvider: ({ children }) => children }));
vi.mock("./contexts/LoginModalContext.jsx", () => ({ LoginModalProvider: ({ children }) => children }));
vi.mock("./components/LoginModal.jsx", () => ({ LoginModal: () => null }));
vi.mock("./ui/components/Sidebar.jsx", () => ({ AppLayout: ({ children }) => <div>{children}</div> }));
vi.mock("./ui/dashboard/components/CommandPalette.jsx", () => ({ CommandPalette: () => null }));
function Probe({ name, to }) {
  const { resolvedLocale, setLocale } = useLocale();
  const { unitSystem } = useTokenFormat();
  return <div>
    <h1>{`${name}|${resolvedLocale}|${document.documentElement.lang}|${unitSystem}|${copy("settings.appearance.language.label")}`}</h1>
    {to && <Link to={to}>{"go"}</Link>}
    <button type="button" onClick={() => setLocale("ja")}>{"pick-ja"}</button>
  </div>;
}
vi.mock("./pages/PersonalHomePage.jsx", () => ({ default: () => <Probe name="home" to="/login" /> }));
vi.mock("./pages/DashboardPage.jsx", () => ({ DashboardPage: () => <Probe name="dashboard" /> }));
vi.mock("./pages/LoginPage.jsx", () => ({ LoginPage: () => <Probe name="login" to="/" /> }));

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem(LOCALE_STORAGE_KEY, "zh-CN");
  localStorage.setItem(TOKEN_UNIT_SYSTEM_STORAGE_KEY, "chinese");
});
afterEach(cleanup);


it("public home is English, then the saved preference returns on the sign-in page and back", async () => {
  render(<MemoryRouter initialEntries={["/"]}><App /></MemoryRouter>);
  const home = await screen.findByRole("heading", { name: /^home\|/ });
  expect(home.textContent).toMatch(/^home\|en\|en\|english\|/);
  const enLabel = home.textContent.split("|")[4];
  expect(localStorage.getItem(LOCALE_STORAGE_KEY)).toBe("zh-CN");
  expect(localStorage.getItem(TOKEN_UNIT_SYSTEM_STORAGE_KEY)).toBe("chinese");
  await act(async () => screen.getByText("go").click());
  const login = await screen.findByRole("heading", { name: /^login\|/ });
  expect(login.textContent).toMatch(/^login\|zh-CN\|zh-CN\|chinese\|/);
  expect(login.textContent.split("|")[4]).not.toBe(enLabel);
  await act(async () => screen.getByText("go").click());
  expect((await screen.findByRole("heading", { name: /^home\|/ })).textContent).toMatch(/^home\|en\|en\|english\|/);
});

it("choosing a language while on the public page persists it without leaving English", async () => {
  render(<MemoryRouter initialEntries={["/"]}><App /></MemoryRouter>);
  await screen.findByRole("heading", { name: /^home\|/ });
  await act(async () => screen.getByText("pick-ja").click());
  expect(screen.getByRole("heading", { name: /^home\|/ }).textContent).toMatch(/^home\|en\|en\|/);
  expect(localStorage.getItem(LOCALE_STORAGE_KEY)).toBe("ja");
  await act(async () => screen.getByText("go").click());
  expect((await screen.findByRole("heading", { name: /^login\|/ })).textContent).toMatch(/^login\|ja\|ja\|/);
});

it("signed-in dashboard root is not forced to English", async () => {
  auth.signedIn = true;
  try {
    render(<MemoryRouter initialEntries={["/"]}><App /></MemoryRouter>);
    expect((await screen.findByRole("heading", { name: /^dashboard\|/ })).textContent).toMatch(/^dashboard\|zh-CN\|/);
  } finally { auth.signedIn = false; }
});
