// @vitest-environment jsdom
import { render, screen, cleanup } from "@testing-library/react";
import { afterEach, it, expect } from "vitest";
import ChatMarkdown from "./ChatMarkdown";

afterEach(cleanup);

it("preserves GFM tables and external links in assistant responses", () => {
  render(
    <ChatMarkdown
      text={
        "| Label | Score |\n|---|---|\n| Example | 0.4 |\n\n[Reference](https://example.org)"
      }
    />,
  );
  expect(screen.getByRole("table").textContent).toContain("Example");
  const link = screen.getByRole("link", { name: "Reference" });
  expect(link.getAttribute("rel")).toBe("noreferrer");
  expect(link.getAttribute("target")).toBe("_blank");
});
