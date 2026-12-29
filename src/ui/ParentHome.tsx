import { useMemo, useState } from 'react';
import { store } from '../data';
import type { Settings, WeekRecord } from '../domain/types';
import {
  allComplete,
  autoPoints,
  canSubmit,
  childTotals,
  extraPoints,
  formatMoney,
  setForRecord,
  tasksFor,
  weekIdOf,
  weekLabel,
  weekMaxPoints,
  weeksBetween,
} from '../domain/week';
import { extraNote, Modal, ProgressBar, StatusBadge } from './common';
import { Review } from './Review';
import { SettingsScreen } from './SettingsScreen';
import { TaskGrid } from './TaskGrid';

interface Props {
  familyId: string;
  settings: Settings;
  weeks: WeekRecord[];
  now: Date;
  onSwitchProfile: () => void;
}

export function ParentHome({ familyId, settings, weeks, now, onSwitchProfile }: Props) {
  const [tab, setTab] = useState<'overview' | 'history' | 'settings'>('overview');
  const [reviewId, setReviewId] = useState<string | null>(null);
  const [viewChild, setViewChild] = useState<string | null>(null);
  const [payChild, setPayChild] = useState<string | null>(null);
  const currentWeek = weekIdOf(now);
  const childById = useMemo(() => new Map(settings.children.map((c) => [c.id, c])), [settings.children]);

  const known = weeks.filter((w) => childById.has(w.childId));
  const waiting = known.filter((w) => w.status === 'submitted').sort((a, b) => a.weekId.localeCompare(b.weekId));
  const notSent = known.filter(
    (w) => w.status === 'open' && weeksBetween(currentWeek, w.weekId) < 0 && canSubmit(w.weekId, now, settings.submitFromHour),
  );
  const reviewing = reviewId ? known.find((w) => w.id === reviewId) : undefined;

  if (reviewing) {
    return (
      <Review
        familyId={familyId}
        settings={settings}
        rec={reviewing}
        child={childById.get(reviewing.childId)!}
        onClose={() => setReviewId(null)}
      />
    );
  }

  const markPaid = async (childId: string) => {
    const unpaid = known.filter((w) => w.childId === childId && w.status === 'approved' && !w.paid);
    await Promise.all(unpaid.map((w) => store.patchWeek(familyId, { id: w.id, paid: true, paidAt: Date.now() })));
    setPayChild(null);
  };

  const viewed = viewChild ? childById.get(viewChild) : undefined;
  const viewedRec = viewed ? known.find((w) => w.childId === viewed.id && w.weekId === currentWeek) : undefined;

  return (
    <div className="screen parent">
      <header className="topbar">
        <div>
          <div className="hello">Parent</div>
          <div className="sub">{settings.familyName}</div>
        </div>
        <button className="btn ghost small" onClick={onSwitchProfile}>
          Switch
        </button>
      </header>

      <nav className="tabs">
        {(['overview', 'history', 'settings'] as const).map((t) => (
          <button key={t} className={tab === t ? 'active' : ''} onClick={() => setTab(t)}>
            {t === 'overview' ? `Overview${waiting.length ? ` (${waiting.length})` : ''}` : t[0].toUpperCase() + t.slice(1)}
          </button>
        ))}
      </nav>

      {tab === 'overview' && (
        <>
          <section>
            <h3>Waiting for you</h3>
            {waiting.length === 0 && <p className="hint">Nothing to approve right now.</p>}
            <ul className="cards">
              {waiting.map((w) => {
                const c = childById.get(w.childId)!;
                const max = weekMaxPoints(w, w.tasksSnapshot ?? []);
                const extra = extraNote(extraPoints(w, w.tasksSnapshot ?? []));
                const full = allComplete(w, w.tasksSnapshot ?? []);
                return (
                  <li key={w.id}>
                    <button className="card review-card" style={{ borderLeftColor: c.color }} onClick={() => setReviewId(w.id)}>
                      <div>
                        <b>{c.name}</b> · {weekLabel(w.weekId)}
                        <div className="sub">
                          {w.autoPoints} / {max} pts{extra && ` (${extra})`} · {full ? 'all done' : 'needs your decision'}
                        </div>
                      </div>
                      <span className="btn primary small">Review</span>
                    </button>
                  </li>
                );
              })}
              {notSent.map((w) => {
                const c = childById.get(w.childId)!;
                return (
                  <li key={w.id}>
                    <button className="card review-card muted" style={{ borderLeftColor: c.color }} onClick={() => setReviewId(w.id)}>
                      <div>
                        <b>{c.name}</b> · {weekLabel(w.weekId)}
                        <div className="sub">Not sent by {c.name} yet</div>
                      </div>
                      <span className="btn ghost small">Review anyway</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>

          <section>
            <h3>This week · {weekLabel(currentWeek)}</h3>
            <ul className="cards">
              {settings.children.map((c) => {
                const rec = known.find((w) => w.childId === c.id && w.weekId === currentWeek);
                const set = setForRecord(settings, c.id, currentWeek, rec);
                const tasks = tasksFor(rec, set);
                const live = rec?.status === 'approved' ? (rec.approvedPoints ?? 0) : autoPoints(rec, tasks);
                const max = weekMaxPoints(rec, tasks);
                const extra = extraNote(extraPoints(rec, tasks));
                const totals = childTotals(known, c.id);
                return (
                  <li key={c.id} className="card child-card" style={{ borderLeftColor: c.color }}>
                    <div className="child-card-head">
                      <div>
                        <b>{c.name}</b>
                        <div className="sub">{set ? `${set.name}${set.subtitle ? ` · ${set.subtitle}` : ''}` : 'No set'}</div>
                      </div>
                      <StatusBadge status={rec?.status ?? 'open'} />
                    </div>
                    <div className="child-card-points">
                      {live} / {max} pts {rec?.status === 'approved' ? 'approved' : 'so far'}
                      {extra && <span className="sub"> · {extra}</span>}
                    </div>
                    <ProgressBar value={live} max={max} color={c.color} />
                    <div className="child-card-foot">
                      <span>
                        To pay: <b>{formatMoney(totals.owed, settings.currency)}</b>
                      </span>
                      <span className="row-gap">
                        <button className="btn ghost small" onClick={() => setViewChild(c.id)}>
                          View ticks
                        </button>
                        {totals.owed > 0 && (
                          <button className="btn ghost small" onClick={() => setPayChild(c.id)}>
                            Mark paid
                          </button>
                        )}
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        </>
      )}

      {tab === 'history' && (
        <section>
          {settings.children.map((c) => {
            const totals = childTotals(known, c.id);
            const list = known.filter((w) => w.childId === c.id).sort((a, b) => b.weekId.localeCompare(a.weekId));
            return (
              <div key={c.id} className="history">
                <h3 style={{ color: c.color }}>{c.name}</h3>
                <p className="sub">
                  {totals.points} pts approved · {formatMoney(totals.money, settings.currency)} earned ·{' '}
                  {formatMoney(totals.owed, settings.currency)} to pay
                </p>
                <ul>
                  {list.length === 0 && <li className="hint">No weeks yet.</li>}
                  {list.map((w) => (
                    <li key={w.id}>
                      <button className="history-row" onClick={() => w.status !== 'open' && setReviewId(w.id)}>
                        <span>{weekLabel(w.weekId)}</span>
                        <span className="history-right">
                          {w.status === 'approved' && (
                            <b>
                              {w.approvedPoints} pts · {formatMoney(w.approvedMoney ?? 0, settings.currency)}
                              {w.paid ? ' · paid' : ''}
                            </b>
                          )}
                          <StatusBadge status={w.status} />
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
          <p className="hint">Tap a sent or approved week to review or change it.</p>
        </section>
      )}

      {tab === 'settings' && <SettingsScreen familyId={familyId} settings={settings} now={now} />}

      {viewed && (
        <Modal title={`${viewed.name} · this week`} onClose={() => setViewChild(null)}>
          <TaskGrid
            tasks={tasksFor(viewedRec, setForRecord(settings, viewed.id, currentWeek, viewedRec))}
            rec={viewedRec}
            weekId={currentWeek}
            now={now}
            color={viewed.color}
          />
        </Modal>
      )}

      {payChild && (
        <Modal title="Mark as paid?" onClose={() => setPayChild(null)}>
          <p>
            Pay {childById.get(payChild)?.name}{' '}
            <b>{formatMoney(childTotals(known, payChild).owed, settings.currency)}</b> and mark all approved weeks as paid.
          </p>
          <button className="btn primary block" onClick={() => void markPaid(payChild)}>
            Mark as paid
          </button>
        </Modal>
      )}
    </div>
  );
}
