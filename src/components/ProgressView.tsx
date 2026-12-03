import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Archive,
  CheckCircle2,
  Download,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { DrillId, LabStorage, ProfileTrainingData } from '../types/ergo';
import {
  DRILL_CATALOG,
  exportAllProfilesZip,
  exportSessionsAsCsv,
  getActiveProfileData,
  getAxisMasteryMap,
  getPolygonShapeLabel,
  getSupportedDrillsForProfile,
  INPUT_PROFILE_CATALOG,
  isSessionQualifiedPass,
  sanitizeSelectedRadarAxes,
  selectSmartDailyCircuitDrills,
  validateAndParseProfileImport,
  type ValidatedProfileImport,
} from '../utils/storage';
import { DrillIcon } from './DrillIcon';
import { RadarAxisSelector, RadarChart } from './RadarChart';

interface ProgressViewProps {
  storage: LabStorage;
  onChangeRadarAxes: (axes: DrillId[]) => void;
  onResetProfileData: () => void;
  onImportProfileData: (profileData: ProfileTrainingData) => void;
}

function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export const ProgressView: React.FC<ProgressViewProps> = ({
  storage,
  onChangeRadarAxes,
  onResetProfileData,
  onImportProfileData,
}) => {
  const [confirmReset, setConfirmReset] = useState(false);
  const [zipExporting, setZipExporting] = useState(false);
  const [pendingImport, setPendingImport] = useState<ValidatedProfileImport | null>(
    null
  );
  const [backupDownloaded, setBackupDownloaded] = useState(false);
  const [importFeedback, setImportFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const profileData = getActiveProfileData(storage);
  const profileMeta = INPUT_PROFILE_CATALOG[storage.activeProfileId];
  const supportedDrills = getSupportedDrillsForProfile(storage.activeProfileId);

  useEffect(() => {
    if (!pendingImport) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPendingImport(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [pendingImport]);

  const handleDownloadCsv = (suffix = '') => {
    const csv = exportSessionsAsCsv(profileData.sessions, storage.activeProfileId);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const dateStamp = new Date().toISOString().slice(0, 10);
    triggerBlobDownload(
      blob,
      `ergoaxis_${storage.activeProfileId}${suffix}_${dateStamp}.csv`
    );
  };

  const handleDownloadAllProfilesZip = async () => {
    if (zipExporting) return;
    setZipExporting(true);
    try {
      const zipBlob = await exportAllProfilesZip(storage);
      const dateStamp = new Date().toISOString().slice(0, 10);
      triggerBlobDownload(zipBlob, `ergoaxis_all_profiles_${dateStamp}.zip`);
    } finally {
      setZipExporting(false);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setImportFeedback(null);
    try {
      const text = await file.text();
      const validation = validateAndParseProfileImport(
        file.name,
        text,
        storage.activeProfileId
      );
      if (!validation.valid) {
        setImportFeedback({
          type: 'error',
          message: validation.error,
        });
        return;
      }

      setBackupDownloaded(false);
      setPendingImport(validation.data);
    } catch {
      setImportFeedback({
        type: 'error',
        message: 'Could not read the selected file.',
      });
    }
  };

  const handleDownloadBackup = () => {
    handleDownloadCsv('_backup');
    setBackupDownloaded(true);
  };

  const handleApplyImport = (withBackupFirst: boolean) => {
    if (!pendingImport) return;
    if (withBackupFirst && !backupDownloaded) {
      handleDownloadCsv('_backup');
    }
    onImportProfileData(pendingImport.profileData);
    setImportFeedback({
      type: 'success',
      message: `Imported ${pendingImport.sessionsCount} validated session${
        pendingImport.sessionsCount === 1 ? '' : 's'
      } into ${profileMeta.label}${
        pendingImport.warnings.length > 0 ? ` (${pendingImport.warnings[0]})` : '.'
      }`,
    });
    setPendingImport(null);
    setBackupDownloaded(false);
  };

  // Build recent 20 sessions accuracy trend polyline (chronological left->right)
  const trendSessions = [...profileData.sessions].slice(0, 20).reverse();
  const chartW = 540;
  const chartH = 160;
  const accLine =
    trendSessions.length > 1
      ? trendSessions
          .map((s, idx) => {
            const x = (idx / (trendSessions.length - 1)) * (chartW - 24) + 12;
            const y = chartH - 16 - (s.accuracyPct / 100) * (chartH - 32);
            return `${x.toFixed(1)},${y.toFixed(1)}`;
          })
          .join(' ')
      : '';

  const masteryMap = getAxisMasteryMap(profileData.axisCalibrations);
  const activeAxes = sanitizeSelectedRadarAxes(
    profileData.selectedRadarAxes,
    supportedDrills
  );
  const activeSet = new Set(activeAxes);
  const shapeLabel = getPolygonShapeLabel(activeAxes.length);
  const todaysFive = selectSmartDailyCircuitDrills(storage);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[var(--ea-text)]">
            Progress Log · {profileMeta.label}
          </h1>
          <p className="text-sm text-[var(--ea-text-secondary)] mt-0.5">
            Isolated local calibration for {profileMeta.label} · {profileData.sessions.length} recorded drills
          </p>
        </div>

        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 w-full sm:w-auto">
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,.json,text/csv,application/json"
            onChange={handleFileChange}
            className="hidden"
            aria-label={`Import statistics file for ${profileMeta.label}`}
          />

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-[var(--ea-text)] bg-[var(--ea-surface)] border border-[var(--ea-border)] hover:bg-[var(--ea-surface-alt)] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Import Stats</span>
          </button>

          <button
            type="button"
            disabled={profileData.sessions.length === 0}
            onClick={() => handleDownloadCsv('')}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-[var(--ea-text)] bg-[var(--ea-surface)] border border-[var(--ea-border)] hover:bg-[var(--ea-surface-alt)] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>

          <button
            type="button"
            disabled={zipExporting}
            onClick={handleDownloadAllProfilesZip}
            title="Download a .zip archive containing separate CSV files for all 4 input profiles"
            className="col-span-2 sm:col-span-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-[var(--ea-text)] bg-[var(--ea-surface)] border border-[var(--ea-border)] hover:bg-[var(--ea-surface-alt)] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
          >
            <Archive className="w-3.5 h-3.5" />
            <span>{zipExporting ? 'Zipping...' : 'Export All Profiles (.zip)'}</span>
          </button>

          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="col-span-2 sm:col-span-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-[var(--ea-err)] bg-[var(--ea-surface)] border border-[var(--ea-border)] hover:bg-[var(--ea-surface-alt)] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Reset {profileMeta.shortLabel} Data</span>
            </button>
          ) : (
            <div className="col-span-2 sm:col-span-1 flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  onResetProfileData();
                  setConfirmReset(false);
                }}
                className="flex-1 sm:flex-none px-3 py-2 text-xs font-semibold text-white bg-[var(--ea-err)] hover:opacity-90 rounded-lg cursor-pointer"
              >
                Confirm Reset
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="flex-1 sm:flex-none px-3 py-2 text-xs font-medium text-[var(--ea-text-secondary)] bg-[var(--ea-surface-alt)] border border-[var(--ea-border)] hover:opacity-90 rounded-lg cursor-pointer"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      </div>

      {importFeedback && (
        <div
          role="status"
          className={`rounded-xl border px-4 py-3 flex items-center justify-between gap-3 text-xs ${
            importFeedback.type === 'error'
              ? 'bg-[var(--ea-warn-soft)] border-[var(--ea-err)] text-[var(--ea-text)]'
              : 'bg-[var(--ea-ok-soft)] border-[var(--ea-ok-border)] text-[var(--ea-text)]'
          }`}
        >
          <span className="inline-flex items-center gap-2">
            {importFeedback.type === 'error' ? (
              <AlertCircle className="w-4 h-4 text-[var(--ea-err)] shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-[var(--ea-ok)] shrink-0" />
            )}
            <span>{importFeedback.message}</span>
          </span>
          <button
            type="button"
            onClick={() => setImportFeedback(null)}
            aria-label="Dismiss notification"
            className="p-1 text-[var(--ea-text-muted)] hover:text-[var(--ea-text)] cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Radar + Accuracy Trend */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6">
        <div className="lg:col-span-5 bg-[var(--ea-surface)] border border-[var(--ea-border)] rounded-xl p-4 sm:p-6 flex flex-col items-center justify-between gap-4">
          <div className="w-full">
            <h2 className="text-base font-semibold text-[var(--ea-text)]">
              {shapeLabel} Calibration Profile
            </h2>
            <p className="text-xs text-[var(--ea-text-muted)] mt-0.5">
              Skill mastery scaled by Tier (1–10) × Tempo × Tightness (0.5x–2.0x · T10 @ 1.0x/1.0x = 50%)
            </p>
          </div>
          <div className="py-2">
            <RadarChart
              values={masteryMap}
              selectedAxes={activeAxes}
              allowedDrills={supportedDrills}
              size={260}
            />
          </div>
          <RadarAxisSelector
            selectedAxes={activeAxes}
            todaysFive={todaysFive}
            allowedDrills={supportedDrills}
            onChangeAxes={onChangeRadarAxes}
          />
          <div className="w-full space-y-1.5 pt-3 border-t border-[var(--ea-border-subtle)] text-xs font-mono tabular-nums">
            {supportedDrills.map((id) => {
              const cal = profileData.axisCalibrations[id];
              const isSelected = activeSet.has(id);
              return (
                <div
                  key={id}
                  className={`flex items-center justify-between transition-opacity ${
                    isSelected
                      ? 'text-[var(--ea-text-secondary)]'
                      : 'text-[var(--ea-text-muted)] opacity-55'
                  }`}
                >
                  <span className="inline-flex items-center gap-1.5">
                    <DrillIcon drillId={id} className="w-3.5 h-3.5 shrink-0" />
                    <span>{DRILL_CATALOG[id].shortName}</span>
                  </span>
                  <span className="text-right">
                    <span className="font-semibold text-[var(--ea-text)]">
                      {cal.masteryPct.toFixed(0)}%
                    </span>
                    <span className="text-[11px] text-[var(--ea-text-muted)] ml-1.5">
                      {cal.masteryPct > 0
                        ? `(T${cal.tier.toFixed(0)} · ${cal.speedFactor.toFixed(1)}x/${cal.precisionFactor.toFixed(1)}x)`
                        : `(Next T${profileData.adaptiveTiers[id]} · ${(profileData.adaptiveSpeedFactors?.[id] ?? 1).toFixed(1)}x/${(profileData.adaptivePrecisionFactors?.[id] ?? 1).toFixed(1)}x)`}
                    </span>
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-7 bg-[var(--ea-surface)] border border-[var(--ea-border)] rounded-xl p-4 sm:p-6 flex flex-col justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-[var(--ea-text)]">
              Recent Session Accuracy Curve
            </h2>
            <p className="text-xs text-[var(--ea-text-muted)] mt-0.5">
              Accuracy (%) across your last {trendSessions.length || 0} completed drills
            </p>
          </div>

          {trendSessions.length < 2 ? (
            <div className="h-44 rounded-lg bg-[var(--ea-surface-alt)] border border-[var(--ea-border-subtle)] flex items-center justify-center text-xs text-[var(--ea-text-muted)]">
              Complete at least two drills on {profileMeta.label} to plot your accuracy curve.
            </div>
          ) : (
            <div className="w-full overflow-x-auto">
              <svg
                viewBox={`0 0 ${chartW} ${chartH}`}
                className="w-full h-44 overflow-visible"
              >
                {[25, 50, 75, 100].map((pct) => {
                  const y = chartH - 16 - (pct / 100) * (chartH - 32);
                  return (
                    <g key={pct}>
                      <line
                        x1={12}
                        y1={y}
                        x2={chartW - 12}
                        y2={y}
                        stroke="var(--ea-border)"
                        strokeDasharray="3 3"
                      />
                      <text
                        x={0}
                        y={y + 3}
                        fill="var(--ea-text-muted)"
                        className="text-[10px] font-mono"
                      >
                        {pct}
                      </text>
                    </g>
                  );
                })}
                <polyline
                  fill="none"
                  stroke="var(--ea-accent)"
                  strokeWidth="2.5"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  points={accLine}
                />
                {trendSessions.map((s, idx) => {
                  const x =
                    (idx / (trendSessions.length - 1)) * (chartW - 24) + 12;
                  const y = chartH - 16 - (s.accuracyPct / 100) * (chartH - 32);
                  return (
                    <circle
                      key={s.id}
                      cx={x}
                      cy={y}
                      r={3.5}
                      fill="var(--ea-accent)"
                      stroke="var(--ea-surface)"
                      strokeWidth="1.5"
                    />
                  );
                })}
              </svg>
            </div>
          )}

          {/* Personal Bests Summary */}
          <div className="border-t border-[var(--ea-border)] pt-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--ea-text-muted)] mb-3">
              Personal Bests ({supportedDrills.length} Active Axes)
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {supportedDrills.map((id) => {
                const best = profileData.personalBests[id];
                return (
                  <div
                    key={id}
                    className="p-3 rounded-lg bg-[var(--ea-surface-alt)] border border-[var(--ea-border)]"
                  >
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--ea-text)]">
                      <DrillIcon
                        drillId={id}
                        className="w-3.5 h-3.5 text-[var(--ea-accent)] shrink-0"
                      />
                      <span>{DRILL_CATALOG[id].shortName}</span>
                    </span>
                    {best ? (
                      <div className="mt-1 font-mono tabular-nums text-xs text-[var(--ea-text-secondary)] space-y-0.5">
                        <div>
                          <span className="text-sm font-bold text-[var(--ea-text)]">
                            {best.score} pts
                          </span>{' '}
                          · {best.accuracyPct}% · {best.avgDriftPx.toFixed(1)}px
                        </div>
                        <div className="text-[11px] text-[var(--ea-text-muted)]">
                          T{best.tierReached.toFixed(1)} · Tempo {(best.speedFactor ?? 1).toFixed(1)}x · Tight {(best.precisionFactor ?? 1).toFixed(1)}x
                        </div>
                      </div>
                    ) : (
                      <span className="block mt-1 text-xs text-[var(--ea-text-muted)]">
                        No runs yet
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Session History Table */}
      <section className="bg-[var(--ea-surface)] border border-[var(--ea-border)] rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-[var(--ea-border)]">
          <h2 className="text-base font-semibold text-[var(--ea-text)]">
            Recent Drill Log ({profileMeta.label})
          </h2>
        </div>

        {profileData.sessions.length === 0 ? (
          <div className="p-8 text-center text-sm text-[var(--ea-text-muted)]">
            No completed sessions for {profileMeta.label} yet. Start the Daily Circuit or practice a drill to build this profile&apos;s history.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-[var(--ea-border)] bg-[var(--ea-surface-alt)] text-xs font-medium text-[var(--ea-text-muted)]">
                  <th className="py-3 px-6">Time</th>
                  <th className="py-3 px-4">Drill</th>
                  <th className="py-3 px-4">Mode</th>
                  <th className="py-3 px-4 text-right">Tier</th>
                  <th className="py-3 px-4 text-right">Tempo</th>
                  <th className="py-3 px-4 text-right">Tightness</th>
                  <th className="py-3 px-4 text-right">Accuracy</th>
                  <th className="py-3 px-4 text-right">Drift</th>
                  <th className="py-3 px-4 text-right">Speed</th>
                  <th className="py-3 px-6 text-right">Score</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--ea-border-subtle)]">
                {profileData.sessions.slice(0, 25).map((s) => {
                  const passed = isSessionQualifiedPass(s);
                  return (
                    <tr key={s.id} className="hover:bg-[var(--ea-surface-alt)]/60">
                      <td className="py-3 px-6 text-xs text-[var(--ea-text-muted)] font-mono tabular-nums whitespace-nowrap">
                        {new Date(s.timestamp).toLocaleString([], {
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </td>
                      <td className="py-3 px-4 font-medium text-[var(--ea-text)] whitespace-nowrap">
                        <span className="inline-flex items-center gap-1.5">
                          <DrillIcon
                            drillId={s.drillId}
                            className="w-3.5 h-3.5 text-[var(--ea-text-muted)] shrink-0"
                          />
                          <span>{DRILL_CATALOG[s.drillId]?.shortName ?? s.drillId}</span>
                        </span>
                      </td>
                      <td className="py-3 px-4 text-xs text-[var(--ea-text-secondary)] capitalize">
                        {s.mode}
                      </td>
                      <td
                        className={`py-3 px-4 text-right font-mono tabular-nums whitespace-nowrap ${
                          passed ? 'text-[var(--ea-accent)]' : 'text-[var(--ea-warn)]'
                        }`}
                        title={passed ? 'Tier cleared' : 'Tier not cleared'}
                      >
                        T{s.tierStart}→{s.tierReached.toFixed(1)}
                        {!passed ? ' (Miss)' : ''}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-[var(--ea-text-secondary)] whitespace-nowrap">
                        {s.speedFactorStart !== undefined &&
                        Math.abs((s.speedFactor ?? 1) - s.speedFactorStart) >= 0.05
                          ? `${s.speedFactorStart.toFixed(1)}→${(s.speedFactor ?? 1).toFixed(1)}x`
                          : `${(s.speedFactor ?? 1).toFixed(1)}x`}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-[var(--ea-text-secondary)] whitespace-nowrap">
                        {s.precisionFactorStart !== undefined &&
                        Math.abs((s.precisionFactor ?? 1) - s.precisionFactorStart) >= 0.05
                          ? `${s.precisionFactorStart.toFixed(1)}→${(s.precisionFactor ?? 1).toFixed(1)}x`
                          : `${(s.precisionFactor ?? 1).toFixed(1)}x`}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-[var(--ea-text)]">
                        {s.accuracyPct.toFixed(1)}%
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-[var(--ea-text-secondary)]">
                        {s.avgDriftPx.toFixed(2)} px
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-[var(--ea-text-secondary)]">
                        {s.avgSpeedPxPerSec} px/s
                      </td>
                      <td className="py-3 px-6 text-right font-mono tabular-nums font-semibold text-[var(--ea-text)]">
                        {s.score}
                        {s.isPersonalBest ? ' ★' : ''}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Validated Import Backup Prompt Modal */}
      {pendingImport && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => setPendingImport(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="import-backup-modal-title"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg max-h-[90dvh] overflow-y-auto bg-[var(--ea-surface)] border border-[var(--ea-border)] rounded-xl p-4 sm:p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="text-[11px] font-mono uppercase tracking-wider text-[var(--ea-accent)]">
                  File Validated · {pendingImport.format.toUpperCase()}
                </span>
                <h2
                  id="import-backup-modal-title"
                  className="text-lg font-bold text-[var(--ea-text)] mt-0.5"
                >
                  Back Up {profileMeta.label} Before Importing
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setPendingImport(null)}
                aria-label="Cancel import"
                className="p-1 text-[var(--ea-text-muted)] hover:text-[var(--ea-text)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-lg bg-[var(--ea-surface-alt)] border border-[var(--ea-border)] p-3.5 text-xs space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[var(--ea-text-muted)]">Source file</span>
                <span className="font-mono text-[var(--ea-text)] truncate max-w-[260px]">
                  {pendingImport.fileName}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[var(--ea-border-subtle)] font-mono tabular-nums">
                <div>
                  <span className="block text-[10px] text-[var(--ea-text-muted)] uppercase">
                    Sessions
                  </span>
                  <span className="text-sm font-semibold text-[var(--ea-text)]">
                    {pendingImport.sessionsCount}
                  </span>
                </div>
                <div>
                  <span className="block text-[10px] text-[var(--ea-text-muted)] uppercase">
                    Drills
                  </span>
                  <span className="text-sm font-semibold text-[var(--ea-text)]">
                    {pendingImport.drillsCovered.length}
                  </span>
                </div>
                <div>
                  <span className="block text-[10px] text-[var(--ea-text-muted)] uppercase">
                    Mean Acc
                  </span>
                  <span className="text-sm font-semibold text-[var(--ea-text)]">
                    {pendingImport.meanAccuracyPct}%
                  </span>
                </div>
              </div>
              {pendingImport.warnings.length > 0 && (
                <p className="text-[11px] text-[var(--ea-warn)] pt-1">
                  {pendingImport.warnings.join(' ')}
                </p>
              )}
            </div>

            <div className="rounded-lg border border-[var(--ea-border)] p-3.5 space-y-2.5">
              <p className="text-xs text-[var(--ea-text-secondary)] leading-relaxed">
                Applying this file will replace the current{' '}
                <span className="font-semibold text-[var(--ea-text)]">
                  {profileMeta.label}
                </span>{' '}
                statistics ({profileData.sessions.length} recorded run
                {profileData.sessions.length === 1 ? '' : 's'}). Would you like to
                download a backup CSV of your current profile first?
              </p>

              <div className="flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={handleDownloadBackup}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[var(--ea-text)] bg-[var(--ea-surface-alt)] border border-[var(--ea-border)] hover:border-[var(--ea-accent)] rounded-lg transition-colors cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>
                    {backupDownloaded
                      ? 'Backup Downloaded Again'
                      : `Download ${profileMeta.shortLabel} Backup (.csv)`}
                  </span>
                </button>

                {backupDownloaded && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--ea-ok)]">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Backup saved</span>
                  </span>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setPendingImport(null)}
                className="px-3.5 py-2 text-xs font-medium text-[var(--ea-text-secondary)] bg-[var(--ea-surface-alt)] border border-[var(--ea-border)] hover:text-[var(--ea-text)] rounded-lg transition-colors cursor-pointer"
              >
                Cancel
              </button>

              {!backupDownloaded && (
                <button
                  type="button"
                  onClick={() => handleApplyImport(false)}
                  className="px-3.5 py-2 text-xs font-medium text-[var(--ea-text)] bg-[var(--ea-surface-alt)] border border-[var(--ea-border)] hover:opacity-90 rounded-lg transition-colors cursor-pointer"
                >
                  Apply Without Backup
                </button>
              )}

              <button
                type="button"
                onClick={() => handleApplyImport(!backupDownloaded)}
                className="px-4 py-2 text-xs font-semibold text-[var(--ea-accent-fg)] bg-[var(--ea-accent)] hover:bg-[var(--ea-accent-hover)] rounded-lg transition-colors cursor-pointer"
              >
                {backupDownloaded ? 'Apply Import' : 'Backup & Apply Import'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
