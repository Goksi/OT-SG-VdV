package tech.goksi.vdv.activist.export;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.stream.IntStream;
import org.apache.poi.ss.usermodel.Cell;
import org.apache.poi.ss.usermodel.CellType;
import org.apache.poi.ss.util.CellRangeAddress;
import org.apache.poi.ss.util.CellReference;
import org.apache.poi.xssf.usermodel.XSSFPicture;
import org.apache.poi.xssf.usermodel.XSSFSheet;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.junit.jupiter.api.Test;
import org.springframework.core.io.ClassPathResource;

class ActivistExportWorkbookTest {

  private final ActivistExportWorkbook export = new ActivistExportWorkbook();

  private static ActivistExportRow row(
      String first, String last, String phone, String email, Map<LocalDate, Integer> shifts) {
    return new ActivistExportRow(first, last, phone, email, shifts);
  }

  private static ActivistExportRow plain(int i) {
    return row("Име" + i, "Презиме" + i, "+38160" + i, null, Map.of());
  }

  private XSSFSheet render(List<ActivistExportRow> rows) {
    byte[] bytes = export.render("Петар Петровић", "29.11.2026. 14:35", rows);
    try {
      return new XSSFWorkbook(new ByteArrayInputStream(bytes)).getSheetAt(0);
    } catch (IOException e) {
      throw new UncheckedIOException(e);
    }
  }

  private static XSSFSheet template() {
    try (InputStream in = new ClassPathResource(ActivistExportWorkbook.TEMPLATE).getInputStream()) {
      return new XSSFWorkbook(in).getSheetAt(0);
    } catch (IOException e) {
      throw new UncheckedIOException(e);
    }
  }

  private static Cell cell(XSSFSheet sheet, String ref) {
    CellReference r = new CellReference(ref);
    var row = sheet.getRow(r.getRow());
    return row == null ? null : row.getCell(r.getCol());
  }

  private static boolean blank(Cell c) {
    return c == null || c.getCellType() == CellType.BLANK;
  }

  private static String area(XSSFSheet sheet) {
    return sheet.getTables().stream()
        .filter(t -> "Table_1".equals(t.getName()))
        .findFirst()
        .orElseThrow()
        .getArea()
        .formatAsString();
  }

  @Test
  void replacesUserAndTimePlaceholders() {
    XSSFSheet s = render(List.of());
    assertThat(cell(s, "B1").getStringCellValue())
        .isEqualTo("Експорт из ВдВ апликације\nОд стране: Петар Петровић\nВреме: 29.11.2026. 14:35");
  }

  @Test
  void writesPersonColumnsFromRow6() {
    XSSFSheet s =
        render(
            List.of(
                row("Марко", "Марковић", "+381641234567", "marko@example.com", Map.of()),
                row("Ана", "Анић", "+381601112223", null, Map.of())));
    assertThat(cell(s, "A6").getStringCellValue()).isEqualTo("Марко");
    assertThat(cell(s, "B6").getStringCellValue()).isEqualTo("Марковић");
    assertThat(cell(s, "C6").getStringCellValue()).isEqualTo("+381641234567");
    assertThat(cell(s, "D6").getStringCellValue()).isEqualTo("marko@example.com");
    assertThat(cell(s, "A7").getStringCellValue()).isEqualTo("Ана");
    assertThat(cell(s, "C7").getStringCellValue()).isEqualTo("+381601112223");
    assertThat(blank(cell(s, "D7"))).isTrue();
  }

  @Test
  void writesShiftCountsUnderMatchingDateColumns() {
    XSSFSheet s =
        render(
            List.of(
                row(
                    "А",
                    "Б",
                    "+381641234567",
                    null,
                    Map.of(
                        LocalDate.of(2026, 11, 30), 1,
                        LocalDate.of(2026, 12, 1), 2,
                        LocalDate.of(2026, 12, 25), 1))));
    assertThat(cell(s, "E6").getCellType()).isEqualTo(CellType.NUMERIC);
    assertThat(cell(s, "E6").getNumericCellValue()).isEqualTo(1.0);
    assertThat(cell(s, "F6").getNumericCellValue()).isEqualTo(2.0);
    assertThat(cell(s, "AD6").getCellType()).isEqualTo(CellType.NUMERIC);
    assertThat(cell(s, "AD6").getNumericCellValue()).isEqualTo(1.0);
    for (int c = 6; c <= 28; c++) {
      assertThat(blank(s.getRow(5).getCell(c))).as("column %d", c).isTrue();
    }
  }

  @Test
  void leavesZeroCountsBlank() {
    XSSFSheet s =
        render(List.of(row("А", "Б", "+381641234567", null, Map.of(LocalDate.of(2026, 12, 2), 0))));
    assertThat(blank(cell(s, "G6"))).isTrue();
  }

  @Test
  void ignoresDatesOutsideTemplate() {
    XSSFSheet s =
        render(
            List.of(
                row(
                    "А",
                    "Б",
                    "+381641234567",
                    null,
                    Map.of(LocalDate.of(2026, 11, 29), 3, LocalDate.of(2027, 1, 10), 1))));
    for (int c = 4; c <= 29; c++) {
      assertThat(blank(s.getRow(5).getCell(c))).as("column %d", c).isTrue();
    }
  }

  @Test
  void keepsRowStyles() {
    XSSFSheet t = template();
    XSSFSheet s = render(List.of(plain(1)));
    assertThat(cell(s, "C6").getCellStyle().getIndex())
        .isEqualTo(cell(t, "C6").getCellStyle().getIndex());
    assertThat(cell(s, "A6").getCellStyle().getIndex())
        .isEqualTo(cell(t, "A6").getCellStyle().getIndex());
  }

  @Test
  void growsPastTemplateRowsWithStylesAndTable() {
    XSSFSheet t = template();
    XSSFSheet s = render(IntStream.range(0, 120).mapToObj(ActivistExportWorkbookTest::plain).toList());
    assertThat((Object) s.getRow(124)).isNotNull();
    assertThat(cell(s, "A125").getStringCellValue()).isEqualTo("Име119");
    assertThat(cell(s, "A125").getCellStyle().getIndex())
        .isEqualTo(cell(t, "A6").getCellStyle().getIndex());
    assertThat(cell(s, "C125").getCellStyle().getIndex())
        .isEqualTo(cell(t, "C6").getCellStyle().getIndex());
    assertThat(s.getRow(124).getHeight()).isEqualTo(t.getRow(5).getHeight());
    assertThat(area(s)).isEqualTo("A6:AD125");
    assertThat(s.getLastRowNum()).isEqualTo(124);
  }

  @Test
  void shrinksTableToWrittenRows() {
    XSSFSheet s = render(IntStream.range(0, 3).mapToObj(ActivistExportWorkbookTest::plain).toList());
    assertThat(area(s)).isEqualTo("A6:AD8");
    assertThat(s.getLastRowNum()).isEqualTo(7);
  }

  @Test
  void emptyExportKeepsOneTableRow() {
    XSSFSheet s = render(List.of());
    assertThat(area(s)).isEqualTo("A6:AD6");
    assertThat((Object) s.getRow(5)).isNotNull();
    assertThat(blank(cell(s, "A6"))).isTrue();
    assertThat(s.getLastRowNum()).isEqualTo(5);
  }

  @Test
  void keepsLogoAndHeaderMerges() {
    XSSFSheet s = render(List.of());
    long pictures =
        s.getDrawingPatriarch().getShapes().stream().filter(XSSFPicture.class::isInstance).count();
    assertThat(pictures).isEqualTo(1);
    List<String> merges =
        s.getMergedRegions().stream().map(CellRangeAddress::formatAsString).toList();
    assertThat(merges).contains("A1:A4", "B1:C2", "E4:AD4");
    assertThat(cell(s, "E5").getStringCellValue()).isEqualTo("30.11.2026");
  }

  private static List<String> columnNames(XSSFSheet sheet) {
    return java.util.Arrays.stream(
            sheet.getTables().get(0).getCTTable().getTableColumns().getTableColumnArray())
        .map(c -> c.getName())
        .toList();
  }

  @Test
  void keepsTemplateTableColumnNames() {
    List<String> expected = columnNames(template());
    assertThat(expected).hasSize(30).doesNotHaveDuplicates().doesNotContain("");
    assertThat(columnNames(render(List.of()))).isEqualTo(expected);
    assertThat(
            columnNames(
                render(IntStream.range(0, 3).mapToObj(ActivistExportWorkbookTest::plain).toList())))
        .isEqualTo(expected);
  }
}
