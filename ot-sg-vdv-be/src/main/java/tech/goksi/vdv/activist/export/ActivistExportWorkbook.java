package tech.goksi.vdv.activist.export;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.apache.poi.ss.SpreadsheetVersion;
import org.apache.poi.ss.usermodel.Cell;
import org.apache.poi.ss.usermodel.CellStyle;
import org.apache.poi.ss.usermodel.CellType;
import org.apache.poi.ss.usermodel.Row;
import org.apache.poi.ss.util.AreaReference;
import org.apache.poi.ss.util.CellReference;
import org.apache.poi.xssf.usermodel.XSSFSheet;
import org.apache.poi.xssf.usermodel.XSSFTable;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.springframework.core.io.ClassPathResource;

/** Fills the activists export template (header, one row per activist, shifts per date). */
public final class ActivistExportWorkbook {

  public static final String TEMPLATE = "export-template.xlsx";

  private static final String HEADER_CELL = "B1";
  private static final int DATE_HEADER_ROW = 4;
  private static final int FIRST_DATE_COLUMN = 4;
  private static final int LAST_COLUMN = 29;
  private static final int FIRST_DATA_ROW = 5;
  private static final DateTimeFormatter DATE_PATTERN = DateTimeFormatter.ofPattern("dd.MM.yyyy");
  private static final String TABLE_NAME = "Table_1";

  public byte[] render(String user, String time, List<ActivistExportRow> rows) {
    try (InputStream in = new ClassPathResource(TEMPLATE).getInputStream();
        XSSFWorkbook workbook = new XSSFWorkbook(in)) {
      XSSFSheet sheet = workbook.getSheetAt(0);

      CellReference header = new CellReference(HEADER_CELL);
      Cell headerCell = sheet.getRow(header.getRow()).getCell(header.getCol());
      headerCell.setCellValue(
          headerCell.getStringCellValue().replace("{user}", user).replace("{time}", time));

      Map<LocalDate, Integer> columnByDate = readDateColumns(sheet);
      Row styleRow = sheet.getRow(FIRST_DATA_ROW);
      CellStyle[] styles = new CellStyle[LAST_COLUMN + 1];
      for (int c = 0; c <= LAST_COLUMN; c++) {
        Cell cell = styleRow.getCell(c);
        styles[c] = cell == null ? null : cell.getCellStyle();
      }
      short height = styleRow.getHeight();
      int templateLastRow = sheet.getLastRowNum();

      for (int i = 0; i < rows.size(); i++) {
        Row row = sheet.getRow(FIRST_DATA_ROW + i);
        if (row == null) {
          row = sheet.createRow(FIRST_DATA_ROW + i);
          row.setHeight(height);
          for (int c = 0; c <= LAST_COLUMN; c++) {
            if (styles[c] != null) {
              row.createCell(c, CellType.BLANK).setCellStyle(styles[c]);
            }
          }
        }
        write(row, rows.get(i), columnByDate);
      }

      int lastRow = FIRST_DATA_ROW + Math.max(rows.size(), 1) - 1;
      for (int r = lastRow + 1; r <= templateLastRow; r++) {
        Row stale = sheet.getRow(r);
        if (stale != null) {
          sheet.removeRow(stale);
        }
      }

      XSSFTable table =
          sheet.getTables().stream()
              .filter(t -> TABLE_NAME.equals(t.getName()))
              .findFirst()
              .orElseThrow(() -> new IllegalStateException("Missing table " + TABLE_NAME));
      // XSSFTable.setArea() refuses a one-row area even though this table has no header row.
      table
          .getCTTable()
          .setRef(
              new AreaReference(
                      new CellReference(FIRST_DATA_ROW, 0),
                      new CellReference(lastRow, LAST_COLUMN),
                      SpreadsheetVersion.EXCEL2007)
                  .formatAsString());

      ByteArrayOutputStream out = new ByteArrayOutputStream();
      workbook.write(out);
      return out.toByteArray();
    } catch (IOException e) {
      throw new UncheckedIOException(e);
    }
  }

  private static Map<LocalDate, Integer> readDateColumns(XSSFSheet sheet) {
    Map<LocalDate, Integer> columns = new HashMap<>();
    Row headerRow = sheet.getRow(DATE_HEADER_ROW);
    for (int c = FIRST_DATE_COLUMN; c <= LAST_COLUMN; c++) {
      Cell cell = headerRow.getCell(c);
      if (cell == null || cell.getCellType() != CellType.STRING) {
        continue;
      }
      try {
        columns.put(LocalDate.parse(cell.getStringCellValue().trim(), DATE_PATTERN), c);
      } catch (DateTimeParseException ignored) {
        // not a date column; skip so a template edit cannot break the export
      }
    }
    return columns;
  }

  private static void write(Row row, ActivistExportRow data, Map<LocalDate, Integer> columnByDate) {
    cell(row, 0).setCellValue(data.firstName());
    cell(row, 1).setCellValue(data.lastName());
    cell(row, 2).setCellValue(data.phone());
    if (data.email() != null) {
      cell(row, 3).setCellValue(data.email());
    }
    data.shiftsByDate()
        .forEach(
            (date, count) -> {
              Integer column = columnByDate.get(date);
              if (column != null && count != null && count > 0) {
                cell(row, column).setCellValue(count);
              }
            });
  }

  private static Cell cell(Row row, int column) {
    Cell cell = row.getCell(column);
    return cell != null ? cell : row.createCell(column);
  }
}
