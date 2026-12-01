package tech.goksi.vdv.activist.export;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import jakarta.servlet.http.Cookie;
import java.io.ByteArrayInputStream;
import java.time.LocalDate;
import java.util.List;
import org.apache.poi.ss.usermodel.Cell;
import org.apache.poi.ss.usermodel.CellType;
import org.apache.poi.xssf.usermodel.XSSFSheet;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;
import tech.goksi.vdv.common.text.NameNormalizer;
import tech.goksi.vdv.support.IntegrationTest;
import tech.goksi.vdv.support.TestSessions;
import tech.goksi.vdv.user.AppUser;

@IntegrationTest
class ActivistExportIT {

  static final String XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

  @Autowired MockMvc mvc;
  @Autowired TestSessions sessions;
  @Autowired JdbcTemplate jdbc;

  AppUser user;
  Cookie coordinator;
  int seq;

  @BeforeEach
  void setUp() {
    jdbc.execute("TRUNCATE action, activist CASCADE");
    seq = 0;
    user = sessions.activeCoordinator();
    coordinator = sessions.cookieFor(user);
  }

  @Test
  void export_returnsXlsxAttachment() throws Exception {
    mvc.perform(get("/api/activists/export").cookie(coordinator))
        .andExpect(status().isOk())
        .andExpect(content().contentType(XLSX))
        .andExpect(
            header()
                .string(
                    "Content-Disposition",
                    org.hamcrest.Matchers.matchesPattern(
                        "^attachment; filename=\"stari-grad-aktivisti-eksport-\\d{4}-\\d{2}-\\d{2}-\\d{4}\\.xlsx\"$")))
        .andExpect(
            header()
                .string("Cache-Control", org.hamcrest.Matchers.containsString("no-store")));
  }

  @Test
  void export_headerNamesInitiatorAndTime() throws Exception {
    XSSFSheet sheet = sheet("/api/activists/export");

    String header = sheet.getRow(0).getCell(1).getStringCellValue();
    assertThat(header).contains("Од стране: " + user.getDisplayName());
    assertThat(header).containsPattern("Време: \\d{2}\\.\\d{2}\\.\\d{4}\\. \\d{2}:\\d{2}");
  }

  @Test
  void export_countsShiftsPerTemplateDate() throws Exception {
    long a = activist("Ана", "Петровић", 2, false);
    long action1 = action(LocalDate.of(2026, 12, 1), true);
    long action2 = action(LocalDate.of(2026, 12, 3), true);
    participate(a, action1, 1);
    participate(a, action1, 2);
    participate(a, action2, 1);

    XSSFSheet sheet = sheet("/api/activists/export");

    assertThat(sheet.getRow(5).getCell(5).getNumericCellValue()).isEqualTo(2);
    assertThat(sheet.getRow(5).getCell(7).getNumericCellValue()).isEqualTo(1);
    assertThat(blank(sheet.getRow(5).getCell(6))).isTrue();
    assertThat(blank(sheet.getRow(5).getCell(8))).isTrue();
  }

  @Test
  void export_ignoresUnfinishedActions() throws Exception {
    long a = activist("Ана", "Петровић", 0, false);
    long action = action(LocalDate.of(2026, 12, 2), false);
    participate(a, action, 1);

    XSSFSheet sheet = sheet("/api/activists/export");

    assertThat(sheet.getRow(5).getCell(0).getStringCellValue()).isNotBlank();
    assertThat(blank(sheet.getRow(5).getCell(6))).isTrue();
  }

  @Test
  void export_allByDefault_onlyWithActionsWhenAsked() throws Exception {
    activist("Ана", "Арсић", 2, false);
    activist("Богдан", "Бабић", 0, false);

    assertThat(firstNames(sheet("/api/activists/export"))).containsExactly("Ана", "Богдан");
    assertThat(firstNames(sheet("/api/activists/export?onlyWithActions=true"))).containsExactly("Ана");
  }

  @Test
  void export_excludesDeletedActivists() throws Exception {
    activist("Ана", "Арсић", 2, false);
    activist("Богдан", "Бабић", 2, true);

    assertThat(firstNames(sheet("/api/activists/export"))).containsExactly("Ана");
  }

  @Test
  void export_forbiddenForPendingUser() throws Exception {
    mvc.perform(get("/api/activists/export").cookie(sessions.cookieFor(sessions.pending())))
        .andExpect(status().isForbidden());
  }

  private XSSFSheet sheet(String url) throws Exception {
    byte[] body =
        mvc.perform(get(url).cookie(coordinator))
            .andExpect(status().isOk())
            .andReturn()
            .getResponse()
            .getContentAsByteArray();
    return new XSSFWorkbook(new ByteArrayInputStream(body)).getSheetAt(0);
  }

  /** First names in the data rows (row index 5 onwards), up to the first empty one. */
  private List<String> firstNames(XSSFSheet sheet) {
    List<String> names = new java.util.ArrayList<>();
    for (int r = 5; r <= sheet.getLastRowNum(); r++) {
      var row = sheet.getRow(r);
      if (row == null || blank(row.getCell(0))) {
        break;
      }
      names.add(row.getCell(0).getStringCellValue());
    }
    return names;
  }

  private static boolean blank(Cell cell) {
    return cell == null
        || cell.getCellType() == CellType.BLANK
        || (cell.getCellType() == CellType.STRING && cell.getStringCellValue().isBlank());
  }

  private long activist(String first, String last, int actionCount, boolean deleted) {
    seq++;
    return jdbc.queryForObject(
        """
        INSERT INTO activist (first_name, last_name, phone, type, gender, action_count,
                              search_first_name, search_last_name, deleted_at)
        VALUES (?, ?, ?, 'STUDENT', 'MALE', ?, ?, ?, CASE WHEN ? THEN now() END)
        RETURNING id
        """,
        Long.class,
        first,
        last,
        "06000000" + seq,
        actionCount,
        NameNormalizer.normalize(first),
        NameNormalizer.normalize(last),
        deleted);
  }

  private long action(LocalDate date, boolean finished) {
    return jdbc.queryForObject(
        """
        INSERT INTO action (name, action_date, location, status, finished_at)
        VALUES ('Акција', ?, 'Локација', ?, CASE WHEN ? THEN now() END)
        RETURNING id
        """,
        Long.class,
        date,
        finished ? "FINISHED" : "ACTIVE",
        finished);
  }

  private void participate(long activistId, long actionId, int shiftNumber) {
    List<Long> existing =
        jdbc.queryForList("SELECT id FROM shift WHERE action_id = ? AND number = ?", Long.class, actionId, shiftNumber);
    long shiftId =
        existing.isEmpty()
            ? jdbc.queryForObject(
                "INSERT INTO shift (action_id, number) VALUES (?, ?) RETURNING id", Long.class, actionId, shiftNumber)
            : existing.get(0);
    jdbc.update(
        "INSERT INTO participation (activist_id, action_id, shift_id, shift_number, team_number) VALUES (?, ?, ?, ?, 1)",
        activistId,
        actionId,
        shiftId,
        shiftNumber);
  }
}
