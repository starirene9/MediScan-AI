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
    fireEvent.drop(screen.getByRole("button", { name: /Drag & drop/ }), {
      dataTransfer: { files: [new File(["x"], "invalid.txt")] },
    });
    await waitFor(() => expect(change).toHaveBeenLastCalledWith(null, null));
    expect(busy).toHaveBeenLastCalledWith(false);
    expect(previewError).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("alert")).toBeTruthy();
  });
});

describe("Comparison modes", () => {
  it("clips only the heatmap and keeps the divider stable while zooming", () => {
    render(show("a", "/scan.png", "/map.png"));
    click("Split");
    const position = screen.getByRole("slider", {
      name: "Comparison position",
    });
    fireEvent.change(position, { target: { value: "35" } });
    click("Zoom in");
    const map = screen.getByAltText("Grad-CAM");
    expect(map.parentElement?.style.clipPath).toContain("35%");
    expect(map.style.transform).toContain("scale(1.25)");
    expect(screen.getByAltText("X-ray").parentElement?.style.transform).toBe(
      map.style.transform,
    );
  });
  it("shows two synchronized views and resets to one original", () => {
    render(show("a", "/scan.png", "/map.png"));
    click("Side by side");
    click("Invert");
    expect(screen.getAllByAltText("X-ray")).toHaveLength(2);
    for (const image of screen.getAllByAltText("X-ray")) {
      expect(image.parentElement?.style.filter).toBe("invert(1)");
    }
    expect(screen.getAllByAltText("Grad-CAM")).toHaveLength(1);
    click("Reset");
    expect(screen.getAllByAltText("X-ray")).toHaveLength(1);
    expect(screen.queryByAltText("Grad-CAM")).toBeNull();
  });
  it("offers no comparison without a distinct map", () => {
    render(show("a", "/scan.png", "/scan.png"));
    expect(screen.queryByRole("button", { name: "Split" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Side by side" })).toBeNull();
  });
});

it("keeps a private copy of the exact file used for preview", async () => {
  const change = vi.fn();
  const bytes = new Uint8Array([5, 6, 7]);
  const source = new File([bytes], "name.DCM", { type: "application/dicom" });
  Object.defineProperty(source, "arrayBuffer", {
    value: async () => bytes.buffer,
  });
  const fetcher = vi
    .fn()
    .mockResolvedValue({ ok: true, blob: async () => new Blob(["preview"]) });
  vi.stubGlobal("fetch", fetcher);
  render(
    <IntlProvider locale="en" messages={messages.en}>
      <ImageUploadZone
        imageUrl={null}
        onBusy={vi.fn()}
        onPreviewError={vi.fn()}
        onImageChange={change}
      />
    </IntlProvider>,
  );
  fireEvent.drop(screen.getByRole("button", { name: /Drag & drop/ }), {
    dataTransfer: { files: [source] },
  });
  await waitFor(() => expect(change).toHaveBeenCalledTimes(2));
  const snapshot = change.mock.calls[1][1];
  expect(snapshot).not.toBe(source);
  expect(snapshot.name).toBe("scan.dcm");
  expect(snapshot).toBe(fetcher.mock.calls[0][1].body.get("file"));
  bytes.fill(0);
  const reader = new FileReader();
  const contents = new Promise((resolve) => {
    reader.onload = () => resolve(reader.result);
  });
  reader.readAsDataURL(snapshot);
  expect(await contents).toBe("data:application/dicom;base64,BQYH");
});
