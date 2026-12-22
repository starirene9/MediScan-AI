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
      if (canvas.current) paint(canvas.current, frame, width, center);
    });
    return () => cancelAnimationFrame(id);
  }, [frame, width, center]);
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
          disabled={zoom === 1}
          onClick={() => changeZoom(-0.25)}
        >
          <Remove />
        </button>
        <span>{zoom * 100}%</span>
        <button
          type="button"
          aria-label={tr("Zoom in", "확대", "Acercar")}
          disabled={zoom === 5}
          onClick={() => changeZoom(0.25)}
        >
          <Add />
        </button>
        <button
          type="button"
          aria-pressed={invert}
          onClick={() => setInvert(!invert)}
        >
          <Contrast />
          {tr("Invert", "반전", "Invertir")}
        </button>
        <button type="button" onClick={reset}>
          <RestartAlt />
          {tr("Reset", "초기화", "Restablecer")}
        </button>
        <button
          type="button"
          style={{ marginLeft: "auto" }}
          aria-label={tr("Fullscreen", "전체 화면", "Pantalla completa")}
          aria-pressed={expanded}
          onClick={() => setExpanded(!expanded)}
        >
          {expanded ? <FullscreenExit /> : <Fullscreen />}
        </button>
      </div>
      <div
        className="ms-film"
        style={{
          cursor: zoom > 1 ? "grab" : "default",
          touchAction: zoom > 1 ? "none" : "auto",
        }}
        onPointerDown={(e) => {
          if (zoom > 1) {
            e.currentTarget.setPointerCapture(e.pointerId);
            drag.current = { x: e.clientX - pan.x, y: e.clientY - pan.y };
          }
        }}
        onLostPointerCapture={() => {
          drag.current = null;
        }}
        onPointerMove={(e) => {
          if (!drag.current) return;
          const clamp = (n: number, size: number) =>
            Math.sign(n) * Math.min(Math.abs(n), (size * (zoom - 1)) / 2);
          setPan({
            x: clamp(e.clientX - drag.current.x, e.currentTarget.clientWidth),
            y: clamp(e.clientY - drag.current.y, e.currentTarget.clientHeight),
          });
        }}
      >
        <div
          style={{
            position: "absolute",
            inset: 0,
            transform:
              "translate(" + pan.x + "px," + pan.y + "px) scale(" + zoom + ")",
          }}
        >
          <div
            style={{
              position: "absolute",
              inset: 0,
              filter: invert ? "invert(1)" : "none",
            }}
          >
            {frame ? (
              <canvas
                ref={canvas}
                aria-label="DICOM X-ray"
                width={frame.cols}
                height={frame.rows}
              />
            ) : (
              <img src={imageUrl} alt="X-ray" draggable={false} />
            )}
          </div>
          {hasMap && overlay && (
            <img
              src={gradCamUrl!}
              style={{ opacity: opacity / 100 }}
              alt="Grad-CAM"
            />
          )}
        </div>
        <small>
          {frame ? frame.modality + "  ·  " + frame.view : "X-RAY"}{" "}
          {studyId && " / " + studyId}
        </small>
      </div>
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
            onClick={() => setOverlay(false)}
          >
            {intl.formatMessage({ id: "view_original" })}
          </button>
          <button
            type="button"
            aria-pressed={overlay}
            onClick={() => setOverlay(true)}
          >
            Grad-CAM
          </button>
          {overlay && gradCamMeta && (
            <span>
              {gradCamMeta.finding} · {Math.round(gradCamMeta.confidence * 100)}
              %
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
