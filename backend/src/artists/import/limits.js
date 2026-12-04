// The client sets the type from the file extension; the content decides the actual format (readTable)
export const IMPORT_TYPES = [
  'text/csv',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
];
export const IMPORT_MAX_BYTES = 2 * 1024 * 1024;
// ponytail: caps rows after unzipping, not memory during it; only signed-in employees can upload.
// Unzip with a size cap if uploads ever open up.
export const IMPORT_MAX_ROWS = 5000;
