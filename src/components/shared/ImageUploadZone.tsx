import ShieldOutlined from "@mui/icons-material/ShieldOutlined";
import CloudUploadOutlined from "@mui/icons-material/CloudUploadOutlined";
import { uploadName } from "../../utils/uploadPolicy";
import { useRef, useState } from "react";
import { Box, Typography } from "@mui/material";
import { useIntl } from "react-intl";

interface ImageUploadZoneProps {
  imageUrl: string | null;
  onImageChange: (url: string | null, file: File | null) => void;
  label?: string;
  disabled?: boolean;
  onPreviewError: () => void;
  onBusy: (busy: boolean) => void;
  fillHeight?: boolean;
}

const ImageUploadZone = ({
  imageUrl,
  onImageChange,
  label,
  fillHeight = false,
  disabled,
  onPreviewError,
  onBusy,
}: ImageUploadZoneProps) => {
  const intl = useIntl();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const [checking, setChecking] = useState(false);
  const [error, setError] = useState("");
  const ko = intl.locale === "ko";
  const es = intl.locale === "es";
  const select = async (file?: File) => {
    if (!file || disabled) return;
    onImageChange(null, null);
    setChecking(true);
    onBusy(true);
    setError("");
    try {
      const dicom =
        /\.dcm$/i.test(file.name) || file.type === "application/dicom";
      if (!file.size)
        throw new Error(
          ko ? "빈 파일입니다." : es ? "Archivo vacío." : "The file is empty.",
        );
      if (file.size > 32 * 1024 * 1024)
        throw new Error(
          ko
            ? "32 MiB 이하의 파일을 선택하세요."
            : es
              ? "Máximo 32 MiB."
              : "Maximum file size is 32 MiB.",
        );
      if (
        !dicom &&
        !["image/png", "image/jpeg", "image/webp", "image/gif"].includes(
          file.type,
        )
      ) {
        throw new Error(
          ko
            ? "DICOM, PNG, JPEG, 정적 GIF 또는 WebP를 선택하세요."
            : es
              ? "Seleccione DICOM, PNG, JPEG, GIF estático o WebP."
              : "Select DICOM, PNG, JPEG, static GIF or WebP.",
        );
      }
      // Use the same bytes even if the source file changes after preview.
      const snapshot = new File([await file.arrayBuffer()], uploadName(file), {
        type: file.type,
      });
      const body = new FormData();
      body.append("file", snapshot);
      const endpoint = dicom ? "dicom-preview" : "image-preview";
      const response = await fetch("/api/studies/" + endpoint, {
        method: "POST",
        body,
      });
      if (!response.ok) {
        const detail = (await response.json().catch(() => null))?.detail;
        throw new Error(
          typeof detail === "string" ? detail : "Image validation failed.",
        );
      }
      const source = await response.blob();
      const url = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error("Cannot read image"));
        reader.readAsDataURL(source);
      });
      onImageChange(url, snapshot);
    } catch (err) {
      onPreviewError();
      setError(err instanceof Error ? err.message : "Preview unavailable");
    } finally {
      setChecking(false);
      onBusy(false);
    }
  };

  return (
    <Box
      sx={
        fillHeight
          ? {
              flex: 1,
              minHeight: 240,
              display: "flex",
              flexDirection: "column",
            }
          : undefined
      }
    >
      {label && (
        <Typography
          variant="subtitle1"
          sx={{ mb: 1, color: "var(--color-navy)" }}
        >
          {label}
        </Typography>
      )}
      <Box
        sx={{
          display: "flex",
          alignItems: "flex-start",
          gap: 1,
          p: 1.25,
          mb: 1.5,
          borderRadius: 1,
          bgcolor: "action.hover",
        }}
      >
        <ShieldOutlined color="secondary" fontSize="small" />
        <Typography variant="body2">
          {intl.formatMessage({ id: "upload_privacy" })}
        </Typography>
      </Box>
      <Box
        role="button"
        aria-label={intl.formatMessage({
          id: checking ? "validating" : "upload_hint",
        })}
        aria-busy={checking}
        tabIndex={0}
        aria-disabled={disabled}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            fileInputRef.current?.click();
          }
        }}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          void select(e.dataTransfer.files[0]);
        }}
        onDragOver={(e) => e.preventDefault()}
        onClick={() => fileInputRef.current?.click()}
        onDragEnter={() => setIsDragging(true)}
        onDragLeave={() => setIsDragging(false)}
        sx={{
          border: "2px dashed",
          borderColor: isDragging ? "primary.main" : "divider",
          bgcolor: imageUrl
            ? "#0b1627"
            : isDragging
              ? "action.selected"
              : "background.default",
          "&:hover": { borderColor: "primary.main" },
          ...(fillHeight ? { flex: 1, minHeight: 200 } : { height: 360 }),
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          cursor: "pointer",
          textAlign: "center",
          px: 2,
          overflow: "hidden",
          borderRadius: 1,
        }}
      >
        {imageUrl ? (
          <Box
            component="img"
            src={imageUrl}
            alt="X-ray"
            sx={{
              maxWidth: "100%",
              maxHeight: "min(48vh, 450px)",
              objectFit: "contain",
            }}
          />
        ) : (
          <Typography color="textSecondary">
            <CloudUploadOutlined
              sx={{
                display: "block",
                mx: "auto",
                mb: 1.5,
                color: "primary.main",
                fontSize: 44,
              }}
            />
            {checking
              ? intl.formatMessage({ id: "validating" })
              : intl.formatMessage({ id: "upload_hint" })}
          </Typography>
        )}
        <input
          ref={fileInputRef}
          type="file"
          disabled={disabled}
          accept=".dcm,application/dicom,image/jpeg,image/png,image/gif,image/webp"
          style={{ display: "none" }}
          onChange={(e) => {
            void select(e.currentTarget.files?.[0]);
            e.currentTarget.value = "";
          }}
        />
      </Box>
      <Box
        display="flex"
        gap={0.75}
        alignItems="center"
        flexWrap="wrap"
        mt={1.5}
      >
        {["DICOM (DX/CR · AP/PA)", "JPEG", "PNG", "WebP", "GIF"].map(
          (format) => (
            <Typography
              key={format}
              variant="caption"
              sx={{
                px: 1,
                py: 0.25,
                borderRadius: 0.6,
                fontWeight: 600,
                bgcolor: "action.hover",
              }}
            >
              {format}
            </Typography>
          ),
        )}
        <Typography variant="body2" color="text.secondary">
          {intl.formatMessage({ id: "upload_limits" })}
        </Typography>
      </Box>
      {error && (
        <Typography role="alert" color="error">
          {error}
        </Typography>
      )}
    </Box>
  );
};

export default ImageUploadZone;
