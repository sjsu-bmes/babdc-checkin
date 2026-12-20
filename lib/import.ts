// Turns a spreadsheet into the rows the import function takes. Plain functions, no browser or
// server code, so the same file is used by the screen and the tests.

export type Cell = string | number | boolean | Date | null | undefined;
export type Grid = string[][];

export const ATTENDEE_TYPES = ["attendee", "poster_presenter", "sponsor", "volunteer", "advisor", "lead", "speaker", "guest"] as const;
export type AttendeeType = (typeof ATTENDEE_TYPES)[number];
export const SPONSOR_LEVELS = ["diamond", "platinum", "gold", "silver"] as const;

export const MAX_ROWS = 5000;

export type Mapping = {
  name: number | null;
  first: number | null;
  last: number | null;
  email: number | null;
  organization: number | null;
  organization2: number | null;
  ticketType: number | null;
  sponsorLevel: number | null;
};

export type ImportRow = {
  row: number;
  name: string;
  email: string;
  organization: string;
  ticket_type: string;
  sponsor_level: string;
  // Only set when this row's own types differ from the ones chosen for the whole import.
  types?: string[];
};

export type Problem = { row: number; name: string; problem: string };

export function toText(value: Cell): string {
  if (value === null || value === undefined) return "";
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? "" : value.toISOString().slice(0, 10);
  return String(value).replace(/\s+/g, " ").trim();
}

export function toGrid(rows: Cell[][]): Grid {
  return rows.map((row) => row.map(toText));
}

export const looksLikeEmail = (text: string) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(text);

const isEmpty = (row: string[]) => row.every((cell) => cell === "");

// The 1-based number of the row holding the column titles, or 0 if the sheet seems to have none.
// Some sheets start with a title line, so the first row is not always the one.
export function findHeaderRow(grid: Grid): number {
  const limit = Math.min(grid.length, 20);
  for (let i = 0; i < limit; i++) {
    const cells = grid[i].filter((cell) => cell !== "");
    const titleLike = cells.every((cell) => !looksLikeEmail(cell) && !/^[\d.,$\s-]+$/.test(cell));
    if (cells.length >= 2 && titleLike) return i + 1;
  }
  const first = grid.findIndex((row) => !isEmpty(row));
  if (first >= 0 && first < limit && grid[first].filter((cell) => cell !== "").length === 1 && /name/i.test(grid[first].find((c) => c !== "")!)) {
    return first + 1;
  }
  return 0;
}

export function columnLetter(index: number): string {
  let letters = "";
  for (let n = index + 1; n > 0; n = Math.floor((n - 1) / 26)) letters = String.fromCharCode(65 + ((n - 1) % 26)) + letters;
  return letters;
}

// Names for the columns of the rows below the header. A blank title becomes "Column C".
export function columnNames(grid: Grid, headerRow: number): string[] {
  const width = Math.max(0, ...grid.slice(headerRow).map((row) => row.length), headerRow > 0 ? (grid[headerRow - 1]?.length ?? 0) : 0);
  const titles = headerRow > 0 ? (grid[headerRow - 1] ?? []) : [];
  const seen = new Map<string, number>();
  return Array.from({ length: width }, (_, i) => {
    const base = titles[i] || `Column ${columnLetter(i)}`;
    const count = (seen.get(base) ?? 0) + 1;
    seen.set(base, count);
    return count > 1 ? `${base} (${count})` : base;
  });
}

const plain = (title: string) => title.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

// Best guess at which column is which, from the column titles. Each column is used once.
export function guessMapping(names: string[]): Mapping {
  const titles = names.map(plain);
  const used = new Set<number>();
  const find = (...patterns: RegExp[]) => {
    for (const pattern of patterns) {
      const index = titles.findIndex((title, i) => !used.has(i) && pattern.test(title));
      if (index >= 0) {
        used.add(index);
        return index;
      }
    }
    return null;
  };
  const email = find(/e ?mail/);
  const first = find(/^first( name)?$/, /^given( name)?$/);
  const last = find(/^last( name)?$/, /^surname$/, /^family( name)?$/);
  const name = first !== null && last !== null ? null : find(/^(full |your |attendee |participant |presenter )?name$/);
  return {
    name,
    first,
    last,
    email,
    organization: find(/company|organi[sz]ation|employer/),
    organization2: find(/university|school|college/),
    ticketType: find(/ticket|categor|early|comp d|registration type|price tier/),
    sponsorLevel: find(/^(sponsor |sponsorship )?(level|tier)$/, /sponsorship/),
  };
}

// A guess at what kind of people a sheet holds, from its name.
export function guessTypes(sheetName: string): AttendeeType[] {
  const title = sheetName.toLowerCase();
  if (title.includes("poster")) return ["poster_presenter"];
  if (title.includes("sponsor")) return ["sponsor"];
  if (title.includes("volunteer")) return ["volunteer"];
  return ["attendee"];
}

export type Built = {
  rows: ImportRow[];
  problems: Problem[];
  blank: number;
  rowsInSheet: number;
};

export type BuildOptions = {
  // Sponsor level for rows whose own cell is empty.
  fixedLevel?: string;
  // The types chosen for the whole import.
  types?: AttendeeType[];
  // A category that mentions "poster" (eMarket has "Poster Presentation" and "Poster Presentation + Printing")
  // makes that person a poster presenter instead of a plain attendee.
  posterRule?: boolean;
};

export function posterTypes(types: AttendeeType[]): AttendeeType[] {
  const swapped = types.map((t) => (t === "attendee" ? "poster_presenter" : t));
  return swapped.includes("poster_presenter") ? [...new Set(swapped)] : [...swapped, "poster_presenter"];
}

export function buildRows(grid: Grid, headerRow: number, mapping: Mapping, options: BuildOptions = {}): Built {
  const { fixedLevel = "", types = ["attendee"], posterRule = false } = options;
  const get = (row: string[], column: number | null) => (column === null ? "" : (row[column] ?? ""));
  const rows: ImportRow[] = [];
  const problems: Problem[] = [];
  let blank = 0;
  let rowsInSheet = 0;

  for (let i = headerRow; i < grid.length; i++) {
    const cells = grid[i];
    if (isEmpty(cells)) continue;
    rowsInSheet++;
    const name =
      mapping.name !== null ? get(cells, mapping.name) : [get(cells, mapping.first), get(cells, mapping.last)].filter(Boolean).join(" ");
    const email = get(cells, mapping.email).toLowerCase();
    const organization = get(cells, mapping.organization) || get(cells, mapping.organization2);
    const ticket_type = get(cells, mapping.ticketType);
    const sponsor_level = get(cells, mapping.sponsorLevel) || fixedLevel;
    const number = i + 1;

    if (!name && !email && !organization && !ticket_type) {
      blank++;
      continue;
    }
    if (!name) {
      problems.push({ row: number, name: "", problem: "No name" });
    } else if (email && !looksLikeEmail(email)) {
      problems.push({ row: number, name, problem: "The email does not look right" });
    } else if ([name, email, organization, ticket_type].some((value) => value.length > 200)) {
      problems.push({ row: number, name, problem: "A value is longer than 200 characters" });
    } else {
      const row: ImportRow = { row: number, name, email, organization, ticket_type, sponsor_level };
      if (posterRule && /poster/i.test(ticket_type)) row.types = posterTypes(types);
      rows.push(row);
    }
  }
  return { rows, problems, blank, rowsInSheet };
}
