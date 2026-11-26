package tech.goksi.vdv.activist;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.hasItems;
import static org.hamcrest.Matchers.hasSize;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.doReturn;
import static org.mockito.Mockito.reset;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import jakarta.servlet.http.Cookie;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Optional;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import tech.goksi.vdv.support.IntegrationTest;
import tech.goksi.vdv.support.TestSessions;
import tools.jackson.databind.json.JsonMapper;

@IntegrationTest
class ActivistCrudIT {

  @Autowired MockMvc mvc;
  @Autowired TestSessions sessions;
  @Autowired JsonMapper json;
  @Autowired JdbcTemplate jdbc;
  @MockitoSpyBean ActivistRepository repository;

  Cookie coordinator;

  @BeforeEach
  void setUp() {
    jdbc.execute("TRUNCATE activist, action CASCADE");
    coordinator = sessions.cookieFor(sessions.activeCoordinator());
  }

  @AfterEach
  void resetSpy() {
    reset(repository);
  }

  static Map<String, Object> valid() {
    Map<String, Object> body = new LinkedHashMap<>();
    body.put("firstName", "Марко");
    body.put("lastName", "Марковић");
    body.put("email", null);
    body.put("phone", "064 123 4567");
    body.put("trainingCompleted", true);
    body.put("accreditation", "NOT_ORDERED");
    body.put("whatsappJoined", true);
    body.put("type", "STUDENT");
    body.put("facultyOrProfession", "ФОН");
    body.put("gender", "MALE");
    return body;
  }

  private static Map<String, Object> with(String key, Object value) {
    Map<String, Object> body = valid();
    body.put(key, value);
    return body;
  }

  private ResultActions create(Map<String, Object> body) throws Exception {
    return mvc.perform(
        post("/api/activists")
            .cookie(coordinator)
            .with(csrf())
            .contentType(MediaType.APPLICATION_JSON)
            .content(json.writeValueAsString(body)));
  }

  private ResultActions update(long id, Map<String, Object> body) throws Exception {
    return mvc.perform(
        put("/api/activists/" + id)
            .cookie(coordinator)
            .with(csrf())
            .contentType(MediaType.APPLICATION_JSON)
            .content(json.writeValueAsString(body)));
  }

  private long createdId(Map<String, Object> body) throws Exception {
    String response = create(body).andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
    return json.readTree(response).get("id").asLong();
  }

  private ResultActions softDelete(long id) throws Exception {
    return mvc.perform(delete("/api/activists/" + id).cookie(coordinator).with(csrf()));
  }

  @Test
  void createNormalizesPhone() throws Exception {
    create(valid())
        .andExpect(status().isCreated())
        .andExpect(jsonPath("$.id").isNumber())
        .andExpect(jsonPath("$.phone").value("+381641234567"))
        .andExpect(jsonPath("$.firstName").value("Марко"))
        .andExpect(jsonPath("$.type").value("STUDENT"))
        .andExpect(jsonPath("$.gender").value("MALE"))
        .andExpect(jsonPath("$.trainingCompleted").value(true))
        .andExpect(jsonPath("$.whatsappJoined").value(true))
        .andExpect(jsonPath("$.facultyOrProfession").value("ФОН"))
        .andExpect(jsonPath("$.email").isEmpty())
        .andExpect(jsonPath("$.actionCount").value(0))
        .andExpect(jsonPath("$.participations", hasSize(0)));
  }

  @Test
  void createAndUpdateAccreditation() throws Exception {
    long id =
        json.readTree(
                create(with("accreditation", "ORDERED"))
                    .andExpect(status().isCreated())
                    .andExpect(jsonPath("$.accreditation").value("ORDERED"))
                    .andExpect(jsonPath("$.accreditationMade").doesNotExist())
                    .andReturn()
                    .getResponse()
                    .getContentAsString())
            .get("id")
            .asLong();
    update(id, with("accreditation", "GIVEN"))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.accreditation").value("GIVEN"));
    mvc.perform(get("/api/activists/" + id).cookie(coordinator))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.accreditation").value("GIVEN"));
  }

  @Test
  void createTrimsStrings() throws Exception {
    Map<String, Object> body = valid();
    body.put("firstName", "  Ана ");
    body.put("email", " ana@example.com ");
    create(body)
        .andExpect(status().isCreated())
        .andExpect(jsonPath("$.firstName").value("Ана"))
        .andExpect(jsonPath("$.email").value("ana@example.com"));
  }

  @Test
  void createRejectsInvalidPhone() throws Exception {
    create(with("phone", "123"))
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.code").value("VALIDATION_FAILED"))
        .andExpect(jsonPath("$.fieldErrors[0].field").value("phone"))
        .andExpect(jsonPath("$.fieldErrors[0].code").value("PHONE_INVALID"));
  }

  @Test
  void missingRequiredFields() throws Exception {
    Map<String, Object> body = valid();
    body.put("firstName", " ");
    body.put("lastName", null);
    body.put("phone", "");
    body.put("type", null);
    body.put("gender", null);
    body.remove("accreditation");
    create(body)
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.code").value("VALIDATION_FAILED"))
        .andExpect(jsonPath("$.fieldErrors", hasSize(6)))
        .andExpect(
            jsonPath("$.fieldErrors[*].field", hasItems("firstName", "lastName", "phone", "type", "gender", "accreditation")))
        .andExpect(jsonPath("$.fieldErrors[*].code", hasItems("REQUIRED")));
  }

  @Test
  void tooLongAndBadEmail() throws Exception {
    Map<String, Object> body = valid();
    body.put("firstName", "x".repeat(101));
    body.put("email", "not-an-email");
    create(body)
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.fieldErrors[?(@.field=='firstName')].code").value("TOO_LONG"))
        .andExpect(jsonPath("$.fieldErrors[?(@.field=='email')].code").value("EMAIL_INVALID"));
  }

  @Test
  void duplicatePhoneAfterNormalizationIs409() throws Exception {
    createdId(with("phone", "0641234567"));
    create(with("phone", "+381 64 123 4567"))
        .andExpect(status().isConflict())
        .andExpect(jsonPath("$.code").value("PHONE_TAKEN"));
  }

  @Test
  void duplicateEmailCaseInsensitiveIs409() throws Exception {
    Map<String, Object> first = with("email", "ana@example.com");
    createdId(first);
    Map<String, Object> second = with("email", "ANA@Example.com");
    second.put("phone", "0651112222");
    create(second).andExpect(status().isConflict()).andExpect(jsonPath("$.code").value("EMAIL_TAKEN"));
  }

  @Test
  void emailOptional() throws Exception {
    createdId(with("email", null));
    Map<String, Object> second = with("email", "");
    second.put("phone", "0651112222");
    create(second).andExpect(status().isCreated()).andExpect(jsonPath("$.email").isEmpty());
  }

  @Test
  void blankFacultyBecomesNull() throws Exception {
    create(with("facultyOrProfession", "   "))
        .andExpect(status().isCreated())
        .andExpect(jsonPath("$.facultyOrProfession").isEmpty());
  }

  @Test
  void actionCountStaysZero() throws Exception {
    Map<String, Object> body = with("actionCount", 7);
    long id = createdId(body);
    update(id, body).andExpect(status().isOk()).andExpect(jsonPath("$.actionCount").value(0));
    mvc.perform(get("/api/activists/" + id).cookie(coordinator)).andExpect(jsonPath("$.actionCount").value(0));
  }

  @Test
  void updateKeepsOwnPhone() throws Exception {
    long id = createdId(valid());
    Map<String, Object> body = with("phone", "+381641234567");
    body.put("lastName", "Петровић");
    update(id, body)
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.id").value(id))
        .andExpect(jsonPath("$.lastName").value("Петровић"))
        .andExpect(jsonPath("$.phone").value("+381641234567"));
  }

  @Test
  void updateToOthersPhoneIs409() throws Exception {
    createdId(valid());
    long other = createdId(with("phone", "0651112222"));
    update(other, valid()).andExpect(status().isConflict()).andExpect(jsonPath("$.code").value("PHONE_TAKEN"));
  }

  @Test
  void updateUnknownIs404() throws Exception {
    update(999_999, valid()).andExpect(status().isNotFound()).andExpect(jsonPath("$.code").value("NOT_FOUND"));
  }

  @Test
  void softDeleteHidesFromGet() throws Exception {
    long id = createdId(valid());
    mvc.perform(get("/api/activists/" + id).cookie(coordinator)).andExpect(status().isOk());
    softDelete(id).andExpect(status().isNoContent());
    mvc.perform(get("/api/activists/" + id).cookie(coordinator))
        .andExpect(status().isNotFound())
        .andExpect(jsonPath("$.code").value("NOT_FOUND"));
    update(id, valid()).andExpect(status().isNotFound());
    softDelete(id).andExpect(status().isNotFound());
    Integer rows = jdbc.queryForObject("select count(*) from activist where id = ?", Integer.class, id);
    org.assertj.core.api.Assertions.assertThat(rows).isEqualTo(1);
  }

  /** Inserts an action with one shift, one sign-up of the activist and a team holding it; returns the action id. */
  private long actionWithTeam(long activistId, String status) {
    long action =
        jdbc.queryForObject(
            "insert into action (name, action_date, location, status, finished_at)"
                + " values ('A', '2026-12-01', 'L', ?, case when ? = 'FINISHED' then now() end) returning id",
            Long.class,
            status,
            status);
    long shift =
        jdbc.queryForObject("insert into shift (action_id, number) values (?, 1) returning id", Long.class, action);
    long signup =
        jdbc.queryForObject(
            "insert into shift_signup (shift_id, activist_id) values (?, ?) returning id", Long.class, shift, activistId);
    long team = jdbc.queryForObject("insert into team (shift_id, number) values (?, 1) returning id", Long.class, shift);
    jdbc.update("insert into team_member (team_id, signup_id) values (?, ?)", team, signup);
    return action;
  }

  @Test
  void softDeleteRemovesFromActiveShiftsButNotFinished() throws Exception {
    long id = createdId(valid());
    long active = actionWithTeam(id, "ACTIVE");
    long finished = actionWithTeam(id, "FINISHED");

    softDelete(id).andExpect(status().isNoContent());

    assertThat(jdbc.queryForList("select a.status from shift_signup s join shift sh on sh.id = s.shift_id"
                + " join action a on a.id = sh.action_id", String.class))
        .containsExactly("FINISHED");
    assertThat(jdbc.queryForObject("select count(*) from team_member", Integer.class)).isEqualTo(1);
    mvc.perform(get("/api/actions/" + active).cookie(coordinator))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.shifts[0].signups", hasSize(0)))
        .andExpect(jsonPath("$.shifts[0].teams", hasSize(1)))
        .andExpect(jsonPath("$.shifts[0].teams[0].members", hasSize(0)));
    mvc.perform(get("/api/actions/" + finished).cookie(coordinator))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.shifts[0].signups[*].id", contains((int) id)))
        .andExpect(jsonPath("$.shifts[0].signups[0].deleted").value(true))
        .andExpect(jsonPath("$.shifts[0].teams[0].members[*].id", contains((int) id)))
        .andExpect(jsonPath("$.shifts[0].teams[0].members[0].deleted").value(true));
  }

  @Test
  void phoneOfDeletedActivistCanBeReused() throws Exception {
    long id = createdId(valid());
    softDelete(id).andExpect(status().isNoContent());
    create(valid()).andExpect(status().isCreated());
  }

  @Test
  void emailOfDeletedActivistCanBeReused() throws Exception {
    long id = createdId(with("email", "ana@example.com"));
    softDelete(id).andExpect(status().isNoContent());
    Map<String, Object> body = with("email", "ana@example.com");
    body.put("phone", "0651112222");
    create(body).andExpect(status().isCreated());
  }

  @Test
  void dbRaceOnPhoneMapsTo409() throws Exception {
    createdId(valid());
    // The pre-check misses the existing row (as if it was inserted concurrently); the unique index catches it.
    doReturn(Optional.empty()).when(repository).findLiveByPhone(anyString());
    Map<String, Object> body = valid();
    create(body).andExpect(status().isConflict()).andExpect(jsonPath("$.code").value("PHONE_TAKEN"));
  }

  @Test
  void pendingUserCannotCreate() throws Exception {
    Cookie pending = sessions.cookieFor(sessions.pending());
    mvc.perform(
            post("/api/activists")
                .cookie(pending)
                .with(csrf())
                .contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(valid())))
        .andExpect(status().isForbidden());
  }
}
