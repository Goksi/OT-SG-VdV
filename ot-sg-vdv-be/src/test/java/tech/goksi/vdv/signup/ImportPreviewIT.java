package tech.goksi.vdv.signup;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.nullValue;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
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
import tools.jackson.databind.json.JsonMapper;

@IntegrationTest
class ImportPreviewIT {

  @Autowired MockMvc mvc;
  @Autowired TestSessions sessions;
  @Autowired JsonMapper json;
  @Autowired JdbcTemplate jdbc;
  @Autowired ActionRepository actions;

  Cookie coordinator;
  long shift;
  long marko;
  long anaIlic;
  long anaJovanovic;

  @BeforeEach
  void setUp() throws Exception {
    jdbc.execute("TRUNCATE action, activist CASCADE");
    coordinator = sessions.cookieFor(sessions.activeCoordinator());
    shift = newShift();
    marko = activist("Марко", "Марковић", "0641234567");
    activist("Marko", "Petrović", "0642222222");
    anaIlic = activist("Ana", "Ilić", "0643333333");
    anaJovanovic = activist("Ana", "Jovanović", "0644444444");
    signUp(anaIlic);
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
    String response =
        mvc.perform(
                post("/api/activists")
                    .cookie(coordinator)
                    .with(csrf())
                    .contentType(MediaType.APPLICATION_JSON)
                    .content(json.writeValueAsString(body)))
            .andExpect(status().isCreated())
            .andReturn()
            .getResponse()
            .getContentAsString();
    return json.readTree(response).get("id").asLong();
  }

  private long newShift() throws Exception {
    Map<String, Object> body = Map.of("name", "Акција", "date", "2026-12-01", "location", "Дорћол", "shiftCount", 1);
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
    return json.readTree(response).get("shifts").get(0).get("id").asLong();
  }

  private void signUp(long activistId) throws Exception {
    mvc.perform(
            post("/api/shifts/" + shift + "/signups")
                .cookie(coordinator)
                .with(csrf())
                .contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(Map.of("activistIds", List.of(activistId)))))
        .andExpect(status().isOk());
  }

  private ResultActions preview(String text) throws Exception {
    return mvc.perform(
        post("/api/shifts/" + shift + "/signups/import-preview")
            .cookie(coordinator)
            .with(csrf())
            .contentType(MediaType.APPLICATION_JSON)
            .content(json.writeValueAsString(Map.of("text", text))));
  }

  @Test
  void phoneMatch() throws Exception {
    preview("064/123-45-67")
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.matched", hasSize(1)))
        .andExpect(jsonPath("$.matched[0].line").value("064/123-45-67"))
        .andExpect(jsonPath("$.matched[0].activist.id").value((int) marko))
        .andExpect(jsonPath("$.matched[0].activist.firstName").value("Марко"))
        .andExpect(jsonPath("$.matched[0].alreadySignedUp").value(false))
        .andExpect(jsonPath("$.ambiguous", hasSize(0)))
        .andExpect(jsonPath("$.notFound", hasSize(0)));
  }

  @Test
  void unknownPhoneIsNotFoundWithNormalizedPhone() throws Exception {
    preview("065 999 8888")
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.matched", hasSize(0)))
        .andExpect(jsonPath("$.notFound", hasSize(1)))
        .andExpect(jsonPath("$.notFound[0].kind").value("PHONE"))
        .andExpect(jsonPath("$.notFound[0].phone").value("+381659998888"))
        .andExpect(jsonPath("$.notFound[0].firstName").value(nullValue()))
        .andExpect(jsonPath("$.notFound[0].lastName").value(nullValue()));
  }

  @Test
  void invalidPhoneIsNotFound() throws Exception {
    preview("1234567890123")
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.notFound", hasSize(1)))
        .andExpect(jsonPath("$.notFound[0].kind").value("PHONE"))
        .andExpect(jsonPath("$.notFound[0].phone").value("1234567890123"));
  }

  @Test
  void latinNameMatchesCyrillic() throws Exception {
    preview("Marko Markovic")
        .andExpect(jsonPath("$.matched", hasSize(1)))
        .andExpect(jsonPath("$.matched[0].activist.id").value((int) marko));
  }

  @Test
  void reversedOrder() throws Exception {
    preview("Markovic Marko")
        .andExpect(jsonPath("$.matched", hasSize(1)))
        .andExpect(jsonPath("$.matched[0].activist.id").value((int) marko));
  }

  @Test
  void singleTokenAmbiguous() throws Exception {
    preview("Ana")
        .andExpect(jsonPath("$.matched", hasSize(0)))
        .andExpect(jsonPath("$.ambiguous", hasSize(1)))
        .andExpect(jsonPath("$.ambiguous[0].line").value("Ana"))
        .andExpect(jsonPath("$.ambiguous[0].candidates", hasSize(2)))
        .andExpect(jsonPath("$.ambiguous[0].candidates[0].activist.id").value((int) anaIlic))
        .andExpect(jsonPath("$.ambiguous[0].candidates[0].alreadySignedUp").value(true))
        .andExpect(jsonPath("$.ambiguous[0].candidates[1].activist.id").value((int) anaJovanovic))
        .andExpect(jsonPath("$.ambiguous[0].candidates[1].alreadySignedUp").value(false));
  }

  @Test
  void singleTokenMatchesLastName() throws Exception {
    preview("Ilic")
        .andExpect(jsonPath("$.matched", hasSize(1)))
        .andExpect(jsonPath("$.matched[0].activist.id").value((int) anaIlic));
  }

  @Test
  void nameNotFoundSplitsName() throws Exception {
    preview("Petar Petrović Njegoš")
        .andExpect(jsonPath("$.notFound", hasSize(1)))
        .andExpect(jsonPath("$.notFound[0].kind").value("NAME"))
        .andExpect(jsonPath("$.notFound[0].firstName").value("Petar"))
        .andExpect(jsonPath("$.notFound[0].lastName").value("Petrović Njegoš"))
        .andExpect(jsonPath("$.notFound[0].phone").value(nullValue()));
    preview("Nepoznat")
        .andExpect(jsonPath("$.notFound[0].firstName").value("Nepoznat"))
        .andExpect(jsonPath("$.notFound[0].lastName").value(nullValue()));
  }

  @Test
  void letterlessNamesAreKeptSeparateAndNotPrefilled() throws Exception {
    preview("064 12 34\n065 98 76")
        .andExpect(jsonPath("$.notFound", hasSize(2)))
        .andExpect(jsonPath("$.notFound[0].kind").value("NAME"))
        .andExpect(jsonPath("$.notFound[0].firstName").value(nullValue()))
        .andExpect(jsonPath("$.notFound[0].lastName").value(nullValue()))
        .andExpect(jsonPath("$.notFound[1].firstName").value(nullValue()));
  }

  @Test
  void nameWithMoreThanSixTokensIsNotFoundWithoutLookup() throws Exception {
    preview("a b c d e f g")
        .andExpect(jsonPath("$.notFound", hasSize(1)))
        .andExpect(jsonPath("$.notFound[0].firstName").value("a"))
        .andExpect(jsonPath("$.matched", hasSize(0)));
    preview("a b c d e f").andExpect(jsonPath("$.notFound", hasSize(1)));
  }

  @Test
  void hugeSingleLineReturnsQuickly() throws Exception {
    String line = "a ".repeat(9999) + "a";
    long start = System.nanoTime();
    preview(line).andExpect(status().isOk()).andExpect(jsonPath("$.notFound", hasSize(1)));
    assertThat((System.nanoTime() - start) / 1_000_000).isLessThan(5_000);
  }

  @Test
  void samePersonByPhoneAndNameAppearsOnce() throws Exception {
    preview("0641234567\nMarko Marković")
        .andExpect(jsonPath("$.matched", hasSize(1)))
        .andExpect(jsonPath("$.matched[0].line").value("0641234567"))
        .andExpect(jsonPath("$.notFound", hasSize(0)))
        .andExpect(jsonPath("$.ambiguous", hasSize(0)));
  }

  @Test
  void differentPhoneSpellingsOfSamePersonAppearOnce() throws Exception {
    preview("0641234567\n+381 64 123 4567").andExpect(jsonPath("$.matched", hasSize(1)));
  }

  @Test
  void alreadySignedUpFlagged() throws Exception {
    preview("Ana Ilić")
        .andExpect(jsonPath("$.matched", hasSize(1)))
        .andExpect(jsonPath("$.matched[0].activist.id").value((int) anaIlic))
        .andExpect(jsonPath("$.matched[0].alreadySignedUp").value(true));
  }

  @Test
  void entriesFollowInputOrderAndMarkersAreStripped() throws Exception {
    preview("1. Ana Jovanović\n2. 065 999 8888\n3. Ana Ilić\n- Zoran")
        .andExpect(jsonPath("$.matched", hasSize(2)))
        .andExpect(jsonPath("$.matched[0].activist.id").value((int) anaJovanovic))
        .andExpect(jsonPath("$.matched[1].activist.id").value((int) anaIlic))
        .andExpect(jsonPath("$.notFound", hasSize(2)))
        .andExpect(jsonPath("$.notFound[0].kind").value("PHONE"))
        .andExpect(jsonPath("$.notFound[1].firstName").value("Zoran"));
  }

  @Test
  void deletedActivistsNeverMatch() throws Exception {
    mvc.perform(delete("/api/activists/" + marko).cookie(coordinator).with(csrf())).andExpect(status().isNoContent());
    preview("0641234567\nMarko Markovic")
        .andExpect(jsonPath("$.matched", hasSize(0)))
        .andExpect(jsonPath("$.notFound", hasSize(2)))
        .andExpect(jsonPath("$.notFound[0].phone").value("+381641234567"));
  }

  @Test
  void previewWritesNothing() throws Exception {
    preview("Marko Markovic").andExpect(status().isOk());
    assertThat(jdbc.queryForObject("select count(*) from shift_signup", Integer.class)).isEqualTo(1);
  }

  @Test
  void finishedShiftIs409() throws Exception {
    long actionId = jdbc.queryForObject("select action_id from shift where id = ?", Long.class, shift);
    Action action = actions.findById(actionId).orElseThrow();
    action.markFinished(Instant.now());
    actions.saveAndFlush(action);
    preview("Ana").andExpect(status().isConflict()).andExpect(jsonPath("$.code").value("ACTION_FINISHED"));
  }

  @Test
  void unknownShiftIs404() throws Exception {
    mvc.perform(
            post("/api/shifts/999999/signups/import-preview")
                .cookie(coordinator)
                .with(csrf())
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"text\":\"Ana\"}"))
        .andExpect(status().isNotFound());
  }

  @Test
  void textOver20000Is400() throws Exception {
    preview("a".repeat(20001))
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.code").value("VALIDATION_FAILED"));
    preview("a".repeat(20000)).andExpect(status().isOk());
  }

  @Test
  void missingTextIs400() throws Exception {
    mvc.perform(
            post("/api/shifts/" + shift + "/signups/import-preview")
                .cookie(coordinator)
                .with(csrf())
                .contentType(MediaType.APPLICATION_JSON)
                .content("{}"))
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.code").value("VALIDATION_FAILED"));
  }
}
