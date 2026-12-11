import React, { useEffect, useMemo, useState } from 'react';
import { payrollApi } from '../api/payroll.api';
import type {
  AmountAdjustmentKind,
  PayrollAdjustmentBody,
  PayrollAdjustmentsView,
  PayrollEmployeeItem,
  PayrollPreview,
  SlipFigures,
} from '../types/payroll.types';
import { formatInr } from '../../../shared/lib/format';

interface EditPayModalProps {
  employeeId: number;
  /** YYYY-MM */
  monthKey: string;
  monthLabel?: string;
  onSaved: (row: PayrollEmployeeItem) => void;
  onClose: () => void;
}

/** One line as typed: the amount stays a string until it is sent. */
interface DraftLine {
  key: number;
  kind: AmountAdjustmentKind;
  label: string;
  amount: string;
  note: string;
}

const KIND_LABEL: Record<AmountAdjustmentKind, string> = {
  incentive: 'Incentive',
  bonus: 'Bonus',
  other_earning: 'Other earning',
  other_deduction: 'Deduction',
};

const MAX_LINES = 30;
const PREVIEW_DELAY_MS = 400;

let nextKey = 1;

/** Problems the server would also reject, shown before sending. */
function formProblems(
  lines: DraftLine[],
  overrideOn: boolean,
  lopDays: string,
  reason: string,
  monthDays: number | null,
): string[] {
  const problems: string[] = [];
  lines.forEach((l, i) => {
    const where = `Line ${i + 1}`;
    const n = Number(l.amount);
    if (!l.amount.trim() || !Number.isInteger(n) || n <= 0) {
      problems.push(`${where}: amount must be a whole number of rupees above 0.`);
    }
    if (!l.label.trim()) problems.push(`${where}: give it a label.`);
  });
  if (overrideOn) {
    const d = Number(lopDays);
    const max = monthDays ?? 31;
    if (!lopDays.trim() || !Number.isFinite(d) || d < 0 || d > max) {
      problems.push(`LOP days must be between 0 and ${max}.`);
    } else if (Math.round(d * 2) !== d * 2) {
      problems.push('LOP days must be whole or half days.');
    }
    if (!reason.trim()) problems.push('Give a reason for changing the LOP days.');
  }
  return problems;
}

function toBody(lines: DraftLine[], overrideOn: boolean, lopDays: string, reason: string): PayrollAdjustmentBody {
  return {
    lopOverride: overrideOn ? { lopDays: Number(lopDays), reason: reason.trim() } : null,
    items: lines.map((l) => ({
      kind: l.kind,
      amount: Number(l.amount),
      label: l.label.trim(),
      note: l.note.trim() || null,
    })),
  };
}

const sumLines = (xs: { amount: number }[]) => xs.reduce((a, b) => a + b.amount, 0);

export const EditPayModal: React.FC<EditPayModalProps> = ({ employeeId, monthKey, monthLabel, onSaved, onClose }) => {
  const [view, setView] = useState<PayrollAdjustmentsView | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [lines, setLines] = useState<DraftLine[]>([]);
  const [overrideOn, setOverrideOn] = useState(false);
  const [lopDays, setLopDays] = useState('');
  const [reason, setReason] = useState('');

  const [preview, setPreview] = useState<PayrollPreview | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [previewing, setPreviewing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    let cancelled = false;
    payrollApi
      .getAdjustments(employeeId, monthKey)
      .then((v) => {
        if (cancelled) return;
        setView(v);
        setLines(
          v.items.map((i) => ({
            key: nextKey++,
            kind: i.kind,
            label: i.label,
            amount: String(i.amount),
            note: i.note ?? '',
          })),
        );
        if (v.lopOverride) {
          setOverrideOn(true);
          setLopDays(String(v.lopOverride.lopDays));
          setReason(v.lopOverride.reason);
        } else {
          setLopDays(String(v.attendanceLopDays));
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) setLoadError(err instanceof Error ? err.message : 'Could not load this slip.');
      });
    return () => {
      cancelled = true;
    };
  }, [employeeId, monthKey]);

  const monthDays = view?.row.monthDays ?? null;
  const problems = useMemo(
    () => formProblems(lines, overrideOn, lopDays, reason, monthDays),
    [lines, overrideOn, lopDays, reason, monthDays],
  );
  const body = useMemo(() => toBody(lines, overrideOn, lopDays, reason), [lines, overrideOn, lopDays, reason]);

  // Live preview: only once the form is valid, and a short pause after typing stops.
  useEffect(() => {
    if (!view || !view.editable || problems.length > 0) {
      return;
    }
    let cancelled = false;
    const timer = setTimeout(() => {
      setPreviewing(true);
      payrollApi
        .previewAdjustments(employeeId, monthKey, body)
        .then((p) => {
          if (!cancelled) {
            setPreview(p);
            setPreviewError(null);
          }
        })
        .catch((err: unknown) => {
          if (!cancelled) setPreviewError(err instanceof Error ? err.message : 'Preview failed.');
        })
        .finally(() => {
          if (!cancelled) setPreviewing(false);
        });
    }, PREVIEW_DELAY_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [view, problems, body, employeeId, monthKey]);

  const change = (fn: () => void) => {
    fn();
    setDirty(true);
    setSaveError(null);
  };

  const addLine = (kind: AmountAdjustmentKind) =>
    change(() =>
      setLines((prev) => [
        ...prev,
        {
          key: nextKey++,
          kind,
          label: kind === 'incentive' || kind === 'bonus' ? KIND_LABEL[kind] : '',
          amount: '',
          note: '',
        },
      ]),
    );

  const updateLine = (key: number, patch: Partial<DraftLine>) =>
    change(() => setLines((prev) => prev.map((l) => (l.key === key ? { ...l, ...patch } : l))));

  const removeLine = (key: number) => change(() => setLines((prev) => prev.filter((l) => l.key !== key)));

  const handleSave = async () => {
    if (problems.length > 0) return;
    try {
      setSaving(true);
      setSaveError(null);
      const row = await payrollApi.saveAdjustments(employeeId, monthKey, body);
      onSaved(row);
      onClose();
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Could not save.');
      setSaving(false);
    }
  };

  const requestClose = () => {
    if (saving) return;
    if (dirty && !window.confirm('Discard your changes?')) return;
    onClose();
  };

  const after = preview?.after ?? null;
  const before = preview?.before ?? view?.row.figures ?? null;
  const readOnly = view !== null && !view.editable;

  return (
    <div
      style={overlay}
      onClick={(e) => {
        if (e.target === e.currentTarget) requestClose();
      }}
    >
      <div style={panel} role="dialog" aria-modal="true" aria-labelledby="edit-pay-title">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 16 }}>
          <div>
            <h3 id="edit-pay-title" style={{ margin: 0, fontSize: 18, fontWeight: 700, color: 'var(--ink, #0f172a)' }}>
              Edit pay
            </h3>
            <p style={{ margin: '2px 0 0', fontSize: 13, color: 'var(--muted, #64748b)' }}>
              {view ? `${view.row.fullName} · ${view.row.employeeCode}` : 'Loading…'}
              {monthLabel ? ` · ${monthLabel}` : ` · ${monthKey}`}
            </p>
          </div>
          <button type="button" className="btn ghost sm" onClick={requestClose} disabled={saving} aria-label="Close">
            ✕
          </button>
        </div>

        {loadError && <div style={errorBox}>{loadError}</div>}

        {view && readOnly && (
          <div style={{ ...noticeBox, marginBottom: 16 }}>
            This slip can’t be changed: the month is closed, or the slip is being paid or already paid.
          </div>
        )}

        {view && (
          <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.25fr) minmax(0, 1fr)', gap: 20 }}>
            {/* Form */}
            <div>
              <section style={{ marginBottom: 18 }}>
                <h4 style={sectionTitle}>Loss of pay</h4>
                <div style={{ fontSize: 13, color: 'var(--ink, #334155)', marginBottom: 8 }}>
                  Attendance and leave give <b>{view.attendanceLopDays}</b> LOP day{view.attendanceLopDays === 1 ? '' : 's'}.
                </div>
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, cursor: readOnly ? 'default' : 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={overrideOn}
                    disabled={readOnly}
                    onChange={(e) =>
                      change(() => {
                        setOverrideOn(e.target.checked);
                        if (!e.target.checked) {
                          setLopDays(String(view.attendanceLopDays));
                          setReason('');
                        }
                      })
                    }
                  />
                  Change LOP days for this month
                </label>
                {overrideOn && (
                  <div style={{ display: 'grid', gridTemplateColumns: '110px 1fr', gap: 8, marginTop: 8 }}>
                    <input
                      type="number"
                      min={0}
                      max={monthDays ?? 31}
                      step={0.5}
                      value={lopDays}
                      disabled={readOnly}
                      onChange={(e) => change(() => setLopDays(e.target.value))}
                      aria-label="LOP days"
                      style={input}
                    />
                    <input
                      type="text"
                      placeholder="Reason (shown in the audit trail)"
                      value={reason}
                      maxLength={500}
                      disabled={readOnly}
                      onChange={(e) => change(() => setReason(e.target.value))}
                      aria-label="Reason for changing LOP days"
                      style={input}
                    />
                  </div>
                )}
              </section>

              <section>
                <h4 style={sectionTitle}>Extra earnings and deductions</h4>
                {lines.length === 0 && (
                  <div style={{ fontSize: 13, color: 'var(--muted, #64748b)', marginBottom: 10 }}>
                    None this month.
                  </div>
                )}
                {lines.map((l) => (
                  <div key={l.key} style={lineRow}>
                    <select
                      value={l.kind}
                      disabled={readOnly}
                      onChange={(e) => updateLine(l.key, { kind: e.target.value as AmountAdjustmentKind })}
                      aria-label="Kind"
                      style={input}
                    >
                      {(Object.keys(KIND_LABEL) as AmountAdjustmentKind[]).map((k) => (
                        <option key={k} value={k}>
                          {KIND_LABEL[k]}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      placeholder="Label on the slip"
                      value={l.label}
                      maxLength={100}
                      disabled={readOnly}
                      onChange={(e) => updateLine(l.key, { label: e.target.value })}
                      aria-label="Label"
                      style={input}
                    />
                    <input
                      type="number"
                      min={1}
                      step={1}
                      placeholder="₹"
                      value={l.amount}
                      disabled={readOnly}
                      onChange={(e) => updateLine(l.key, { amount: e.target.value })}
                      aria-label="Amount in rupees"
                      style={{ ...input, textAlign: 'right' }}
                    />
                    <button
                      type="button"
                      className="btn ghost sm"
                      onClick={() => removeLine(l.key)}
                      disabled={readOnly}
                      aria-label="Remove line"
                    >
                      ✕
                    </button>
                    <input
                      type="text"
                      placeholder="Note (optional, HR only)"
                      value={l.note}
                      maxLength={500}
                      disabled={readOnly}
                      onChange={(e) => updateLine(l.key, { note: e.target.value })}
                      aria-label="Note"
                      style={{ ...input, gridColumn: '1 / -1', fontSize: 12 }}
                    />
                  </div>
                ))}
                {!readOnly && (
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 4 }}>
                    {(Object.keys(KIND_LABEL) as AmountAdjustmentKind[]).map((k) => (
                      <button
                        key={k}
                        type="button"
                        className="btn ghost sm"
                        onClick={() => addLine(k)}
                        disabled={lines.length >= MAX_LINES}
                      >
                        + {KIND_LABEL[k]}
                      </button>
                    ))}
                  </div>
                )}
              </section>

              {!readOnly && problems.length > 0 && (dirty || lines.length > 0) && (
                <ul style={{ margin: '14px 0 0', paddingLeft: 18, fontSize: 12.5, color: '#b45309' }}>
                  {problems.map((p) => (
                    <li key={p}>{p}</li>
                  ))}
                </ul>
              )}
            </div>

            {/* Preview */}
            <div style={previewBox}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 10 }}>
                <h4 style={{ ...sectionTitle, margin: 0 }}>Slip preview</h4>
                {previewing && <span style={{ fontSize: 11.5, color: 'var(--muted, #64748b)' }}>Updating…</span>}
              </div>
              {previewError && <div style={{ ...errorBox, marginBottom: 10 }}>{previewError}</div>}
              <PreviewTable before={before} after={readOnly ? before : after} />
              {preview && (
                <div style={{ fontSize: 12, color: 'var(--muted, #64748b)', marginTop: 8 }}>
                  {preview.payableDays} payable day{preview.payableDays === 1 ? '' : 's'} · {preview.lopDays} LOP
                </div>
              )}
              {after && after.shortfall > 0 && (
                <div style={{ ...errorBox, marginTop: 10 }}>
                  Deductions are {formatInr(after.shortfall)} more than earnings. This slip can’t be paid as it is.
                </div>
              )}
            </div>
          </div>
        )}

        {saveError && <div style={{ ...errorBox, marginTop: 16 }}>{saveError}</div>}

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 20 }}>
          <button type="button" className="btn ghost" onClick={requestClose} disabled={saving}>
            {readOnly ? 'Close' : 'Cancel'}
          </button>
          {!readOnly && (
            <button
              type="button"
              className="btn primary"
              onClick={handleSave}
              disabled={!view || saving || problems.length > 0 || !dirty}
            >
              {saving ? 'Saving…' : 'Save'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

/** Before → after for the lines HR cares about; rows with nothing on either side are left out. */
const PreviewTable: React.FC<{ before: SlipFigures | null; after: SlipFigures | null }> = ({ before, after }) => {
  const rows: { label: string; pick: (f: SlipFigures) => number; strong?: boolean; always?: boolean }[] = [
    { label: 'LOP deduction', pick: (f) => f.lopAmount },
    { label: 'Incentive', pick: (f) => f.incentive },
    { label: 'Bonus', pick: (f) => f.bonus },
    { label: 'Other earnings', pick: (f) => sumLines(f.otherEarnings) },
    { label: 'Gross', pick: (f) => f.gross, always: true },
    { label: 'TDS', pick: (f) => f.tds },
    { label: 'TDS on one-off pay', pick: (f) => f.oneOffTds },
    { label: 'Other deductions', pick: (f) => sumLines(f.otherDeductions) },
    { label: 'Total deductions', pick: (f) => f.totalDeductions, always: true },
    { label: 'Net pay', pick: (f) => f.netPay, strong: true, always: true },
  ];
  if (!before && !after) {
    return <div style={{ fontSize: 13, color: 'var(--muted, #64748b)' }}>Not calculated yet.</div>;
  }
  return (
    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
      <thead>
        <tr style={{ color: 'var(--muted, #64748b)', fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
          <th style={{ textAlign: 'left', fontWeight: 700, padding: '4px 0' }} />
          <th style={{ textAlign: 'right', fontWeight: 700, padding: '4px 0' }}>Now</th>
          <th style={{ textAlign: 'right', fontWeight: 700, padding: '4px 0' }}>After</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => {
          const b = before ? r.pick(before) : null;
          const a = after ? r.pick(after) : null;
          if (!r.always && !b && !a) return null;
          const changed = b !== null && a !== null && b !== a;
          return (
            <tr key={r.label} style={{ borderTop: r.always ? '1px solid var(--line, #e2e8f0)' : undefined }}>
              <td style={{ padding: '5px 0', fontWeight: r.strong ? 800 : 500 }}>{r.label}</td>
              <td style={{ padding: '5px 0', textAlign: 'right', color: 'var(--muted, #64748b)' }}>
                {b === null ? '—' : formatInr(b)}
              </td>
              <td
                style={{
                  padding: '5px 0',
                  textAlign: 'right',
                  fontWeight: r.strong || changed ? 700 : 500,
                  color: changed ? '#0284c7' : 'var(--ink, #0f172a)',
                }}
              >
                {a === null ? '—' : formatInr(a)}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
};

const overlay: React.CSSProperties = {
  position: 'fixed',
  inset: 0,
  backgroundColor: 'rgba(15, 23, 42, 0.65)',
  backdropFilter: 'blur(4px)',
  zIndex: 1000,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  padding: 16,
};

const panel: React.CSSProperties = {
  background: 'var(--card, #fff)',
  borderRadius: 16,
  width: '100%',
  maxWidth: 860,
  maxHeight: 'calc(100vh - 32px)',
  overflowY: 'auto',
  padding: 28,
  boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1)',
  border: '1px solid var(--line, #e2e8f0)',
};

const sectionTitle: React.CSSProperties = {
  margin: '0 0 8px',
  fontSize: 12,
  fontWeight: 700,
  textTransform: 'uppercase',
  letterSpacing: '0.06em',
  color: 'var(--muted, #64748b)',
};

const input: React.CSSProperties = {
  padding: '7px 10px',
  borderRadius: 8,
  border: '1px solid var(--line, #cbd5e1)',
  fontSize: 13,
  width: '100%',
  boxSizing: 'border-box',
  background: '#fff',
};

const lineRow: React.CSSProperties = {
  display: 'grid',
  gridTemplateColumns: '130px 1fr 110px auto',
  gap: 6,
  padding: '10px 0',
  borderBottom: '1px solid var(--line, #f1f5f9)',
};

const previewBox: React.CSSProperties = {
  background: 'var(--bg, #f8fafc)',
  border: '1px solid var(--line, #e2e8f0)',
  borderRadius: 12,
  padding: 16,
  alignSelf: 'start',
};

const errorBox: React.CSSProperties = {
  padding: '10px 14px',
  background: '#fef2f2',
  border: '1px solid #fecaca',
  borderRadius: 8,
  color: '#b91c1c',
  fontSize: 13,
};

const noticeBox: React.CSSProperties = {
  padding: '10px 14px',
  background: '#fffbeb',
  border: '1px solid #fde68a',
  borderRadius: 8,
  color: '#92400e',
  fontSize: 13,
};
