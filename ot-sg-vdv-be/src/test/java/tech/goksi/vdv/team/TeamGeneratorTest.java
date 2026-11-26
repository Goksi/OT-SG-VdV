package tech.goksi.vdv.team;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Random;
import org.junit.jupiter.api.Test;
import tech.goksi.vdv.activist.ActivistType;
import tech.goksi.vdv.activist.Gender;

class TeamGeneratorTest {

  private static TeamCandidate c(long id, String kind, String sortKey) {
    ActivistType type = kind.charAt(0) == 'S' ? ActivistType.STUDENT : ActivistType.CITIZEN;
    Gender gender = kind.charAt(1) == 'M' ? Gender.MALE : Gender.FEMALE;
    return new TeamCandidate(id, type, gender, sortKey);
  }

  /** Candidates with ids 1..n and sort keys that follow the id order. */
  private static List<TeamCandidate> of(String... kinds) {
    List<TeamCandidate> list = new ArrayList<>();
    for (int i = 0; i < kinds.length; i++) {
      list.add(c(i + 1, kinds[i], String.format("k%03d", i + 1)));
    }
    return list;
  }

  private static List<String> kinds(List<TeamCandidate> in, List<Long> team) {
    Map<Long, TeamCandidate> byId = new HashMap<>();
    in.forEach(x -> byId.put(x.activistId(), x));
    return team.stream()
        .map(id -> byId.get(id))
        .map(x -> (x.type() == ActivistType.STUDENT ? "S" : "C") + (x.gender() == Gender.MALE ? "M" : "F"))
        .toList();
  }

  private static boolean hasBothTypes(List<TeamCandidate> in, List<Long> team) {
    List<String> k = kinds(in, team);
    return k.stream().anyMatch(s -> s.startsWith("S")) && k.stream().anyMatch(s -> s.startsWith("C"));
  }

  private static boolean hasBothGenders(List<TeamCandidate> in, List<Long> team) {
    List<String> k = kinds(in, team);
    return k.stream().anyMatch(s -> s.endsWith("M")) && k.stream().anyMatch(s -> s.endsWith("F"));
  }

  private static List<Integer> sortedSizes(List<List<Long>> teams) {
    return teams.stream().map(List::size).sorted().toList();
  }

  @Test
  void zeroPeople() {
    assertThat(TeamGenerator.generate(List.of())).isEmpty();
  }

  @Test
  void onePerson() {
    assertThat(TeamGenerator.generate(of("SM"))).containsExactly(List.of(1L));
  }

  @Test
  void twoMixed() {
    assertThat(TeamGenerator.generate(of("SM", "CF"))).containsExactly(List.of(1L, 2L));
  }

  @Test
  void allStudentsMixGender() {
    List<TeamCandidate> in = of("SM", "SM", "SF", "SF");
    List<List<Long>> teams = TeamGenerator.generate(in);
    assertThat(teams).hasSize(2).allSatisfy(t -> {
      assertThat(t).hasSize(2);
      assertThat(hasBothGenders(in, t)).isTrue();
    });
  }

  @Test
  void allMale() {
    assertThat(sortedSizes(TeamGenerator.generate(of("SM", "SM", "SM", "SM")))).containsExactly(2, 2);
  }

  @Test
  void allMaleOdd() {
    assertThat(sortedSizes(TeamGenerator.generate(of("SM", "SM", "SM", "SM", "SM"))))
        .containsExactly(2, 3);
  }

  @Test
  void threePeople() {
    List<List<Long>> teams = TeamGenerator.generate(of("SM", "SF", "CM"));
    assertThat(teams).hasSize(1);
    assertThat(teams.get(0)).hasSize(3);
  }

  @Test
  void typeMixBeatsGenderMix() {
    assertThat(TeamGenerator.generate(of("SM", "SF", "CM", "CF")))
        .containsExactly(List.of(1L, 4L), List.of(2L, 3L));
  }

  @Test
  void typeMixWhenGenderCannot() {
    List<TeamCandidate> in = of("SM", "SM", "CM", "CM");
    List<List<Long>> teams = TeamGenerator.generate(in);
    assertThat(teams).hasSize(2).allSatisfy(t -> assertThat(hasBothTypes(in, t)).isTrue());
  }

  @Test
  void unbalanced() {
    List<TeamCandidate> in = of("SM", "SM", "SM", "SF", "SF", "CF");
    List<List<Long>> teams = TeamGenerator.generate(in);
    assertThat(teams).hasSize(3).allSatisfy(t -> {
      assertThat(t).hasSize(2);
      assertThat(hasBothGenders(in, t)).isTrue();
    });
    assertThat(teams.stream().filter(t -> hasBothTypes(in, t))).hasSize(1);
  }

  @Test
  void unbalancedOdd() {
    List<TeamCandidate> in = of("SM", "SM", "SM", "SM", "CM");
    List<List<Long>> teams = TeamGenerator.generate(in);
    assertThat(sortedSizes(teams)).containsExactly(2, 3);
    assertThat(teams.stream().filter(t -> t.contains(5L))).hasSize(1);
  }

  @Test
  void oddLeftoverJoinsBestTeam() {
    assertThat(TeamGenerator.generate(of("SM", "CF", "SF")))
        .containsExactly(List.of(1L, 2L, 3L));
  }

  @Test
  void oddLeftoverTieGoesToLowestIndexTeam() {
    // pairs (SM1, CF4) and (SM2, SF5); leftover SM3 gains 0 everywhere
    assertThat(TeamGenerator.generate(of("SM", "SM", "SM", "CF", "SF")))
        .containsExactly(List.of(1L, 4L, 3L), List.of(2L, 5L));
  }

  @Test
  void deterministicRegardlessOfInputOrder() {
    String[] mix = {"SM", "SF", "CM", "CF", "SM", "SM", "CF", "SF", "CM", "SM", "CF"};
    List<TeamCandidate> in = of(mix);
    List<List<Long>> expected = TeamGenerator.generate(in);
    Random random = new Random(42);
    for (int i = 0; i < 10; i++) {
      List<TeamCandidate> shuffled = new ArrayList<>(in);
      Collections.shuffle(shuffled, random);
      assertThat(TeamGenerator.generate(shuffled)).isEqualTo(expected);
    }
  }

  @Test
  void everyoneAssignedExactlyOnce() {
    String[] all = {"SM", "SF", "CM", "CF"};
    Random random = new Random(7);
    for (int n = 0; n <= 41; n++) {
      String[] mix = new String[n];
      for (int i = 0; i < n; i++) {
        mix[i] = all[random.nextInt(all.length)];
      }
      List<TeamCandidate> in = of(mix);
      List<List<Long>> teams = TeamGenerator.generate(in);

      List<Long> flat = teams.stream().flatMap(List::stream).toList();
      assertThat(flat).hasSize(n).doesNotHaveDuplicates();
      assertThat(flat).containsExactlyInAnyOrderElementsOf(in.stream().map(TeamCandidate::activistId).toList());
      long threes = teams.stream().filter(t -> t.size() == 3).count();
      assertThat(threes).isLessThanOrEqualTo(1);
      int minSize = n == 1 ? 1 : 2;
      assertThat(teams).allSatisfy(t -> assertThat(t.size()).isBetween(minSize, 3));
    }
  }
}
