import { useEffect, useRef, useState } from "react";
import { useIntl } from "react-intl";
import { Typography } from "@mui/material";
import {
  Add,
  Remove,
  Contrast,
  RestartAlt,
  Fullscreen,
  FullscreenExit,
} from "@mui/icons-material";
import { loadRadiograph, paint, type Radiograph } from "../../utils/windowing";
import type { GradCamMeta } from "../../types/study";
import "./viewer.css";

interface Props {
  imageUrl: string | null;
  gradCamUrl?: string | null;
  gradCamMeta?: GradCamMeta | null;
  studyId?: string;
}
const zero = { x: 0, y: 0 };

export default function ImageViewer(props: Props) {
  const intl = useIntl();
  if (!props.imageUrl)
    return <Typography>{intl.formatMessage({ id: "no_image" })}</Typography>;
  return (
    <Viewport
      {...props}
      key={JSON.stringify([props.studyId, props.imageUrl, props.gradCamUrl])}
      imageUrl={props.imageUrl}
    />
  );
}

function Viewport({
  imageUrl,
  gradCamUrl,
  gradCamMeta,
  studyId,
}: Props & { imageUrl: string }) {
  const intl = useIntl();
  const tr = (en: string, ko: string, es: string) =>
    intl.locale === "ko" ? ko : intl.locale === "es" ? es : en;

  const canvas = useRef<HTMLCanvasElement>(null);
  const secondCanvas = useRef<HTMLCanvasElement>(null);
  const [compare, setCompare] = useState<"off" | "split" | "pair">("off");
  const [position, setPosition] = useState(50);
  const split = compare === "split";
  const pair = compare === "pair";
  const drag = useRef<typeof zero | null>(null);
  const [pan, setPan] = useState(zero);
  const [zoom, setZoom] = useState(1);
  const [invert, setInvert] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [overlay, setOverlay] = useState(
    Boolean(gradCamUrl && gradCamUrl !== imageUrl),
  );
  const [opacity, setOpacity] = useState(75);
  const [frame, setFrame] = useState<Radiograph>();
  const [failed, setFailed] = useState(false);
  const [width, setWidth] = useState(256);
  const [center, setCenter] = useState(128);
  const hasMap = !!gradCamUrl && gradCamUrl !== imageUrl;
  const reset = () => {
    setPan(zero);
    setZoom(1);
    setInvert(false);
    setOpacity(75);
    setCompare("off");
    setPosition(50);
    setOverlay(false);
    setWidth(frame?.width ?? 256);
    setCenter(frame?.center ?? 128);
  };
  useEffect(() => {
    if (!imageUrl.endsWith(".dcm.png")) return;
    const controller = new AbortController();
    loadRadiograph(imageUrl, controller.signal)
      .then((data) => {
        if (controller.signal.aborted) return;
        setWidth(data.width);
        setCenter(data.center);
        setFrame(data);
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });
    return () => controller.abort();
  }, [imageUrl]);
  useEffect(() => {
    if (!frame) return;
    const id = requestAnimationFrame(() => {
      if (canvas.current) {
        paint(canvas.current, frame, width, center);
        secondCanvas.current?.getContext("2d")?.drawImage(canvas.current, 0, 0);
      }
    });
    return () => cancelAnimationFrame(id);
  }, [frame, width, center, pair]);
  useEffect(() => {
    if (!expanded) return;
    const exit = (e: KeyboardEvent) => {
      if (e.key === "Escape") setExpanded(false);
    };
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", exit);
    return () => {
      document.removeEventListener("keydown", exit);
      document.body.style.overflow = previous;
    };
  }, [expanded]);
  function changeZoom(delta: number) {
    const next = Math.max(1, Math.min(5, zoom + delta));
    if (next < zoom) setPan(zero);
    setZoom(next);
  }
  function choose(mode: typeof compare, show = true) {
    setCompare(mode);
    setOverlay(show);
    setPan(zero);
  }
  const transform =
    "translate(" + pan.x + "px," + pan.y + "px) scale(" + zoom + ")";
  const slider = (
    label: string,
    value: number,
    min: number,
    max: number,
    change: (n: number) => void,
  ) => (
    <label>
      {label} <output>{Number(value.toFixed(2))}</output>
      <input
        aria-label={label}
        type="range"
        min={min}
        max={max}
        step="any"
        value={value}
        onChange={(e) => change(e.currentTarget.valueAsNumber)}
      />
    </label>
  );
  return (
    <div className={expanded ? "ms-viewer ms-expanded" : "ms-viewer"}>
      <div className="ms-tools">
        <button
          type="button"
          aria-label={tr("Zoom out", "축소", "Alejar")}
          title={tr("Zoom out", "축소", "Alejar")}
          disabled={zoom === 1}
          onClick={() => changeZoom(-0.25)}
        >
          <Remove />
        </button>
        <span>{zoom * 100}%</span>
        <button
          type="button"
          aria-label={tr("Zoom in", "확대", "Acercar")}
          title={tr("Zoom in", "확대", "Acercar")}
          disabled={zoom === 5}
          onClick={() => changeZoom(0.25)}
        >
          <Add />
        </button>
        <button
          type="button"
          title={tr("Invert", "반전", "Invertir")}
          aria-pressed={invert}
          onClick={() => setInvert(!invert)}
        >
          <Contrast />
          {tr("Invert", "반전", "Invertir")}
        </button>
        <button
          type="button"
          title={tr("Reset", "초기화", "Restablecer")}
          onClick={reset}
        >
          <RestartAlt />
          {tr("Reset", "초기화", "Restablecer")}
        </button>
        <button
          type="button"
          style={{ marginLeft: "auto" }}
          aria-label={tr("Fullscreen", "전체 화면", "Pantalla completa")}
          title={tr("Fullscreen", "전체 화면", "Pantalla completa")}
          aria-pressed={expanded}
          onClick={() => setExpanded(!expanded)}
        >
          {expanded ? <FullscreenExit /> : <Fullscreen />}
        </button>
      </div>
      <div className={pair ? "ms-panes ms-pair" : "ms-panes"}>
        {(pair ? [0, 1] : [0]).map((index) => (
          <div
            key={index}
            className="ms-film"
            onDoubleClick={() => changeZoom(zoom > 1 ? 1 - zoom : 1)}
            style={{
              cursor: zoom > 1 ? "grab" : "default",
              touchAction: zoom > 1 ? "none" : "auto",
            }}
            onPointerDown={(e) => {
              if (zoom > 1 && e.isPrimary) {
                e.currentTarget.setPointerCapture(e.pointerId);
                drag.current = { x: e.clientX - pan.x, y: e.clientY - pan.y };
              }
            }}
            onLostPointerCapture={() => {
              drag.current = null;
            }}
            onPointerMove={(e) => {
              if (!drag.current || !e.isPrimary) return;
              const clamp = (n: number, size: number) =>
                Math.sign(n) * Math.min(Math.abs(n), (size * (zoom - 1)) / 2);
              setPan({
                x: clamp(
                  e.clientX - drag.current.x,
                  e.currentTarget.clientWidth,
                ),
                y: clamp(
                  e.clientY - drag.current.y,
                  e.currentTarget.clientHeight,
                ),
              });
            }}
          >
            <div
              style={{
                position: "absolute",
                inset: 0,
                transform,
                filter: invert ? "invert(1)" : "none",
              }}
            >
              {frame ? (
                <canvas
                  ref={index ? secondCanvas : canvas}
                  aria-label="DICOM X-ray"
                  width={frame.cols}
                  height={frame.rows}
                />
              ) : (
                <img src={imageUrl} alt="X-ray" draggable={false} />
              )}
            </div>
            {hasMap && overlay && (!pair || index === 1) && (
              <div
                style={{
                  position: "absolute",
                  inset: 0,
                  clipPath: split
                    ? "inset(0 0 0 " + position + "%)"
                    : undefined,
                }}
              >
                <img
                  src={gradCamUrl!}
                  style={{ opacity: opacity / 100, transform }}
                  alt="Grad-CAM"
                />
              </div>
            )}
            {split && (
              <div className="ms-divider" style={{ left: position + "%" }} />
            )}
            <small>
              {pair
                ? index
                  ? "Grad-CAM"
                  : intl.formatMessage({ id: "view_original" })
                : split
                  ? intl.formatMessage({ id: "view_original" }) + " | Grad-CAM"
                  : (frame ? frame.modality + " · " + frame.view : "X-RAY") +
                    (studyId ? " / " + studyId : "")}
            </small>
          </div>
        ))}
      </div>
      {split && (
        <div className="ms-levels">
          {slider(
            tr("Comparison position", "비교 위치", "Posición de comparación"),
            position,
            0,
            100,
            setPosition,
          )}
        </div>
      )}
      {!hasMap && <p>{intl.formatMessage({ id: "gradcam_not_applicable" })}</p>}
      {failed && (
        <p role="alert">
          DICOM windowing unavailable. Showing the saved preview.
        </p>
      )}
      {hasMap && (
        <div className="ms-tools">
          <button
            type="button"
            aria-pressed={!overlay}
            onClick={() => choose("off", false)}
          >
            {intl.formatMessage({ id: "view_original" })}
          </button>
          <button
            type="button"
            aria-pressed={overlay && compare === "off"}
            onClick={() => choose("off")}
          >
            Grad-CAM
          </button>
          <button
            type="button"
            aria-pressed={split}
            onClick={() => choose("split")}
          >
            {tr("Split", "분할 비교", "Dividir")}
          </button>
          <button
            type="button"
            aria-pressed={pair}
            onClick={() => choose("pair")}
          >
            {tr("Side by side", "나란히 비교", "En paralelo")}
          </button>
          {overlay && gradCamMeta && (
            <span>
              {gradCamMeta.finding} · {intl.formatNumber(gradCamMeta.confidence, { style: "percent", maximumFractionDigits: 2 })}
            </span>
          )}
        </div>
      )}
      <div className="ms-levels">
        {frame && (
          <>
            {slider(
              tr("Width", "창 너비", "Ancho"),
              width,
              1,
              Math.max(frame.width, frame.span * 2 + 1),
              setWidth,
            )}
            {slider(
              tr("Level", "창 중심", "Nivel"),
              center,
              Math.min(frame.offset, frame.center) - 1,
              Math.max(frame.offset + frame.span, frame.center) + 1,
              setCenter,
            )}
          </>
        )}
        {hasMap &&
          overlay &&
          slider(
            tr("Opacity %", "투명도 조절 (%)", "Opacidad %"),
            opacity,
            0,
            100,
            setOpacity,
          )}
      </div>
      {frame && (
        <div className="ms-meta">
          <span>
            CHEST · {frame.cols} × {frame.rows}
          </span>
          <span>
            {frame.bits} bit · {frame.photo}
          </span>
          {frame.spacing && <span>{frame.spacing.join(" × ")} mm/px</span>}
          <span>
            {tr("Study date withheld", "검사일 비공개", "Fecha oculta")}
          </span>
        </div>
      )}
      {hasMap && overlay && (
        <p>{intl.formatMessage({ id: "gradcam_disclaimer" })}</p>
      )}
    </div>
  );
}
