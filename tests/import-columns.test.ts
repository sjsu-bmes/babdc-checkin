// Made-up rows laid out like the column titles in a real registration sheet.
import { describe, expect, it } from "vitest";
import { buildRows, columnNames, findHeaderRow, guessMapping, guessTypes, toGrid } from "../lib/import";

const individuals = toGrid([
  ["Type ", "Date", "Transaction", "Last", "First", "", "Email", "Company", "Department/Title", "University/Community College", "Major", "Food Allergy", "Comp'd/Early/Late/Walk-In", "Amount Paid ($)", "Status"],
  ["Individual", "2027-01-05", "1001", "Lovelace", "Ada", "", "Ada@Example.test", "Made Up Labs", "Engineer", "Fake University", "BME", "", "Early", "50", "Paid"],
  ["Individual", "", "", "", "", "", "", "", "", "", "", "", "", "", ""],
  ["Individual", "2027-01-06", "1002", "Hopper", "", "", "grace@example.test", "", "", "", "", "", "Late", "", ""],
  ["Individual", "2027-01-06", "1003", "Turing", "Alan", "", "not an email", "Fake Corp", "", "", "", "", "Walk-In", "", ""],
  ["Individual", "2027-01-07", "1004", "", "", "", "noname@example.test", "", "", "", "", "", "", "", ""],
]);

const sponsorAttendees = toGrid([
  ["Sponsors 2027", ""],
  ["Level", "Company", "First Name", "Last Name", "Email", "Notes"],
  ["Gold", "Fake Corp", "Linus", "Torvalds", "linus@example.test", ""],
  ["", "", "", "", "", ""],
  ["Silver", "Other Fake Co", "Margaret", "Hamilton", "", "vegetarian"],
]);

describe("finding the header row", () => {
  it("is row 1 when the titles are on top", () => {
    expect(findHeaderRow(individuals)).toBe(1);
  });

  it("skips a title line above the column titles", () => {
    expect(findHeaderRow(sponsorAttendees)).toBe(2);
  });

  it("treats a sheet of bare names as having no titles", () => {
    expect(findHeaderRow(toGrid([["Ada Lovelace"], ["Grace Hopper"]]))).toBe(0);
  });

  it("finds a lone Name title", () => {
    expect(findHeaderRow(toGrid([["Presenter name"], ["Ada Lovelace"]]))).toBe(1);
  });
});

describe("guessing the columns", () => {
  it("reads first and last name, email, company and ticket type", () => {
    const names = columnNames(individuals, 1);
    const m = guessMapping(names);
    expect(m.name).toBeNull();
    expect(names[m.first!]).toBe("First");
    expect(names[m.last!]).toBe("Last");
    expect(names[m.email!]).toBe("Email");
    expect(names[m.organization!]).toBe("Company");
    expect(names[m.organization2!]).toBe("University/Community College");
    expect(names[m.ticketType!]).toBe("Comp'd/Early/Late/Walk-In");
    expect(m.sponsorLevel).toBeNull();
  });

  it("reads a sponsor sheet's level", () => {
    const names = columnNames(sponsorAttendees, 2);
    const m = guessMapping(names);
    expect(names[m.sponsorLevel!]).toBe("Level");
    expect(names[m.first!]).toBe("First Name");
    expect(names[m.last!]).toBe("Last Name");
  });

  it("uses a single name column when there is no first and last", () => {
    const m = guessMapping(["Team", "Name", "Email"]);
    expect(m).toMatchObject({ name: 1, email: 2, first: null, last: null });
  });

  it("names blank and repeated column titles", () => {
    expect(columnNames(toGrid([["A", "", "A"], ["1", "2", "3"]]), 1)).toEqual(["A", "Column B", "A (2)"]);
    expect(columnNames(toGrid([["x", "y"]]), 0)).toEqual(["Column A", "Column B"]);
  });
});

describe("building the rows", () => {
  const names = columnNames(individuals, 1);
  const rows = buildRows(individuals, 1, guessMapping(names));

  it("joins first and last names, lowercases emails and keeps sheet row numbers", () => {
    expect(rows.rows[0]).toMatchObject({ row: 2, name: "Ada Lovelace", email: "ada@example.test", organization: "Made Up Labs", ticket_type: "Early" });
    expect(rows.rows[1]).toMatchObject({ row: 4, name: "Hopper", email: "grace@example.test" });
  });

  it("skips empty rows quietly and reports the ones with problems", () => {
    // Row 3 only has "Individual" in a column that is not imported, so it counts as blank.
    expect([rows.rowsInSheet, rows.blank]).toEqual([5, 1]);
    expect(rows.problems).toEqual([
      { row: 5, name: "Alan Turing", problem: "The email does not look right" },
      { row: 6, name: "", problem: "No name" },
    ]);
    expect(rows.rows).toHaveLength(2);
  });

  it("uses a level for the whole sheet when it has no level column", () => {
    const built = buildRows(individuals, 1, guessMapping(names), { fixedLevel: "gold" });
    expect(built.rows.every((r) => r.sponsor_level === "gold")).toBe(true);
  });

  it("takes a sponsor's own level over the one for the whole sheet", () => {
    const sheet = buildRows(sponsorAttendees, 2, guessMapping(columnNames(sponsorAttendees, 2)), { fixedLevel: "platinum" });
    expect(sheet.rows.map((r) => [r.name, r.sponsor_level])).toEqual([
      ["Linus Torvalds", "Gold"],
      ["Margaret Hamilton", "Silver"],
    ]);
  });

  it("works on a sheet with no titles", () => {
    const grid = toGrid([["Ada Lovelace"], [""], ["Grace Hopper"]]);
    const built = buildRows(grid, 0, { name: 0, first: null, last: null, email: null, organization: null, organization2: null, ticketType: null, sponsorLevel: null });
    expect(built.rows.map((r) => [r.row, r.name])).toEqual([[1, "Ada Lovelace"], [3, "Grace Hopper"]]);
  });
});

describe("guessing the type from the sheet name", () => {
  it.each([
    ["Poster Presenter", ["poster_presenter"]],
    ["Sponsor Attendees", ["sponsor"]],
    ["Volunteers", ["volunteer"]],
    ["Individuals", ["attendee"]],
  ])("%s", (sheet, types) => {
    expect(guessTypes(sheet)).toEqual(types);
  });
});

// Column titles and categories as listed on the registration form for 2027.
const emarket = toGrid([
  ["First Name", "Last Name", "Email", "Company/Organization", "University/School", "Major/Field of Study", "Title/Position/Degree", "Address", "City", "Category", "Price"],
  ["Ada", "Lovelace", "ada@example.test", "Made Up Labs", "", "", "Engineer", "1 Fake St", "San Jose", "Professional", "330"],
  ["Grace", "Hopper", "grace@example.test", "", "Fake University", "BME", "PhD", "2 Fake St", "San Jose", "Students", "80"],
  ["Alan", "Turing", "alan@example.test", "", "Fake University", "CS", "BS", "3 Fake St", "San Jose", "Poster Presentation", "30"],
  ["Linus", "Torvalds", "linus@example.test", "", "Other Fake School", "BME", "MS", "4 Fake St", "Oakland", "Poster Presentation + Printing", "50"],
]);

describe("a registration form export", () => {
  const names = columnNames(emarket, 1);
  const mapping = guessMapping(names);

  it("finds the company and the school as two columns and does not pick up the address", () => {
    expect(names[mapping.organization!]).toBe("Company/Organization");
    expect(names[mapping.organization2!]).toBe("University/School");
    expect(names[mapping.ticketType!]).toBe("Category");
  });

  it("uses the company, or the school when there is no company", () => {
    const built = buildRows(emarket, 1, mapping);
    expect(built.rows.map((r) => r.organization)).toEqual(["Made Up Labs", "Fake University", "Fake University", "Other Fake School"]);
  });

  it("makes anyone in a poster category a poster presenter instead of an attendee", () => {
    const built = buildRows(emarket, 1, mapping, { posterRule: true, types: ["attendee"] });
    expect(built.rows.map((r) => r.types)).toEqual([undefined, undefined, ["poster_presenter"], ["poster_presenter"]]);
  });

  it("keeps the other types chosen for the import", () => {
    const built = buildRows(emarket, 1, mapping, { posterRule: true, types: ["attendee", "guest"] });
    expect(built.rows[2].types).toEqual(["poster_presenter", "guest"]);
  });

  it("does nothing special about posters when the rule is off", () => {
    expect(buildRows(emarket, 1, mapping).rows.every((r) => r.types === undefined)).toBe(true);
  });
});
