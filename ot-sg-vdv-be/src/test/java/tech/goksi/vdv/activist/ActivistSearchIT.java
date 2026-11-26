package tech.goksi.vdv.activist;

import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.containsInAnyOrder;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import jakarta.servlet.http.Cookie;
import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import tech.goksi.vdv.support.IntegrationTest;
import tech.goksi.vdv.support.TestSessions;

@IntegrationTest
class ActivistSearchIT {

  @Autowired MockMvc mvc;
  @Autowired TestSessions sessions;
  @Autowired JdbcTemplate jdbc;
  @Autowired ActivistRepository repository;

  Cookie coordinator;
  int phoneSeq;

  @BeforeEach
  void setUp() {
    jdbc.execute("TRUNCATE activist CASCADE");
    coordinator = sessions.cookieFor(sessions.activeCoordinator());
    phoneSeq = 0;
  }

  private Activist save(String first, String last, ActivistType type, Gender gender, boolean training, boolean wa) {
    String phone = String.format("+38165%07d", ++phoneSeq);
    return save(first, last, phone, type, gender, training, wa);
  }

  private Activist save(
      String first, String last, String phone, ActivistType type, Gender gender, boolean training, boolean wa) {
    return save(first, last, phone, type, gender, training, Accreditation.NOT_ORDERED, wa);
  }

  private Activist save(String first, Accreditation accreditation) {
    String phone = String.format("+38165%07d", ++phoneSeq);
    return save(first, "Last", phone, ActivistType.STUDENT, Gender.MALE, false, accreditation, false);
  }

  private Activist save(
      String first,
      String last,
      String phone,
      ActivistType type,
      Gender gender,
      boolean training,
      Accreditation accreditation,
      boolean wa) {
    return repository.saveAndFlush(
        new Activist(
            new ActivistData(first, last, null, phone, training, accreditation, wa, type, null, gender)));
  }

  private Activist save(String first, String last) {
    return save(first, last, ActivistType.STUDENT, Gender.MALE, false, false);
  }

  private ResultActions search(MockHttpServletRequestBuilder request) throws Exception {
    return mvc.perform(request.cookie(coordinator)).andExpect(status().isOk());
  }

  private static MockHttpServletRequestBuilder list() {
    return get("/api/activists");
  }

  @Test
  void searchCyrillicMatchesLatin() throws Exception {
    save("Petar", "Đorđević");
    save("Marko", "Marković");
    search(list().param("q", "Ђорђ"))
        .andExpect(jsonPath("$.items[*].lastName", contains("Đorđević")))
        .andExpect(jsonPath("$.totalElements").value(1));
  }

  @Test
  void searchLatinMatchesCyrillic() throws Exception {
    save("Марко", "Марковић");
    search(list().param("q", "markovic")).andExpect(jsonPath("$.items[*].lastName", contains("Марковић")));
  }

  @Test
  void searchByTwoTokens() throws Exception {
    save("Marko", "Marković");
    save("Marko", "Petrović");
    search(list().param("q", "marko mar")).andExpect(jsonPath("$.items[*].lastName", contains("Marković")));
  }

  @Test
  void tokensMatchInAnyOrder() throws Exception {
    save("Marko", "Ilić");
    save("Ana", "Marković");
    search(list().param("q", "ilic mark")).andExpect(jsonPath("$.items[*].lastName", contains("Ilić")));
  }

  @Test
  void searchByLocalPhone() throws Exception {
    save("Marko", "Marković", "+381641234567", ActivistType.STUDENT, Gender.MALE, false, false);
    save("Ana", "Ilić", "+381659998888", ActivistType.STUDENT, Gender.FEMALE, false, false);
    search(list().param("q", "064123")).andExpect(jsonPath("$.items[*].firstName", contains("Marko")));
    search(list().param("q", "+381 64 12")).andExpect(jsonPath("$.items[*].firstName", contains("Marko")));
  }

  @Test
  void leadingZeroMatchesSerbianNumbersFromTheStart() throws Exception {
    save("Marko", "Mobile", "+381641234567", ActivistType.STUDENT, Gender.MALE, false, false);
    save("Ana", "Other", "+381651236499", ActivistType.STUDENT, Gender.FEMALE, false, false);
    // "064" is the Serbian trunk prefix + operator code, not "64 anywhere in the number".
    search(list().param("q", "064")).andExpect(jsonPath("$.items[*].firstName", contains("Marko")));
    // Without a leading 0 the digits may sit anywhere in the number.
    search(list().param("q", "6499")).andExpect(jsonPath("$.items[*].firstName", contains("Ana")));
  }

  @Test
  void twoDigitsDoNotSearchPhones() throws Exception {
    save("Marko", "Marković", "+381641234567", ActivistType.STUDENT, Gender.MALE, false, false);
    search(list().param("q", "64")).andExpect(jsonPath("$.totalElements").value(0));
  }

  @Test
  void filtersCombine() throws Exception {
    save("A", "Match", ActivistType.STUDENT, Gender.FEMALE, true, false);
    save("B", "Match", ActivistType.STUDENT, Gender.FEMALE, true, true);
    save("C", "NoTraining", ActivistType.STUDENT, Gender.FEMALE, false, false);
    save("D", "Male", ActivistType.STUDENT, Gender.MALE, true, false);
    save("E", "Citizen", ActivistType.CITIZEN, Gender.FEMALE, true, false);
    search(list().param("type", "STUDENT").param("gender", "FEMALE").param("trainingCompleted", "true"))
        .andExpect(jsonPath("$.items[*].firstName", containsInAnyOrder("A", "B")))
        .andExpect(jsonPath("$.totalElements").value(2));
  }

  @Test
  void falseFilterMatchesFalse() throws Exception {
    save("A", "In", ActivistType.STUDENT, Gender.MALE, false, true);
    save("B", "Out", ActivistType.STUDENT, Gender.MALE, false, false);
    search(list().param("whatsappJoined", "false")).andExpect(jsonPath("$.items[*].firstName", contains("B")));
  }

  @Test
  void filtersOnEachAccreditationState() throws Exception {
    save("N", Accreditation.NOT_ORDERED);
    save("O", Accreditation.ORDERED);
    save("M", Accreditation.MADE);
    save("G", Accreditation.GIVEN);
    for (Accreditation state : Accreditation.values()) {
      search(list().param("accreditation", state.name()))
          .andExpect(jsonPath("$.items[*].firstName", contains(state.name().substring(0, 1))))
          .andExpect(jsonPath("$.totalElements").value(1));
    }
    search(list())
        .andExpect(jsonPath("$.items[*].firstName", containsInAnyOrder("N", "O", "M", "G")))
        .andExpect(jsonPath("$.totalElements").value(4));
  }

  @Test
  void unknownAccreditationIs400() throws Exception {
    mvc.perform(list().param("accreditation", "FOO").cookie(coordinator)).andExpect(status().isBadRequest());
  }

  @Test
  void excludesDeleted() throws Exception {
    Activist gone = save("Gone", "Person");
    save("Kept", "Person");
    gone.softDelete();
    repository.saveAndFlush(gone);
    search(list()).andExpect(jsonPath("$.items[*].firstName", contains("Kept")));
    search(list().param("q", "gone")).andExpect(jsonPath("$.totalElements").value(0));
  }

  @Test
  void sortedByLastFirstId() throws Exception {
    save("Zoran", "Avramović");
    save("Ана", "Илић");
    save("Ana", "Avramović");
    save("Marko", "Ilić");
    search(list())
        .andExpect(jsonPath("$.items[*].firstName", contains("Ana", "Zoran", "Ана", "Marko")))
        .andExpect(jsonPath("$.items[0].phone").isNotEmpty())
        .andExpect(jsonPath("$.items[0].actionCount").value(0))
        .andExpect(jsonPath("$.items[0].email").doesNotExist());
  }

  @Test
  void paging() throws Exception {
    List<Activist> many = new ArrayList<>();
    for (int i = 0; i < 120; i++) {
      many.add(
          new Activist(
              new ActivistData(
                  "P" + i, String.format("Last%03d", i), null, String.format("+38165%07d", i), false, Accreditation.NOT_ORDERED,
                  false, ActivistType.CITIZEN, null, Gender.FEMALE)));
    }
    repository.saveAllAndFlush(many);
    search(list().param("page", "0"))
        .andExpect(jsonPath("$.items.length()").value(50))
        .andExpect(jsonPath("$.page").value(0))
        .andExpect(jsonPath("$.size").value(50))
        .andExpect(jsonPath("$.totalElements").value(120))
        .andExpect(jsonPath("$.hasNext").value(true));
    search(list().param("page", "2").param("size", "50"))
        .andExpect(jsonPath("$.items.length()").value(20))
        .andExpect(jsonPath("$.items[0].lastName").value("Last100"))
        .andExpect(jsonPath("$.hasNext").value(false));
  }

  @Test
  void sizeCappedAt100() throws Exception {
    List<Activist> many = new ArrayList<>();
    for (int i = 0; i < 120; i++) {
      many.add(
          new Activist(
              new ActivistData(
                  "P" + i, "L" + i, null, String.format("+38165%07d", i), false, Accreditation.NOT_ORDERED, false,
                  ActivistType.CITIZEN, null, Gender.FEMALE)));
    }
    repository.saveAllAndFlush(many);
    search(list().param("size", "500"))
        .andExpect(jsonPath("$.items.length()").value(100))
        .andExpect(jsonPath("$.size").value(100))
        .andExpect(jsonPath("$.hasNext").value(true));
  }
}
