import LoadError from "../../components/shared/LoadError";
import { useState } from "react";
import {
  Box,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TablePagination,
  Typography,
  LinearProgress,
  useTheme,
  useMediaQuery,
  Card,
  Divider,
  IconButton,
  Menu,
  MenuItem,
  Chip,
} from "@mui/material";
import EditIcon from "@mui/icons-material/Edit";
import DeleteIcon from "@mui/icons-material/Delete";
import { useSelector, useDispatch } from "react-redux";
import { RootState, AppDispatch } from "../../store/store";
import { fetchStudiesData } from "../../features/studies/studies-slice";
import MoreHoriz from "@mui/icons-material/MoreHoriz";
import type { Study } from "../../types/study";
import { useIntl } from "react-intl";

interface StudiesTableProps {
  filtered: Study[];
  activeId: string | null;
  onSelectStudy: (id: string) => void;
  onEditStudy?: (id: string) => void;
  onDeleteStudy?: (id: string) => void;
}

const patientNameFontSize = (name: string) => {
  if (name.length > 32) return "0.6875rem";
  if (name.length > 22) return "0.75rem";
  if (name.length > 16) return "0.8125rem";
  return "0.875rem";
};

const PatientNameText = ({ name }: { name: string }) => (
  <Typography
    component="span"
    sx={{
      display: "block",
      fontSize: patientNameFontSize(name),
      lineHeight: 1.35,
      wordBreak: "break-word",
      overflowWrap: "anywhere",
      whiteSpace: "normal",
    }}
  >
    {name}
  </Typography>
);

const StudiesTable = ({
  filtered,
  activeId,
  onSelectStudy,
  onEditStudy,
  onDeleteStudy,
}: StudiesTableProps) => {
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down("md"));
  const intl = useIntl();
  const dispatch = useDispatch<AppDispatch>();
  const { loading, error } = useSelector((state: RootState) => state.studies);

  const [menu, setMenu] = useState<{ anchor: HTMLElement; id: string } | null>(
    null,
  );
  const currentPage = Math.min(
    page,
    Math.max(0, Math.ceil(filtered.length / rowsPerPage) - 1),
  );
  const msg = (id: string) => intl.formatMessage({ id });
  if (loading) return <LinearProgress />;
  if (error) return <LoadError error={error} retry={() => dispatch(fetchStudiesData())} />;

  if (filtered.length === 0) {
    return (
      <Typography color="textSecondary" sx={{ p: 2, textAlign: "center" }}>
        {intl.formatMessage({ id: "no_studies_found" })}
      </Typography>
    );
  }

  return (
    <Box
      sx={{
        display: "flex",
        flexDirection: "column",
        height: "100%",
        minHeight: 0,
        minWidth: 0,
        overflow: "hidden",
      }}
    >
      <Typography variant="subtitle1" sx={{ mb: 1, flexShrink: 0 }}>
        {intl.formatMessage({ id: "studies_list" })}
        <Typography
          component="span"
          variant="body2"
          color="textSecondary"
          sx={{ ml: 1 }}
        >
          ({filtered.length})
        </Typography>
      </Typography>

      <Card
        variant="outlined"
        sx={{
          flex: 1,
          minHeight: 0,
          minWidth: 0,
          display: "flex",
          flexDirection: "column",
          overflow: "hidden",
        }}
      >
        <TableContainer
          sx={{ flex: 1, minHeight: 0, overflowY: "auto", overflowX: "hidden" }}
        >
          <Table
            className="ms-studies"
            stickyHeader
            size="small"
            sx={{
              tableLayout: "fixed",
              "& th": { fontWeight: 700 },
              "& td": { verticalAlign: "middle" },
              width: "100%",
            }}
          >
            <TableHead>
              <TableRow>
                <TableCell sx={{ width: "24%" }}>
                  {msg("patient_name")}
                </TableCell>
                {!isMobile && (
                  <TableCell sx={{ width: "16%" }}>
                    {msg("uploaded_at")}
                  </TableCell>
                )}
                <TableCell sx={{ width: "21%" }}>{msg("ai_result")}</TableCell>
                <TableCell sx={{ width: "23%" }}>
                  {msg("clinical_review")}
                </TableCell>
                <TableCell align="center">{msg("actions")}</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {filtered
                .slice(
                  currentPage * rowsPerPage,
                  (currentPage + 1) * rowsPerPage,
                )
                .map((study) => (
                  <TableRow
                    key={study.id}
                    tabIndex={0}
                    onKeyDown={(event) => {
                      if (
                        event.target === event.currentTarget &&
                        event.key === "Enter"
                      )
                        onSelectStudy(study.id);
                    }}
                    hover
                    selected={study.id === activeId}
                    onClick={() => onSelectStudy(study.id)}
                    sx={{
                      cursor: "pointer",
                      verticalAlign: "top",
                      "&.Mui-selected": {
                        backgroundColor: `${theme.palette.primary.main}15`,
                      },
                    }}
                  >
                    <TableCell>
                      <PatientNameText name={study.patientName} />
                      <Typography
                        variant="caption"
                        color="text.secondary"
                        sx={{ overflowWrap: "anywhere" }}
                      >
                        {study.id}
                      </Typography>
                      {isMobile && (
                        <Typography display="block" variant="caption">
                          {intl.formatDate(study.uploadedAt, {
                            month: "short",
                            day: "numeric",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </Typography>
                      )}
                    </TableCell>
                    {!isMobile && (
                      <TableCell>
                        {intl.formatDate(study.uploadedAt, {
                          month: "short",
                          day: "numeric",
                        })}
                        <Typography
                          display="block"
                          variant="caption"
                          color="text.secondary"
                        >
                          {intl.formatTime(study.uploadedAt)}
                        </Typography>
                      </TableCell>
                    )}
                    <TableCell>
                      <Typography variant="body2" fontWeight={600}>
                        {study.prediction.label.replace(/_/g, " ")}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {Math.round(study.prediction.confidence * 100)}%
                      </Typography>
                    </TableCell>
                    <TableCell>
                      {study.review?.decision === "overridden" ? (
                        <Chip
                          size="small"
                          color="warning"
                          label={intl.formatMessage(
                            { id: "review_badge_overridden" },
                            {
                              label: study.review.finalLabel.replace(/_/g, " "),
                            },
                          )}
                          sx={{ fontWeight: 600 }}
                        />
                      ) : study.review?.decision === "accepted" ? (
                        <Chip
                          size="small"
                          color="success"
                          label={intl.formatMessage({
                            id: "review_badge_accepted",
                          })}
                          sx={{ fontWeight: 600 }}
                        />
                      ) : (
                        <Chip
                          size="small"
                          color="info"
                          variant="outlined"
                          label={intl.formatMessage({
                            id: "review_badge_pending",
                          })}
                          sx={{ fontWeight: 600 }}
                        />
                      )}
                    </TableCell>
                    <TableCell
                      align="center"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <IconButton
                        aria-label={msg("actions") + " · " + study.id}
                        aria-haspopup="menu"
                        aria-expanded={menu?.id === study.id}
                        onClick={(e) =>
                          setMenu({ anchor: e.currentTarget, id: study.id })
                        }
                      >
                        <MoreHoriz />
                      </IconButton>
                    </TableCell>
                  </TableRow>
                ))}
            </TableBody>
          </Table>
        </TableContainer>
        <Menu
          anchorEl={menu?.anchor}
          open={!!menu}
          onClose={() => setMenu(null)}
        >
          {onEditStudy && (
            <MenuItem
              onClick={() => {
                if (menu) onEditStudy(menu.id);
                setMenu(null);
              }}
            >
              <EditIcon fontSize="small" sx={{ mr: 1 }} />
              {msg("edit_study")}
            </MenuItem>
          )}
          {onDeleteStudy && (
            <MenuItem
              sx={{ color: "error.main" }}
              onClick={() => {
                if (menu) onDeleteStudy(menu.id);
                setMenu(null);
              }}
            >
              <DeleteIcon fontSize="small" sx={{ mr: 1 }} />
              {msg("delete_study")}
            </MenuItem>
          )}
        </Menu>
        <Divider />
        <TablePagination
          component="div"
          count={filtered.length}
          page={currentPage}
          rowsPerPage={rowsPerPage}
          onPageChange={(_, p) => setPage(p)}
          onRowsPerPageChange={(e) => {
            setRowsPerPage(parseInt(e.target.value, 10));
            setPage(0);
          }}
          rowsPerPageOptions={isMobile ? [rowsPerPage] : [5, 10, 25]}
          sx={{ flexShrink: 0, overflow: "hidden" }}
        />
      </Card>
    </Box>
  );
};

export default StudiesTable;
