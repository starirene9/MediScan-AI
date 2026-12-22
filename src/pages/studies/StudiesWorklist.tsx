import { useEffect, useState } from "react";
import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Drawer,
  IconButton,
  Paper,
  Stack,
  Tooltip,
  Typography,
  useMediaQuery,
  TextField,
} from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import CloseIcon from "@mui/icons-material/Close";
import { useDispatch, useSelector } from "react-redux";
import { useIntl } from "react-intl";
import { filterStudies } from "./worklistFilters";
import { useNavigate, useSearchParams } from "react-router-dom";
import { AppDispatch, RootState } from "../../store/store";
import {
  fetchStudiesData,
  removeStudy,
  selectStudy,
  submitClinicalReview,
  updateStudyFields,
} from "../../features/studies/studies-slice";
import SearchFilter from "../../components/shared/SearchFilter";
import StudiesTable from "./StudiesTable";
import StudyDetailCard from "./StudyDetailCard";
import StudyEditDialog, { StudyEditValues } from "./StudyEditDialog";
import useDemoMode from "../../hooks/useDemoMode";

const StudiesWorklist = () => {
  const useBottomSheet = useMediaQuery("(max-width: 899px)");
  const isMobile = useMediaQuery("(max-width: 1399px)");
  const [params, setParams] = useSearchParams();
  const choices = {
    pending: "review_badge_pending",
    accepted: "review_badge_accepted",
    overridden: "overridden",
    abnormal: "stat_abnormal",
  };
  const status = Object.keys(choices).includes(params.get("status") ?? "")
    ? params.get("status")!
    : "";
  const period = Number(params.get("days"));
  const days = [7, 30, 90].includes(period) ? period : 0;
  const score = params.get("sort") === "score";
  const update = (key: string, value: string) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (value) next.set(key, value);
        else next.delete(key);
        return next;
      },
      { replace: true },
    );
  const [searchTerm, setSearchTerm] = useState("");
  const [editOpen, setEditOpen] = useState(false);
  const [deleteStudyId, setDeleteStudyId] = useState<string | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const dispatch = useDispatch<AppDispatch>();
  const navigate = useNavigate();
  const { studies, selectedStudyId, mutating } = useSelector(
    (state: RootState) => state.studies,
  );
  const intl = useIntl();
  const demoMode = useDemoMode();
  const rows = filterStudies(
    Object.values(studies),
    searchTerm,
    status,
    days,
    score,
  );
  const activeId = rows.some((row) => row.id === selectedStudyId)
    ? selectedStudyId
    : (rows[0]?.id ?? null);
  const selectedStudy = selectedStudyId
    ? (studies[selectedStudyId] ?? null)
    : null;

  useEffect(() => {
    dispatch(fetchStudiesData());
  }, [dispatch]);

  useEffect(() => {
    if (isMobile) return;
    if (!selectedStudyId && Object.keys(studies).length > 0) {
      dispatch(selectStudy(Object.keys(studies)[0]));
    }
  }, [dispatch, isMobile, studies, selectedStudyId]);

  useEffect(() => {
    if (!isMobile) {
      setDrawerOpen(false);
    }
  }, [isMobile]);

  useEffect(() => {
    if (drawerOpen && selectedStudyId && !studies[selectedStudyId]) {
      setDrawerOpen(false);
    }
  }, [drawerOpen, selectedStudyId, studies]);

  const handleSelectStudy = (id: string) => {
    dispatch(selectStudy(id));
    if (isMobile) {
      setDrawerOpen(true);
    }
  };

  const handleSaveEdit = async (values: StudyEditValues) => {
    if (!selectedStudy) return;
    await dispatch(
      updateStudyFields(
        demoMode
          ? { id: selectedStudy.id, notes: values.notes }
          : { id: selectedStudy.id, ...values },
      ),
    ).unwrap();
    dispatch(selectStudy(selectedStudy.id));
    setEditOpen(false);
    setDrawerOpen(false);
  };

  const handleSubmitReview = async (payload: {
    decision: "accepted" | "overridden";
    finalLabel?: string;
    note?: string;
  }) => {
    if (!selectedStudy) return;
    await dispatch(
      submitClinicalReview({
        id: selectedStudy.id,
        decision: payload.decision,
        finalLabel: payload.finalLabel,
        note: payload.note,
      }),
    ).unwrap();
    dispatch(selectStudy(selectedStudy.id));
    setEditOpen(false);
    setDrawerOpen(false);
  };

  const handleDeleteRequest = (id: string) => {
    setDeleteStudyId(id);
  };

  const handleDeleteConfirm = async () => {
    if (!deleteStudyId) return;
    await dispatch(removeStudy(deleteStudyId)).unwrap();
    setDeleteStudyId(null);
    if (isMobile) {
      setDrawerOpen(false);
    }
  };

  const detailCard = (
    <StudyDetailCard
      selectedStudyId={activeId}
      onEdit={() => {
        if (activeId) dispatch(selectStudy(activeId));
        setEditOpen(true);
      }}
      onDelete={
        demoMode ? undefined : () => activeId && handleDeleteRequest(activeId)
      }
    />
  );

  return (
    <Box
      sx={{
        display: "flex",
        flexDirection: "column",
        height: "100%",
        minHeight: { xs: 620, sm: 500 },
        minWidth: 0,
        maxWidth: "100%",
        overflow: "hidden",
        gap: 1,
      }}
    >
      <Box
        sx={{
          flex: "0 0 auto",
          minHeight: 0,
          flexShrink: 0,
          display: "flex",
          flexDirection: "column",
          gap: 1.75,
        }}
      >
        <Stack
          direction={{ xs: "column", sm: "row" }}
          spacing={1.5}
          alignItems={{ xs: "stretch", sm: "center" }}
          justifyContent="space-between"
          sx={{ minHeight: 0 }}
        >
          <Typography variant="h6" noWrap sx={{ color: "var(--color-navy)" }}>
            {intl.formatMessage({ id: "studies_worklist" })}
          </Typography>
          <Button
            variant="contained"
            size="small"
            startIcon={<AddIcon />}
            onClick={() => navigate("/upload")}
            sx={{ flexShrink: 0 }}
          >
            {intl.formatMessage({ id: "create_study" })}
          </Button>
        </Stack>

        <Box
          sx={{
            display: "grid",
            gap: 1,
            gridTemplateColumns: {
              xs: "1fr 1fr",
              sm: "minmax(0,1fr) 192px 142px",
            },
          }}
        >
          <Box sx={{ gridColumn: { xs: "1/-1", sm: "auto" } }}>
            <SearchFilter
              searchTerm={searchTerm}
              setSearchTerm={setSearchTerm}
              label={intl.formatMessage({ id: "search_studies" })}
              placeholder={intl.formatMessage({
                id: "search_studies_placeholder",
              })}
            />
          </Box>
          <TextField
            select
            size="small"
            label={intl.formatMessage({ id: "clinical_review" })}
            value={status}
            onChange={(e) => update("status", e.target.value)}
            SelectProps={{ native: true }}
            InputLabelProps={{ shrink: true }}
          >
            <option value="">{intl.formatMessage({ id: "all_status" })}</option>
            {Object.entries(choices).map(([value, key]) => (
              <option value={value} key={value}>
                {intl.formatMessage({ id: key })}
              </option>
            ))}
          </TextField>
          <TextField
            select
            size="small"
            label={intl.formatMessage({ id: "uploaded_at" })}
            value={days}
            onChange={(e) =>
              update("days", e.target.value === "0" ? "" : e.target.value)
            }
            SelectProps={{ native: true }}
            InputLabelProps={{ shrink: true }}
          >
            <option value="0">{intl.formatMessage({ id: "all_dates" })}</option>
            {[7, 30, 90].map((n) => (
              <option value={n} key={n}>
                {intl.formatMessage({ id: "filter_days" }, { days: n })}
              </option>
            ))}
          </TextField>
        </Box>
        {score && (
          <Button
            size="small"
            sx={{ alignSelf: "flex-start" }}
            onClick={() => update("sort", "")}
          >
            {intl.formatMessage({ id: "confidence_order" })} ×
          </Button>
        )}
      </Box>

      <Box
        sx={{
          display: "flex",
          flexDirection: { xs: "column", md: "row" },
          gap: 1.5,
          flex: "1 1 auto",
          minHeight: 0,
          minWidth: 0,
          overflow: "hidden",
        }}
      >
        <Paper
          sx={{
            flex: { xs: "1 1 auto", md: "2 1 0" },
            minWidth: 0,
            minHeight: 0,
            p: 2,
            display: "flex",
            flexDirection: "column",
            overflow: "hidden",
          }}
        >
          <StudiesTable
            key={JSON.stringify([searchTerm, status, days, score])}
            filtered={rows}
            activeId={activeId}
            onSelectStudy={handleSelectStudy}
            onEditStudy={(id) => {
              dispatch(selectStudy(id));
              setEditOpen(true);
            }}
            onDeleteStudy={demoMode ? undefined : handleDeleteRequest}
          />
        </Paper>

        {!isMobile && (
          <Paper
            sx={{
              flex: "1 1 0",
              minWidth: 0,
              minHeight: 0,
              p: 2,
              display: "flex",
              flexDirection: "column",
              overflowY: "auto",
            }}
          >
            {detailCard}
          </Paper>
        )}
      </Box>

      <Drawer
        anchor={useBottomSheet ? "bottom" : "right"}
        open={isMobile && drawerOpen && Boolean(selectedStudyId)}
        onClose={() => setDrawerOpen(false)}
        PaperProps={{
          sx: {
            width: useBottomSheet ? "100%" : 400,
            maxHeight: useBottomSheet ? "90dvh" : "100dvh",
            borderTopLeftRadius: 16,
            borderTopRightRadius: useBottomSheet ? 16 : 0,
            px: 2,
            pt: 1,
            pb: 2,
            overflow: "hidden",
            display: "flex",
            flexDirection: "column",
          },
        }}
      >
        <Box
          sx={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            mb: 1,
            flexShrink: 0,
          }}
        >
          <Box
            sx={{
              display: useBottomSheet ? "block" : "none",
              width: 40,
              height: 4,
              borderRadius: 2,
              bgcolor: "action.disabled",
              mb: 1,
            }}
          />
          <Box
            sx={{
              width: "100%",
              display: "flex",
              alignItems: "center",
              justifyContent: "flex-end",
            }}
          >
            <Tooltip title={intl.formatMessage({ id: "close" })}>
              <IconButton
                size="small"
                onClick={() => setDrawerOpen(false)}
                aria-label={intl.formatMessage({ id: "close" })}
              >
                <CloseIcon fontSize="small" />
              </IconButton>
            </Tooltip>
          </Box>
        </Box>
        <Box sx={{ flex: "1 1 auto", minHeight: 0, overflowY: "auto" }}>
          {detailCard}
        </Box>
      </Drawer>

      <StudyEditDialog
        open={editOpen}
        study={selectedStudy}
        saving={mutating}
        patientFieldsLocked={demoMode}
        onClose={() => setEditOpen(false)}
        onSave={handleSaveEdit}
        onSubmitReview={handleSubmitReview}
      />

      <Dialog
        open={Boolean(deleteStudyId)}
        onClose={() => !mutating && setDeleteStudyId(null)}
        fullWidth
        maxWidth="xs"
      >
        <DialogTitle>{intl.formatMessage({ id: "delete_study" })}</DialogTitle>
        <DialogContent>
          <Typography>
            {intl.formatMessage(
              { id: "confirm_delete_study" },
              { id: deleteStudyId ?? "" },
            )}
          </Typography>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setDeleteStudyId(null)} disabled={mutating}>
            {intl.formatMessage({ id: "cancel" })}
          </Button>
          <Button
            variant="contained"
            color="error"
            disabled={mutating}
            onClick={handleDeleteConfirm}
          >
            {intl.formatMessage({ id: "delete_study" })}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default StudiesWorklist;
