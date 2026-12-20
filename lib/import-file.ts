// Reads a spreadsheet inside the browser. The file is never uploaded; only the rows the person
// confirms are sent to the server.
import { toGrid, type Cell, type Grid } from "./import";

export type Sheet = { name: string; grid: Grid };

export const MAX_FILE_BYTES = 10 * 1024 * 1024;

export class FileProblem extends Error {}

export async function readSpreadsheet(file: File): Promise<Sheet[]> {
  if (file.size > MAX_FILE_BYTES) throw new FileProblem("That file is over 10 MB. Is it the right one?");
  if (file.size === 0) throw new FileProblem("That file is empty.");

  const head = new Uint8Array(await file.slice(0, 4).arrayBuffer());
  const isZip = head[0] === 0x50 && head[1] === 0x4b; // .xlsx files are zip files
  const isOldExcel = head[0] === 0xd0 && head[1] === 0xcf; // .xls
  if (isOldExcel) throw new FileProblem("That is an old .xls file. In Excel, choose Save As and pick .xlsx or CSV, then try again.");

  if (isZip) {
    const { default: readExcelFile } = await import("read-excel-file/browser");
    let sheets;
    try {
      sheets = await readExcelFile(file);
    } catch {
      throw new FileProblem("Could not read that Excel file. Try saving it again as .xlsx or CSV.");
    }
    return sheets.map(({ sheet, data }) => ({ name: sheet, grid: toGrid(data as Cell[][]) }));
  }

  if (/\.(xlsx|xlsm|numbers|ods|pdf|docx?)$/i.test(file.name)) {
    throw new FileProblem("Could not read that file. Use an .xlsx or CSV file.");
  }
  const { default: Papa } = await import("papaparse");
  const text = (await file.text()).replace(/^\uFEFF/, "");
  const parsed = Papa.parse<string[]>(text, { skipEmptyLines: false });
  if (parsed.data.length === 0) throw new FileProblem("That file is empty.");
  return [{ name: file.name.replace(/\.[^.]+$/, ""), grid: toGrid(parsed.data) }];
}
