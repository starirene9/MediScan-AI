// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  cleanup,
  render,
  fireEvent,
  screen,
  waitFor,
} from "@testing-library/react";
import { IntlProvider } from "react-intl";
import { messages } from "../../locales/messages";
import ImageViewer from "./ImageViewer";
import ImageUploadZone from "./ImageUploadZone";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
const show = (id: string, url: string, map?: string) => (
  <IntlProvider locale="en" messages={messages.en}>
    <ImageViewer studyId={id} imageUrl={url} gradCamUrl={map} />
  </IntlProvider>
);
const click = (name: string) =>
  fireEvent.click(screen.getByRole("button", { name }));
describe("Viewer compatibility", () => {
  it("keeps the image and overlay aligned, supports original and resets across shared URLs", () => {
    const fetcher = vi.fn();
    vi.stubGlobal("fetch", fetcher);
    const view = render(show("a", "/image.jpg", "/heat.png"));
    expect(screen.getByAltText("Grad-CAM")).toBeTruthy();
    click("Original");
    expect(screen.queryByAltText("Grad-CAM")).toBeNull();
    click("Zoom in");
    click("Invert");
    click("Fullscreen");
    expect(screen.getByText("125%")).toBeTruthy();
    expect(document.body.style.overflow).toBe("hidden");
    fireEvent.keyDown(document, { key: "Escape" });
    expect(document.body.style.overflow).toBe("");
    view.rerender(show("b", "/image.jpg", "/heat.png"));
    expect(screen.getByText("100%")).toBeTruthy();
    expect(
      screen
        .getByRole("button", { name: "Invert" })
        .getAttribute("aria-pressed"),
    ).toBe("false");
    expect(fetcher).not.toHaveBeenCalled();
  });
  it("uses the saved PNG when DICOM metadata is missing, clears warning on JPEG", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false }));
    const view = render(show("c", "/scan.dcm.png"));
    await screen.findByRole("alert");
    expect(screen.getByAltText("X-ray").getAttribute("src")).toBe(
      "/scan.dcm.png",
    );
    view.rerender(show("d", "/ordinary.jpg"));
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.queryByRole("slider")).toBeNull();
  });
  it("clears the previous image when an unsupported replacement is dropped", async () => {
    const change = vi.fn();
    const busy = vi.fn();
    const previewError = vi.fn();
    render(
      <IntlProvider locale="en" messages={messages.en}>
        <ImageUploadZone
          imageUrl="/old.png"
          onImageChange={change}
          onBusy={busy}
          onPreviewError={previewError}
        />
      </IntlProvider>,
    );
    fireEvent.drop(screen.getByRole("button"), {
      dataTransfer: { files: [new File(["x"], "invalid.txt")] },
    });
    await waitFor(() => expect(change).toHaveBeenLastCalledWith(null, null));
    expect(busy).toHaveBeenLastCalledWith(false);
    expect(previewError).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("alert")).toBeTruthy();
  });
});
