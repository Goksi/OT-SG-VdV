package tech.goksi.vdv.signup;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import jakarta.servlet.http.Cookie;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import tech.goksi.vdv.action.Action;
import tech.goksi.vdv.action.ActionRepository;
import tech.goksi.vdv.support.IntegrationTest;
import tech.goksi.vdv.support.TestSessions;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

@IntegrationTest
class SignupIT {

  @Autowired MockMvc mvc;
  @Autowired TestSessions sessions;
  @Autowired JsonMapper json;
  @Autowired JdbcTemplate jdbc;
  @Autowired ActionRepository actions;

  Cookie coordinator;

  @BeforeEach
  void setUp() {
    jdbc.execute("TRUNCATE action, activist CASCADE");
    coordinator = sessions.cookieFor(sessions.activeCoordinator());
  }

  private long activist(String first, String last, String phone) throws Exception {
    Map<String, Object> body = new LinkedHashMap<>();
    body.put("firstName", first);
    body.put("lastName", last);
    body.put("phone", phone);
    for (String flag : List.of("trainingCompleted", "whatsappJoined")) {
      body.put(flag, false);
    }
    body.put("accreditation", "NOT_ORDERED");
    body.put("type", "STUDENT");
    body.put("gender", "MALE");
    return idOf(
        mvc.perform(
                post("/api/activists")
                    .cookie(coordinator)
                    .with(csrf())
                    .contentType(MediaType.APPLICATION_JSON)
                    .content(json.writeValueAsString(body)))
            .andExpect(status().isCreated()));
  }

  /** Creates an action and returns its shift ids (shift 1 first). */
  private List<Long> shifts(int shiftCount) throws Exception {
    Map<String, Object> body = Map.of("name", "Акција", "date", "2026-12-01", "location", "Дорћол", "shiftCount", shiftCount);
    String response =
        mvc.perform(
                post("/api/actions")
                    .cookie(coordinator)
                    .with(csrf())
                    .contentType(MediaType.APPLICATION_JSON)
                    .content(json.writeValueAsString(body)))
            .andExpect(status().isCreated())
            .andReturn()
            .getResponse()
            .getContentAsString();
    JsonNode shifts = json.readTree(response).get("shifts");
    return shifts.valueStream().map(s -> s.get("id").asLong()).toList();
  }

  private long idOf(ResultActions result) throws Exception {
    return json.readTree(result.andReturn().getResponse().getContentAsString()).get("id").asLong();
  }

  private ResultActions add(long shiftId, Long... activistIds) throws Exception {
    return mvc.perform(
        post("/api/shifts/" + shiftId + "/signups")
            .cookie(coordinator)
            .with(csrf())
            .contentType(MediaType.APPLICATION_JSON)
            .content(json.writeValueAsString(Map.of("activistIds", List.of(activistIds)))));
  }

  private ResultActions remove(long shiftId, long activistId) throws Exception {
    return mvc.perform(delete("/api/shifts/" + shiftId + "/signups/" + activistId).cookie(coordinator).with(csrf()));
  }

  private void finishActionOf(long shiftId) {
    long actionId = jdbc.queryForObject("select action_id from shift where id = ?", Long.class, shiftId);
    Action action = actions.findById(actionId).orElseThrow();
    action.markFinished(Instant.now());
    actions.saveAndFlush(action);
  }

  @Test
  void addMany() throws Exception {
    long shift = shifts(1).get(0);
    long b = activist("Борис", "Петровић", "0641111111");
    long a = activist("Ана", "Јовановић", "0642222222");
    long c = activist("Ђорђе", "Петровић", "0643333333");

    add(shift, b, a, c)
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.shifts[0].signups", hasSize(3)))
        // last name, then first name: Јовановић, Петровић Борис, Петровић Ђорђе
        .andExpect(jsonPath("$.shifts[0].signups[*].id", contains((int) a, (int) b, (int) c)))
        .andExpect(jsonPath("$.shifts[0].signups[0].firstName").value("Ана"))
        .andExpect(jsonPath("$.shifts[0].signups[0].deleted").value(false));
  }

  @Test
  void addIgnoresAlreadySignedUp() throws Exception {
    long shift = shifts(1).get(0);
    long a = activist("Ана", "Јовановић", "0642222222");
    long b = activist("Борис", "Петровић", "0641111111");
    add(shift, a).andExpect(status().isOk());

    add(shift, a, b, b).andExpect(status().isOk()).andExpect(jsonPath("$.shifts[0].signups", hasSize(2)));
    assertThat(jdbc.queryForObject("select count(*) from shift_signup", Integer.class)).isEqualTo(2);
  }

  @Test
  void addDeletedActivistIs404ActivistNotFound() throws Exception {
    long shift = shifts(1).get(0);
    long a = activist("Ана", "Јовановић", "0642222222");
    long gone = activist("Борис", "Петровић", "0641111111");
    mvc.perform(delete("/api/activists/" + gone).cookie(coordinator).with(csrf())).andExpect(status().isNoContent());

    add(shift, a, gone).andExpect(status().isNotFound()).andExpect(jsonPath("$.code").value("ACTIVIST_NOT_FOUND"));
    add(shift, 999999L).andExpect(status().isNotFound()).andExpect(jsonPath("$.code").value("ACTIVIST_NOT_FOUND"));
    // all or nothing
    assertThat(jdbc.queryForObject("select count(*) from shift_signup", Integer.class)).isZero();
  }

  @Test
  void addToUnknownShiftIs404() throws Exception {
    long a = activist("Ана", "Јовановић", "0642222222");
    add(999999, a).andExpect(status().isNotFound()).andExpect(jsonPath("$.code").value("NOT_FOUND"));
  }

  @Test
  void addRequiresNonEmptyList() throws Exception {
    long shift = shifts(1).get(0);
    for (Object body : new Object[] {Map.of("activistIds", List.of()), Map.of()}) {
      mvc.perform(
              post("/api/shifts/" + shift + "/signups")
                  .cookie(coordinator)
                  .with(csrf())
                  .contentType(MediaType.APPLICATION_JSON)
                  .content(json.writeValueAsString(body)))
          .andExpect(status().isBadRequest())
          .andExpect(jsonPath("$.code").value("VALIDATION_FAILED"))
          .andExpect(jsonPath("$.fieldErrors[0].field").value("activistIds"))
          .andExpect(jsonPath("$.fieldErrors[0].code").value("REQUIRED"));
    }
  }

  @Test
  void sameActivistInBothShifts() throws Exception {
    List<Long> shifts = shifts(2);
    long a = activist("Ана", "Јовановић", "0642222222");
    long b = activist("Борис", "Петровић", "0641111111");
    add(shifts.get(0), a, b).andExpect(status().isOk());
    add(shifts.get(1), a)
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.shifts[0].signups", hasSize(2)))
        .andExpect(jsonPath("$.shifts[1].signups[*].id", contains((int) a)));

    mvc.perform(get("/api/actions").cookie(coordinator))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$[0].shiftCount").value(2))
        .andExpect(jsonPath("$[0].signupCount").value(2));
  }

  @Test
  void removeAlsoRemovesTeamMembership() throws Exception {
    long shift = shifts(1).get(0);
    long a = activist("Ана", "Јовановић", "0642222222");
    long b = activist("Борис", "Петровић", "0641111111");
    add(shift, a, b).andExpect(status().isOk());
    long team = jdbc.queryForObject("insert into team (shift_id, number) values (?, 1) returning id", Long.class, shift);
    jdbc.update(
        "insert into team_member (team_id, signup_id) select ?, id from shift_signup where activist_id in (?, ?)",
        team,
        a,
        b);

    remove(shift, a)
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.shifts[0].signups[*].id", contains((int) b)))
        .andExpect(jsonPath("$.shifts[0].teams", hasSize(1)))
        .andExpect(jsonPath("$.shifts[0].teams[0].members[*].id", contains((int) b)));
    remove(shift, b)
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.shifts[0].signups", hasSize(0)))
        // the emptied team stays (D16)
        .andExpect(jsonPath("$.shifts[0].teams", hasSize(1)))
        .andExpect(jsonPath("$.shifts[0].teams[0].number").value(1))
        .andExpect(jsonPath("$.shifts[0].teams[0].members", hasSize(0)));
  }

  @Test
  void removeNotSignedUpOrUnknownShiftIs404() throws Exception {
    long shift = shifts(1).get(0);
    long a = activist("Ана", "Јовановић", "0642222222");
    remove(shift, a).andExpect(status().isNotFound()).andExpect(jsonPath("$.code").value("NOT_FOUND"));
    remove(999999, a).andExpect(status().isNotFound());
  }

  @Test
  void addToFinishedIs409() throws Exception {
    long shift = shifts(1).get(0);
    long a = activist("Ана", "Јовановић", "0642222222");
    finishActionOf(shift);
    add(shift, a).andExpect(status().isConflict()).andExpect(jsonPath("$.code").value("ACTION_FINISHED"));
  }

  @Test
  void removeFromFinishedIs409() throws Exception {
    long shift = shifts(1).get(0);
    long a = activist("Ана", "Јовановић", "0642222222");
    add(shift, a).andExpect(status().isOk());
    finishActionOf(shift);
    remove(shift, a).andExpect(status().isConflict()).andExpect(jsonPath("$.code").value("ACTION_FINISHED"));
    assertThat(jdbc.queryForObject("select count(*) from shift_signup", Integer.class)).isEqualTo(1);
  }
}
