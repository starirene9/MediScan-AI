// DICOM PS3.3 C.11.2.1.2 LINEAR. Invert the quantized result for MONOCHROME1.
export function windowGray(
  value: number,
  width: number,
  center: number,
  invert: boolean,
) {
  const delta = value - (center - 0.5);
  const unit = width === 1 ? Number(delta > 0) : delta / (width - 1) + 0.5;
  const gray = Math.round(255 * Math.max(0, Math.min(1, unit)));
  return invert ? 255 - gray : gray;
}

export interface Radiograph {
  cols: number;
  rows: number;
  width: number;
  center: number;
  bits: number;
  slope: number;
  offset: number;
  span: number;
  modality: string;
  view: string;
  photo: string;
  spacing: number[] | null;
  samples: Uint16Array;
}

export async function loadRadiograph(
  url: string,
  signal: AbortSignal,
): Promise<Radiograph> {
  const base = url.slice(0, -4);
  const [header, data] = await Promise.all(
    [".json", ".bin"].map((ext) => fetch(base + ext, { signal })),
  );
  if (!header.ok || !data.ok) throw new Error("Missing pixel data");
  const meta = await header.json();
  const samples = new Uint16Array(await data.arrayBuffer());
  if (samples.length !== meta.cols * meta.rows)
    throw new Error("Invalid pixel count");
  return { ...meta, samples };
}

export function paint(
  canvas: HTMLCanvasElement,
  frame: Radiograph,
  width: number,
  center: number,
) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const { cols, rows, samples, slope, offset, photo } = frame;
  const image = ctx.createImageData(cols, rows);
  const lut = new Uint8Array(1 << frame.bits);
  for (let i = 0; i < lut.length; i++) {
    lut[i] = windowGray(
      i * slope + offset,
      width,
      center,
      photo === "MONOCHROME1",
    );
  }
  for (let i = 0, j = 0; i < samples.length; i++, j += 4) {
    image.data[j] = image.data[j + 1] = image.data[j + 2] = lut[samples[i]];
    image.data[j + 3] = 255;
  }
  ctx.putImageData(image, 0, 0);
}
