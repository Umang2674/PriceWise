export interface ImportedReviewRow {
  reviewText: string;
  rating: number;
  source?: string;
  reviewedAt?: string;
}

function parseCsvRows(input: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;

  for (let index = 0; index < input.length; index += 1) {
    const character = input[index];
    if (quoted) {
      if (character === '"' && input[index + 1] === '"') {
        field += '"';
        index += 1;
      } else if (character === '"') {
        quoted = false;
      } else {
        field += character;
      }
    } else if (character === '"' && field.length === 0) {
      quoted = true;
    } else if (character === ",") {
      row.push(field);
      field = "";
    } else if (character === "\n" || character === "\r") {
      row.push(field);
      if (row.some((cell) => cell.trim())) rows.push(row);
      row = [];
      field = "";
      if (character === "\r" && input[index + 1] === "\n") index += 1;
    } else {
      field += character;
    }
  }

  if (quoted) throw new Error("CSV contains an unclosed quoted field.");
  row.push(field);
  if (row.some((cell) => cell.trim())) rows.push(row);
  return rows;
}

export function parseReviewCsv(input: string): ImportedReviewRow[] {
  const rows = parseCsvRows(input);
  if (rows.length < 2) throw new Error("CSV must include headers and at least one review.");

  const headers = rows[0].map((header, index) =>
    (index === 0 ? header.replace(/^\uFEFF/, "") : header)
      .trim()
      .toLowerCase()
      .replace(/[\s-]+/g, "_")
  );
  const reviewIndex = ["reviewtext", "review_text", "review", "text"]
    .map((header) => headers.indexOf(header))
    .find((index) => index >= 0);
  const ratingIndex = ["rating", "stars", "star_rating"]
    .map((header) => headers.indexOf(header))
    .find((index) => index >= 0);
  if (reviewIndex === undefined || ratingIndex === undefined) {
    throw new Error("CSV needs reviewText and rating columns.");
  }

  const sourceIndex = headers.findIndex((header) => ["source", "retailer"].includes(header));
  const dateIndex = headers.findIndex((header) =>
    ["reviewedat", "review_date", "date"].includes(header)
  );
  const records = rows.slice(1).map((cells, index) => {
    const reviewText = (cells[reviewIndex] ?? "").trim();
    const rating = Number(cells[ratingIndex]);
    if (!reviewText) throw new Error(`Review text is missing on CSV row ${index + 2}.`);
    if (!Number.isFinite(rating) || rating < 1 || rating > 5) {
      throw new Error(`Rating on CSV row ${index + 2} must be between 1 and 5.`);
    }
    if (reviewText.length > 3000) {
      throw new Error(`Review on CSV row ${index + 2} exceeds 3000 characters.`);
    }

    const record: ImportedReviewRow = { reviewText, rating };
    const source = sourceIndex >= 0 ? cells[sourceIndex]?.trim() : "";
    if (source) record.source = source;
    const reviewedAt = dateIndex >= 0 ? cells[dateIndex]?.trim() : "";
    if (reviewedAt) {
      const parsedDate = new Date(reviewedAt);
      if (Number.isNaN(parsedDate.getTime())) {
        throw new Error(`Review date on CSV row ${index + 2} is invalid.`);
      }
      record.reviewedAt = parsedDate.toISOString();
    }
    return record;
  });

  if (records.length > 200) {
    throw new Error("Import up to 200 review rows at a time.");
  }
  return records;
}
