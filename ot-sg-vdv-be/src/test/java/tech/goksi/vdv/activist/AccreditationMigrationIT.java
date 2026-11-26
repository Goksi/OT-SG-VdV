package tech.goksi.vdv.activist;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import javax.sql.DataSource;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.JdbcTemplate;
import tech.goksi.vdv.support.IntegrationTest;

/** V6 runs on a separate schema so the shared {@code public} schema stays untouched. */
@IntegrationTest
class AccreditationMigrationIT {

  private static final String SCHEMA = "accr_mig";

  @Autowired DataSource dataSource;

  @AfterEach
  void dropSchema() {
    new JdbcTemplate(dataSource).execute("DROP SCHEMA IF EXISTS " + SCHEMA + " CASCADE");
  }

  private Flyway flyway(String target) {
    return Flyway.configure().dataSource(dataSource).schemas(SCHEMA).target(target).cleanDisabled(false).load();
  }

  private static void insert(JdbcTemplate jdbc, String phone, boolean made, boolean given) {
    jdbc.update(
        "INSERT INTO accr_mig.activist (first_name, last_name, phone, accreditation_made, accreditation_given, "
            + "type, gender, search_first_name, search_last_name) VALUES ('A', 'B', ?, ?, ?, 'STUDENT', 'MALE', 'a', 'b')",
        phone,
        made,
        given);
  }

  @Test
  void backfillsFromBooleans() {
    Flyway v5 = flyway("5");
    v5.clean();
    v5.migrate();
    JdbcTemplate jdbc = new JdbcTemplate(dataSource);
    insert(jdbc, "+381640000001", false, false); // -> NOT_ORDERED
    insert(jdbc, "+381640000002", true, false); // -> MADE
    insert(jdbc, "+381640000003", true, true); // -> GIVEN
    insert(jdbc, "+381640000004", false, true); // -> GIVEN
    flyway("6").migrate();

    assertThat(jdbc.queryForList("SELECT accreditation FROM accr_mig.activist ORDER BY phone", String.class))
        .containsExactly("NOT_ORDERED", "MADE", "GIVEN", "GIVEN");
    assertThat(
            jdbc.queryForObject(
                "SELECT count(*) FROM information_schema.columns WHERE table_schema = 'accr_mig' "
                    + "AND column_name IN ('accreditation_made', 'accreditation_given')",
                Integer.class))
        .isZero();
  }

  @Test
  void newRowDefaultsToNotOrdered() {
    Flyway v6 = flyway("6");
    v6.clean();
    v6.migrate();
    JdbcTemplate jdbc = new JdbcTemplate(dataSource);
    jdbc.update(
        "INSERT INTO accr_mig.activist (first_name, last_name, phone, type, gender, search_first_name, "
            + "search_last_name) VALUES ('A', 'B', '+381640000009', 'STUDENT', 'MALE', 'a', 'b')");
    assertThat(jdbc.queryForObject("SELECT accreditation FROM accr_mig.activist", String.class))
        .isEqualTo("NOT_ORDERED");
  }

  @Test
  void rejectsUnknownState() {
    Flyway v6 = flyway("6");
    v6.clean();
    v6.migrate();
    JdbcTemplate jdbc = new JdbcTemplate(dataSource);
    assertThatThrownBy(
            () ->
                jdbc.update(
                    "INSERT INTO accr_mig.activist (first_name, last_name, phone, accreditation, type, gender, "
                        + "search_first_name, search_last_name) VALUES ('A', 'B', '+381640000008', 'FOO', "
                        + "'STUDENT', 'MALE', 'a', 'b')"))
        .isInstanceOf(DataIntegrityViolationException.class);
  }
}
