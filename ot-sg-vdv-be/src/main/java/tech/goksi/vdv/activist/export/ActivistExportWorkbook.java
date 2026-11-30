package tech.goksi.vdv.activist.export;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.io.UncheckedIOException;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;
import java.util.Arrays;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import javax.xml.XMLConstants;
import javax.xml.parsers.DocumentBuilderFactory;
import javax.xml.parsers.ParserConfigurationException;
import javax.xml.transform.Transformer;
import javax.xml.transform.TransformerException;
import javax.xml.transform.TransformerFactory;
import javax.xml.transform.dom.DOMSource;
import javax.xml.transform.stream.StreamResult;
import org.apache.poi.openxml4j.exceptions.InvalidFormatException;
import org.apache.poi.openxml4j.opc.OPCPackage;
import org.apache.poi.openxml4j.opc.PackagePart;
import org.apache.poi.openxml4j.opc.PackagePartName;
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
import org.openxmlformats.schemas.spreadsheetml.x2006.main.CTTableColumn;
import org.springframework.core.io.ClassPathResource;
import org.w3c.dom.Document;
import org.w3c.dom.Element;
import org.w3c.dom.NodeList;
import org.xml.sax.SAXException;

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

      List<String> columnNames =
          Arrays.stream(table.getCTTable().getTableColumns().getTableColumnArray())
              .map(CTTableColumn::getName)
              .toList();
      PackagePartName tablePart = table.getPackagePart().getPartName();
      String tableContentType = table.getPackagePart().getContentType();

      ByteArrayOutputStream out = new ByteArrayOutputStream();
      workbook.write(out);
      return restoreColumnNames(out.toByteArray(), tablePart, tableContentType, columnNames);
    } catch (IOException | InvalidFormatException e) {
      throw new UncheckedIOException(new IOException(e));
    }
  }

  /**
   * XSSFTable.writeTo() renames the table columns after the cells of the table's first row, even
   * when the table has no header row (headerRowCount=0). That would put activist data into the
   * table definition, with empty and duplicate names. So the written table part is rewritten with
   * the template's original column names.
   */
  private static byte[] restoreColumnNames(
      byte[] written, PackagePartName tablePart, String contentType, List<String> names)
      throws IOException, InvalidFormatException {
    try (OPCPackage pkg = OPCPackage.open(new ByteArrayInputStream(written))) {
      Document xml;
      try (InputStream in = pkg.getPart(tablePart).getInputStream()) {
        DocumentBuilderFactory factory = DocumentBuilderFactory.newInstance();
        factory.setNamespaceAware(true);
        factory.setFeature(XMLConstants.FEATURE_SECURE_PROCESSING, true);
        xml = factory.newDocumentBuilder().parse(in);
      } catch (ParserConfigurationException | SAXException e) {
        throw new IllegalStateException("Cannot parse the written table part", e);
      }
      NodeList columns = xml.getElementsByTagNameNS("*", "tableColumn");
      for (int i = 0; i < columns.getLength() && i < names.size(); i++) {
        ((Element) columns.item(i)).setAttribute("name", names.get(i));
      }
      pkg.removePart(tablePart);
      PackagePart replacement = pkg.createPart(tablePart, contentType);
      try (OutputStream partOut = replacement.getOutputStream()) {
        TransformerFactory tf = TransformerFactory.newInstance();
        tf.setFeature(XMLConstants.FEATURE_SECURE_PROCESSING, true);
        Transformer t = tf.newTransformer();
        t.transform(new DOMSource(xml), new StreamResult(partOut));
      } catch (TransformerException e) {
        throw new IllegalStateException("Cannot write the table part", e);
      }
      ByteArrayOutputStream result = new ByteArrayOutputStream();
      pkg.save(result);
      return result.toByteArray();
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
