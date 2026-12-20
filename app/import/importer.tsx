"use client";

import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { label } from "@/lib/attendee";
import {
  ATTENDEE_TYPES,
  SPONSOR_LEVELS,
  buildRows,
  columnNames,
  findHeaderRow,
  guessMapping,
  guessTypes,
  type AttendeeType,
  type Mapping,
} from "@/lib/import";
import { FileProblem, readSpreadsheet, type Sheet } from "@/lib/import-file";
import { previewImport, runImport, type ImportSummary, type Outcome } from "./actions";

const fields: { key: keyof Mapping; label: string; hint?: string }[] = [
  { key: "name", label: "Full name", hint: "One column with the whole name. Leave empty if first and last are separate." },
  { key: "first", label: "First name" },
  { key: "last", label: "Last name" },
  { key: "email", label: "Email", hint: "Optional. People without one are still imported." },
  { key: "organization", label: "Company or organization" },
  { key: "organization2", label: "School or university", hint: "Used when the company is empty." },
  { key: "ticketType", label: "Category or ticket type", hint: "For example Professional, Students, Poster Presentation." },
  { key: "sponsorLevel", label: "Sponsor level", hint: "Platinum, gold or silver." },
];

const shown = 100;

export function Importer() {
  const [fileName, setFileName] = useState("");
  const [sheets, setSheets] = useState<Sheet[]>([]);
  const [sheetIndex, setSheetIndex] = useState(0);
  const [headerRow, setHeaderRow] = useState(1);
  const [mapping, setMapping] = useState<Mapping | null>(null);
  const [types, setTypes] = useState<AttendeeType[]>(["attendee"]);
  const [fixedLevel, setFixedLevel] = useState("");
  const [posterRule, setPosterRule] = useState(true);
  const [error, setError] = useState("");
  const [preview, setPreview] = useState<{ key: string; summary: ImportSummary } | null>(null);
  const [done, setDone] = useState<ImportSummary | null>(null);
  const [pending, start] = useTransition();

  const sheet = sheets[sheetIndex];
  const names = useMemo(() => (sheet ? columnNames(sheet.grid, headerRow) : []), [sheet, headerRow]);
  const built = useMemo(
    () =>
      sheet && mapping
        ? buildRows(sheet.grid, headerRow, mapping, {
            fixedLevel: mapping.sponsorLevel === null && types.includes("sponsor") ? fixedLevel : "",
            types,
            posterRule: posterRule && mapping.ticketType !== null,
          })
        : null,
    [sheet, headerRow, mapping, fixedLevel, types, posterRule],
  );
  const key = useMemo(() => JSON.stringify([built?.rows, types]), [built, types]);
  const current = preview?.key === key ? preview.summary : null;

  function chooseSheet(index: number, from: Sheet[] = sheets) {
    const next = from[index];
    const header = findHeaderRow(next.grid);
    setSheetIndex(index);
    setHeaderRow(header);
    setMapping(guessMapping(columnNames(next.grid, header)));
    setTypes(guessTypes(next.name));
    setFixedLevel("");
    setPreview(null);
  }

  async function onFile(file: File | undefined) {
    setError("");
    setDone(null);
    setPreview(null);
    setSheets([]);
    setMapping(null);
    if (!file) return;
    try {
      const read = await readSpreadsheet(file);
      setFileName(file.name);
      setSheets(read);
      // Start on the sheet with the most rows, which is usually the one that matters.
      const biggest = read.reduce((best, s, i) => (s.grid.length > read[best].grid.length ? i : best), 0);
      chooseSheet(biggest, read);
    } catch (e) {
      setError(e instanceof FileProblem ? e.message : "Could not read that file.");
    }
  }

  function changeHeader(value: number) {
    const row = Math.max(0, Math.min(value || 0, 50));
    setHeaderRow(row);
    setMapping(guessMapping(columnNames(sheet.grid, row)));
    setPreview(null);
  }

  function setColumn(field: keyof Mapping, value: string) {
    setMapping({ ...mapping!, [field]: value === "" ? null : Number(value) });
  }

  function toggleType(type: AttendeeType) {
    setTypes((now) => (now.includes(type) ? now.filter((t) => t !== type) : [...now, type]));
  }

  function check() {
    if (!built) return;
    setError("");
    start(async () => {
      const reply = await previewImport(built.rows, types);
      if (reply.ok) setPreview({ key, summary: reply.summary });
      else setError(reply.message);
    });
  }

  function confirm() {
    if (!built) return;
    setError("");
    start(async () => {
      const reply = await runImport(built.rows, types);
      if (reply.ok) {
        setDone(reply.summary);
        setSheets([]);
        setMapping(null);
        setPreview(null);
      } else setError(reply.message);
    });
  }

  if (done) {
    return (
      <>
        <p role="status" className="success">
          Imported {done.new} new {done.new === 1 ? "person" : "people"}
          {done.updated > 0 && ` and updated ${done.updated}`}.
        </p>
        <p className="muted">
          {done.unchanged > 0 && `${done.unchanged} were already up to date. `}
          {done.duplicates > 0 && `${done.duplicates} repeated ${done.duplicates === 1 ? "row was" : "rows were"} ignored. `}
          {done.skipped > 0 && `${done.skipped} ${done.skipped === 1 ? "row was" : "rows were"} skipped.`}
        </p>
        <div className="row">
          <Link href="/">Find an attendee</Link>
          <button className="secondary" onClick={() => setDone(null)}>
            Import another file
          </button>
        </div>
      </>
    );
  }

  const needsFixedLevel = types.includes("sponsor") && mapping?.sponsorLevel === null;
  const canCheck = built && built.rows.length > 0 && types.length > 0;
  const changes = current ? current.new + current.updated : 0;

  return (
    <>
      <p>
        Choose the spreadsheet (Excel or CSV). It is read in your browser. Only the rows you confirm are sent, and nothing is saved until you
        press Import.
      </p>
      <label>
        Spreadsheet
        <input type="file" accept=".xlsx,.xlsm,.csv,.tsv,.txt" onChange={(e) => onFile(e.target.files?.[0])} />
      </label>
      {error && <p className="error">{error}</p>}

      {sheet && mapping && built && (
        <section className="stack step">
          <h2>1. Which part of {fileName}?</h2>
          {sheets.length > 1 && (
            <label>
              Tab
              <select value={sheetIndex} onChange={(e) => chooseSheet(Number(e.target.value))}>
                {sheets.map((s, i) => (
                  <option key={s.name + i} value={i}>
                    {s.name} ({s.grid.filter((r) => r.some(Boolean)).length} rows)
                  </option>
                ))}
              </select>
            </label>
          )}
          <label>
            Row with the column titles
            <input type="number" min={0} max={50} value={headerRow} onChange={(e) => changeHeader(Number(e.target.value))} />
            <span className="muted hint">Use 0 if the sheet has no titles and the first row is a person.</span>
          </label>

          <h2>2. Match the columns</h2>
          <div className="mapping">
            {fields.map((f) => (
              <label key={f.key}>
                {f.label}
                <select value={mapping[f.key] ?? ""} onChange={(e) => setColumn(f.key, e.target.value)}>
                  <option value="">Not in this sheet</option>
                  {names.map((n, i) => (
                    <option key={i} value={i}>
                      {n}
                    </option>
                  ))}
                </select>
                {f.hint && <span className="muted hint">{f.hint}</span>}
              </label>
            ))}
          </div>

          <div className="table-wrap" aria-label="First rows of the sheet">
            <table>
              <thead>
                <tr>
                  {names.slice(0, 8).map((n, i) => (
                    <th key={i}>{n}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {sheet.grid
                  .slice(headerRow)
                  .filter((r) => r.some(Boolean))
                  .slice(0, 3)
                  .map((r, i) => (
                    <tr key={i}>
                      {names.slice(0, 8).map((_, c) => (
                        <td key={c}>{r[c]}</td>
                      ))}
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>

          <h2>3. Who is on this sheet?</h2>
          <fieldset>
            <legend className="muted">Everyone in this import gets these (they are added, never removed):</legend>
            <div className="row checks">
              {ATTENDEE_TYPES.map((t) => (
                <label key={t} className="check">
                  <input type="checkbox" checked={types.includes(t)} onChange={() => toggleType(t)} />
                  {label(t)}
                </label>
              ))}
            </div>
          </fieldset>
          {mapping.ticketType !== null && (
            <label className="check">
              <input type="checkbox" checked={posterRule} onChange={(e) => setPosterRule(e.target.checked)} />
              Anyone whose category mentions “poster” is a poster presenter
            </label>
          )}
          {needsFixedLevel && (
            <label>
              Sponsor level for everyone
              <select value={fixedLevel} onChange={(e) => setFixedLevel(e.target.value)}>
                <option value="">None</option>
                {SPONSOR_LEVELS.map((l) => (
                  <option key={l} value={l}>
                    {label(l)}
                  </option>
                ))}
              </select>
            </label>
          )}

          <p className="muted">
            {built.rows.length} {built.rows.length === 1 ? "row" : "rows"} ready
            {built.problems.length > 0 && `, ${built.problems.length} with problems`}
            {built.blank > 0 && `, ${built.blank} blank`}.
          </p>
          <div className="row">
            <button onClick={check} disabled={!canCheck || pending}>
              {pending && !current ? "Checking…" : "Check the file"}
            </button>
          </div>

          {built.problems.length > 0 && (
            <details>
              <summary>{built.problems.length} rows will not be imported</summary>
              <ul className="plain">
                {built.problems.slice(0, 200).map((p) => (
                  <li key={p.row}>
                    Row {p.row}
                    {p.name && ` (${p.name})`}: {p.problem}
                  </li>
                ))}
              </ul>
            </details>
          )}
        </section>
      )}

      {current && (
        <section className="stack step" aria-live="polite">
          <h2>4. Check, then import</h2>
          <ul className="stats">
            <li>
              <strong>{current.new}</strong> new
            </li>
            <li>
              <strong>{current.updated}</strong> updated
            </li>
            <li>
              <strong>{current.unchanged}</strong> already up to date
            </li>
            <li>
              <strong>{current.duplicates + current.skipped}</strong> ignored
            </li>
          </ul>
          <p className="muted">
            New people get a QR code ID. People already saved keep theirs, and their check-in records are left alone. Nothing has been saved yet.
          </p>
          <OutcomeList title="New people" rows={current.rows.filter((r) => r.action === "new")} />
          <OutcomeList title="People who will be updated" rows={current.rows.filter((r) => r.action === "updated")} showChanges />
          <OutcomeList title="Worth a look" rows={current.rows.filter((r) => r.note)} showNote open />
          <div className="row">
            <button onClick={confirm} disabled={pending || changes === 0}>
              {pending ? "Importing…" : changes === 0 ? "Nothing to import" : `Import ${changes} ${changes === 1 ? "person" : "people"}`}
            </button>
          </div>
        </section>
      )}
    </>
  );
}

function OutcomeList({ title, rows, showChanges, showNote, open }: { title: string; rows: Outcome[]; showChanges?: boolean; showNote?: boolean; open?: boolean }) {
  if (rows.length === 0) return null;
  return (
    <details open={open}>
      <summary>
        {title} ({rows.length})
      </summary>
      <ul className="plain">
        {rows.slice(0, shown).map((r) => (
          <li key={r.row}>
            <strong>{r.name || "(no name)"}</strong>
            {r.email && <span className="muted"> {r.email}</span>}
            {showChanges && r.changes.length > 0 && <span className="muted"> — changes {r.changes.join(", ")}</span>}
            {showNote && r.note && <span className="muted"> — row {r.row}: {r.note}</span>}
          </li>
        ))}
      </ul>
      {rows.length > shown && <p className="muted">Showing the first {shown}.</p>}
    </details>
  );
}
