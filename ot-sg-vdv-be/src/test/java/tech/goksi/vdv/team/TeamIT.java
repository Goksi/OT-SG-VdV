package tech.goksi.vdv.team;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import jakarta.servlet.http.Cookie;
import java.time.Instant;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import tech.goksi.vdv.action.Action;
import tech.goksi.vdv.action.ActionRepository;
import tech.goksi.vdv.support.IntegrationTest;
import tech.goksi.vdv.support.TestSessions;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

@IntegrationTest
class TeamIT {

  @Autowired MockMvc mvc;
  @Autowired TestSessions sessions;
  @Autowired JsonMapper json;
  @Autowired JdbcTemplate jdbc;
  @Autowired ActionRepository actions;

  Cookie coordinator;
  int personSeq;

  @BeforeEach
  void setUp() {
    jdbc.execute("TRUNCATE action, activist CASCADE");
    coordinator = sessions.cookieFor(sessions.activeCoordinator());
    personSeq = 0;
  }

  /** Creates a distinct activist; type and gender alternate so generated teams are well-formed. */
  private long person(String lastName) throws Exception {
    int i = personSeq++;
    Map<String, Object> body = new HashMap<>();
    body.put("firstName", "Име");
    body.put("lastName", lastName);
    body.put("phone", String.format("064%07d", 1000000 + i));
    for (String flag : List.of("trainingCompleted", "whatsappJoined")) {
      body.put(flag, false);
    }
    body.put("accreditation", "NOT_ORDERED");
    body.put("type", i % 2 == 0 ? "STUDENT" : "CITIZEN");
    body.put("gender", i < 2 ? "MALE" : "FEMALE");
    return idOf(send(post("/api/activists"), body).andExpect(status().isCreated()));
  }

  private long idOf(ResultActions result) throws Exception {
    return json.readTree(result.andReturn().getResponse().getContentAsString()).get("id").asLong();
  }

  private List<Long> shifts(int shiftCount) throws Exception {
    Map<String, Object> body = Map.of("name", "Акција", "date", "2026-12-01", "location", "Дорћол", "shiftCount", shiftCount);
    String response =
        send(post("/api/actions"), body).andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
    return json.readTree(response).get("shifts").valueStream().map(s -> s.get("id").asLong()).toList();
  }

  private void signUp(long shiftId, long... activistIds) throws Exception {
    for (long id : activistIds) {
      send(post("/api/shifts/" + shiftId + "/signups"), Map.of("activistIds", List.of(id))).andExpect(status().isOk());
    }
  }

  private ResultActions send(MockHttpServletRequestBuilder request, Object body) throws Exception {
    request = request.cookie(coordinator).with(csrf());
    if (body != null) {
      request = request.contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(body));
    }
    return mvc.perform(request);
  }

  private ResultActions generate(long shiftId) throws Exception {
    return send(post("/api/shifts/" + shiftId + "/teams/generate"), null);
  }

  private ResultActions createEmpty(long shiftId) throws Exception {
    return send(post("/api/shifts/" + shiftId + "/teams"), null);
  }

  private ResultActions assign(long shiftId, long activistId, Long teamId) throws Exception {
    Map<String, Object> body = new HashMap<>();
    body.put("teamId", teamId);
    return send(put("/api/shifts/" + shiftId + "/assignments/" + activistId), body);
  }

  private ResultActions deleteTeam(long teamId) throws Exception {
    return send(delete("/api/teams/" + teamId), null);
  }

  private ResultActions patchTeam(long teamId, Map<String, Object> body) throws Exception {
    return send(patch("/api/teams/" + teamId), body);
  }

  private JsonNode teamsOf(ResultActions result, int shiftIndex) throws Exception {
    return json.readTree(result.andReturn().getResponse().getContentAsString())
        .get("shifts")
        .get(shiftIndex)
        .get("teams");
  }

  private void finishActionOf(long shiftId) {
    long actionId = jdbc.queryForObject("select action_id from shift where id = ?", Long.class, shiftId);
    Action action = actions.findById(actionId).orElseThrow();
    action.markFinished(Instant.now());
    actions.saveAndFlush(action);
  }

  @Test
  void generateCreatesTeamsFromSignups() throws Exception {
    long shift = shifts(1).get(0);
    signUp(shift, person("А"), person("Б"), person("В"), person("Г"));

    generate(shift)
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.shifts[0].teams", hasSize(2)))
        .andExpect(jsonPath("$.shifts[0].teams[0].number").value(1))
        .andExpect(jsonPath("$.shifts[0].teams[1].number").value(2))
        .andExpect(jsonPath("$.shifts[0].teams[0].members", hasSize(2)))
        .andExpect(jsonPath("$.shifts[0].teams[1].members", hasSize(2)))
        .andExpect(jsonPath("$.shifts[0].teams[0].materialGiven").value(false));
  }

  @Test
  void membersAndSignupsCarryAccreditation() throws Exception {
    long shift = shifts(1).get(0);
    long a = person("Аћимовић");
    long b = person("Бабић");
    jdbc.update("UPDATE activist SET accreditation = 'MADE' WHERE id = ?", b);
    signUp(shift, a, b);
    generate(shift)
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.shifts[0].signups[0].accreditation").value("NOT_ORDERED"))
        .andExpect(jsonPath("$.shifts[0].signups[1].accreditation").value("MADE"))
        .andExpect(jsonPath("$.shifts[0].teams[0].members[0].accreditation").exists());
  }

  @Test
  void regenerateReplacesTeamsAndFlags() throws Exception {
    long shift = shifts(1).get(0);
    signUp(shift, person("А"), person("Б"), person("В"), person("Г"));
    long firstTeamId = teamsOf(generate(shift), 0).get(0).get("id").asLong();
    patchTeam(firstTeamId, Map.of("materialGiven", true, "buildingTagGiven", true)).andExpect(status().isOk());

    generate(shift)
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.shifts[0].teams", hasSize(2)))
        .andExpect(jsonPath("$.shifts[0].teams[0].number").value(1))
        .andExpect(jsonPath("$.shifts[0].teams[1].number").value(2))
        .andExpect(jsonPath("$.shifts[0].teams[0].materialGiven").value(false))
        .andExpect(jsonPath("$.shifts[0].teams[0].buildingTagGiven").value(false))
        .andExpect(jsonPath("$.shifts[0].teams[0].members", hasSize(2)));
    assertThat(jdbc.queryForObject("select count(*) from team", Integer.class)).isEqualTo(2);
    assertThat(jdbc.queryForObject("select count(*) from team_member", Integer.class)).isEqualTo(4);
    assertThat(jdbc.queryForObject("select next_team_number from shift where id = ?", Integer.class, shift))
        .isEqualTo(3);
  }

  private Set<Set<Long>> partitionOf(ResultActions result) throws Exception {
    Set<Set<Long>> partition = new HashSet<>();
    for (JsonNode team : teamsOf(result, 0)) {
      partition.add(team.get("members").valueStream().map(m -> m.get("id").asLong()).collect(Collectors.toSet()));
    }
    return partition;
  }

  @Test
  void regenerateChangesMembership() throws Exception {
    long shift = shifts(1).get(0);
    for (String name : List.of("А", "Б", "В", "Г", "Д", "Ђ", "Е", "Ж")) {
      signUp(shift, person(name));
    }
    Set<Set<Long>> previous = partitionOf(generate(shift).andExpect(status().isOk()));
    for (int i = 0; i < 5; i++) {
      Set<Set<Long>> next = partitionOf(generate(shift).andExpect(status().isOk()));
      assertThat(next).hasSize(4).isNotEqualTo(previous);
      previous = next;
    }
  }

  @Test
  void regenerateWithOnlyOnePossibleSplitStillSucceeds() throws Exception {
    long shift = shifts(1).get(0);
    long a = person("А");
    long b = person("Б");
    signUp(shift, a, b);
    generate(shift).andExpect(status().isOk());
    assertThat(partitionOf(generate(shift).andExpect(status().isOk()))).containsExactly(Set.of(a, b));
  }

  @Test
  void createEmptyGetsNextNumber() throws Exception {
    long shift = shifts(1).get(0);
    createEmpty(shift).andExpect(status().isOk());
    JsonNode two = teamsOf(createEmpty(shift), 0);
    assertThat(two).hasSize(2);

    deleteTeam(two.get(0).get("id").asLong())
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.shifts[0].teams", hasSize(1)));

    createEmpty(shift)
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.shifts[0].teams", hasSize(2)))
        .andExpect(jsonPath("$.shifts[0].teams[0].number").value(2))
        .andExpect(jsonPath("$.shifts[0].teams[1].number").value(3))
        .andExpect(jsonPath("$.shifts[0].teams[1].members", hasSize(0)));
  }

  @Test
  void deleteNonEmptyIs409TeamNotEmpty() throws Exception {
    long shift = shifts(1).get(0);
    long a = person("А");
    signUp(shift, a);
    long team = teamsOf(createEmpty(shift), 0).get(0).get("id").asLong();
    assign(shift, a, team).andExpect(status().isOk());

    deleteTeam(team).andExpect(status().isConflict()).andExpect(jsonPath("$.code").value("TEAM_NOT_EMPTY"));
  }

  @Test
  void assignMovesBetweenTeams() throws Exception {
    long shift = shifts(1).get(0);
    long a = person("А");
    signUp(shift, a);
    createEmpty(shift);
    JsonNode teams = teamsOf(createEmpty(shift), 0);
    long t1 = teams.get(0).get("id").asLong();
    long t2 = teams.get(1).get("id").asLong();

    assign(shift, a, t1)
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.shifts[0].teams[0].members", hasSize(1)))
        .andExpect(jsonPath("$.shifts[0].teams[1].members", hasSize(0)));
    assign(shift, a, t2)
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.shifts[0].teams[0].members", hasSize(0)))
        .andExpect(jsonPath("$.shifts[0].teams[1].members", hasSize(1)))
        .andExpect(jsonPath("$.shifts[0].teams[1].members[0].id").value(a));
    // assigning to the current team is a no-op that still answers with the detail
    assign(shift, a, t2)
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.shifts[0].teams[1].members", hasSize(1)));
    assertThat(jdbc.queryForObject("select count(*) from team_member", Integer.class)).isEqualTo(1);
  }

  @Test
  void assignNullUnassigns() throws Exception {
    long shift = shifts(1).get(0);
    long a = person("А");
    signUp(shift, a);
    long t1 = teamsOf(createEmpty(shift), 0).get(0).get("id").asLong();
    assign(shift, a, t1).andExpect(status().isOk());

    assign(shift, a, null)
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.shifts[0].teams[0].members", hasSize(0)))
        .andExpect(jsonPath("$.shifts[0].signups", hasSize(1)));
    // unassigning an unassigned activist is fine too
    assign(shift, a, null).andExpect(status().isOk());
  }

  @Test
  void assignNotSignedUpIs400NotSignedUp() throws Exception {
    long shift = shifts(1).get(0);
    long a = person("А");
    long t1 = teamsOf(createEmpty(shift), 0).get(0).get("id").asLong();

    assign(shift, a, t1).andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("NOT_SIGNED_UP"));
  }

  @Test
  void assignTeamOfOtherShiftIs400TeamNotInShift() throws Exception {
    List<Long> shifts = shifts(2);
    long a = person("А");
    signUp(shifts.get(0), a);
    long otherTeam = teamsOf(createEmpty(shifts.get(1)), 1).get(0).get("id").asLong();

    assign(shifts.get(0), a, otherTeam)
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.code").value("TEAM_NOT_IN_SHIFT"));
  }

  @Test
  void assignMissingTeamIs400TeamNotInShift() throws Exception {
    long shift = shifts(1).get(0);
    long a = person("А");
    signUp(shift, a);

    assign(shift, a, 999999L)
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.code").value("TEAM_NOT_IN_SHIFT"));
  }

  @Test
  void patchFlags() throws Exception {
    long shift = shifts(1).get(0);
    long t1 = teamsOf(createEmpty(shift), 0).get(0).get("id").asLong();

    patchTeam(t1, Map.of("materialGiven", true))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.shifts[0].teams[0].materialGiven").value(true))
        .andExpect(jsonPath("$.shifts[0].teams[0].buildingTagGiven").value(false));
    patchTeam(t1, Map.of("buildingTagGiven", true))
        .andExpect(jsonPath("$.shifts[0].teams[0].materialGiven").value(true))
        .andExpect(jsonPath("$.shifts[0].teams[0].buildingTagGiven").value(true));
    patchTeam(t1, Map.of("materialGiven", false))
        .andExpect(jsonPath("$.shifts[0].teams[0].materialGiven").value(false))
        .andExpect(jsonPath("$.shifts[0].teams[0].buildingTagGiven").value(true));
  }

  @Test
  void unknownTeamIs404() throws Exception {
    patchTeam(999999L, Map.of("materialGiven", true)).andExpect(status().isNotFound());
    deleteTeam(999999L).andExpect(status().isNotFound());
  }

  enum Endpoint {
    GENERATE,
    CREATE_EMPTY,
    ASSIGN,
    PATCH,
    DELETE
  }

  @ParameterizedTest
  @EnumSource(Endpoint.class)
  void everyTeamEndpointOnFinishedIs409(Endpoint endpoint) throws Exception {
    long shift = shifts(1).get(0);
    long a = person("А");
    signUp(shift, a);
    long team = teamsOf(createEmpty(shift), 0).get(0).get("id").asLong();
    finishActionOf(shift);

    ResultActions result =
        switch (endpoint) {
          case GENERATE -> generate(shift);
          case CREATE_EMPTY -> createEmpty(shift);
          case ASSIGN -> assign(shift, a, team);
          case PATCH -> patchTeam(team, Map.of("materialGiven", true));
          case DELETE -> deleteTeam(team);
        };
    result.andExpect(status().isConflict()).andExpect(jsonPath("$.code").value("ACTION_FINISHED"));
  }
}
