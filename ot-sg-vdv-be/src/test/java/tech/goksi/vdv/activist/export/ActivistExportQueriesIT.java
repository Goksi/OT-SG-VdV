package tech.goksi.vdv.activist.export;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.LocalDate;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import tech.goksi.vdv.action.ParticipationRepository;
import tech.goksi.vdv.action.ShiftCountByDate;
import tech.goksi.vdv.activist.Activist;
import tech.goksi.vdv.activist.ActivistRepository;
import tech.goksi.vdv.common.text.NameNormalizer;
import tech.goksi.vdv.support.IntegrationTest;

@IntegrationTest
class ActivistExportQueriesIT {

  @Autowired JdbcTemplate jdbc;
  @Autowired ActivistRepository activists;
  @Autowired ParticipationRepository participations;

  int seq;

  @BeforeEach
  void setUp() {
    jdbc.execute("TRUNCATE action, activist CASCADE");
    seq = 0;
  }

  @Test
  void findLiveForExport_sortsByLastThenFirstName() {
    activist("Ана", "Петровић", 0, false);
    activist("Марко", "Јовић", 0, false);
    activist("Јована", "Петровић", 0, false);

    List<Activist> result = activists.findLiveForExport(false);

    assertThat(result)
        .extracting(a -> a.getLastName() + " " + a.getFirstName())
        .containsExactly("Јовић Марко", "Петровић Ана", "Петровић Јована");
  }

  @Test
  void findLiveForExport_excludesDeleted() {
    activist("Ана", "Петровић", 3, false);
    activist("Марко", "Јовић", 3, true);

    assertThat(activists.findLiveForExport(false)).extracting(Activist::getFirstName).containsExactly("Ана");
    assertThat(activists.findLiveForExport(true)).extracting(Activist::getFirstName).containsExactly("Ана");
  }

  @Test
  void findLiveForExport_onlyWithActionsFiltersZero() {
    activist("Ана", "Петровић", 0, false);
    activist("Марко", "Јовић", 2, false);

    assertThat(activists.findLiveForExport(false)).hasSize(2);
    assertThat(activists.findLiveForExport(true)).extracting(Activist::getFirstName).containsExactly("Марко");
  }

  @Test
  void countShifts_groupsByActivistAndDate() {
    long a = activist("Ана", "Петровић", 3, false);
    long action1 = action(LocalDate.of(2026, 12, 1), true);
    long action2 = action(LocalDate.of(2026, 12, 3), true);
    participate(a, action1, 1);
    participate(a, action1, 2);
    participate(a, action2, 1);

    assertThat(participations.countShiftsByActivistAndDate())
        .containsExactlyInAnyOrder(
            new ShiftCountByDate(a, LocalDate.of(2026, 12, 1), 2),
            new ShiftCountByDate(a, LocalDate.of(2026, 12, 3), 1));
  }

  @Test
  void countShifts_ignoresActiveActions() {
    long a = activist("Ана", "Петровић", 0, false);
    long action = action(LocalDate.of(2026, 12, 1), false);
    participate(a, action, 1);

    assertThat(participations.countShiftsByActivistAndDate()).isEmpty();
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
