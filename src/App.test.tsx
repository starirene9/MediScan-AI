// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import App from "./App";
import { messages } from "./locales/messages";

const loaded = vi.hoisted(() => vi.fn());
vi.mock("./components/ui/Workspace", () => {
  loaded();
  return { default: () => <div>Private workspace</div> };
});

afterEach(() => {
  cleanup();
  localStorage.clear();
  window.history.replaceState(null, "", "/");
});

it("redirects signed-out visitors to localized login before loading private routes", async () => {
  localStorage.setItem("locale", "ko");
  window.history.replaceState(null, "", "/studies/S006");
  render(<App />);
  expect(await screen.findByText(messages.ko.login_subtitle)).toBeTruthy();
  expect(window.location.pathname).toBe("/login");
  expect(loaded).not.toHaveBeenCalled();
});

it("opens the requested study URL when already signed in", async () => {
  localStorage.setItem("isLoggedIn", "true");
  window.history.replaceState(null, "", "/studies/S006");
  render(<App />);
  expect(await screen.findByText("Private workspace")).toBeTruthy();
  expect(window.location.pathname).toBe("/studies/S006");
});
