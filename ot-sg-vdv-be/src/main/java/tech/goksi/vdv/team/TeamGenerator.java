package tech.goksi.vdv.team;

import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.Deque;
import java.util.List;
import java.util.random.RandomGenerator;
import tech.goksi.vdv.activist.ActivistType;
import tech.goksi.vdv.activist.Gender;

/** Random team generator: maximizes student+citizen pairs first, then male+female pairs. */
public final class TeamGenerator {

  private TeamGenerator() {}

  private record Bucket(ActivistType type, Gender gender, Deque<TeamCandidate> queue) {}

  /**
   * Randomly pairs the candidates while keeping the mixing priorities. Input order does not matter: candidates are
   * put in a canonical order first, so the same {@code random} seed always gives the same teams.
   */
  public static List<List<Long>> generate(List<TeamCandidate> in, RandomGenerator random) {
    List<TeamCandidate> sorted =
        in.stream()
            .sorted(
                Comparator.comparing(TeamCandidate::sortKey)
                    .thenComparingLong(TeamCandidate::activistId))
            .toList();
    if (sorted.isEmpty()) {
      return List.of();
    }
    if (sorted.size() == 1) {
      return List.of(List.of(sorted.get(0).activistId()));
    }

    Deque<TeamCandidate> sm = bucket(sorted, ActivistType.STUDENT, Gender.MALE, random);
    Deque<TeamCandidate> sf = bucket(sorted, ActivistType.STUDENT, Gender.FEMALE, random);
    Deque<TeamCandidate> cm = bucket(sorted, ActivistType.CITIZEN, Gender.MALE, random);
    Deque<TeamCandidate> cf = bucket(sorted, ActivistType.CITIZEN, Gender.FEMALE, random);

    List<List<TeamCandidate>> teams = new ArrayList<>();
    // Cross-type, mixed gender, then cross-type, same gender.
    pairUp(teams, sm, cf);
    pairUp(teams, sf, cm);
    pairUp(teams, sm, cm);
    pairUp(teams, sf, cf);
    // Whatever is left is a single type: mixed gender first, then same gender.
    pairUp(teams, sm, sf);
    pairUp(teams, cm, cf);
    pairUp(teams, sm, sm);
    pairUp(teams, sf, sf);
    pairUp(teams, cm, cm);
    pairUp(teams, cf, cf);

    for (Deque<TeamCandidate> rest : List.of(sm, sf, cm, cf)) {
      if (!rest.isEmpty()) {
        addToBestTeam(teams, rest.pop());
      }
    }
    return teams.stream().map(t -> t.stream().map(TeamCandidate::activistId).toList()).toList();
  }

  /** The candidates of one type and gender, in random order. */
  private static Deque<TeamCandidate> bucket(
      List<TeamCandidate> sorted, ActivistType type, Gender gender, RandomGenerator random) {
    List<TeamCandidate> matching = new ArrayList<>();
    for (TeamCandidate c : sorted) {
      if (c.type() == type && c.gender() == gender) {
        matching.add(c);
      }
    }
    Collections.shuffle(matching, random);
    return new ArrayDeque<>(matching);
  }

  /** Pops (a, b) pairs while possible; a and b may be the same queue (needs two members). */
  private static void pairUp(
      List<List<TeamCandidate>> teams, Deque<TeamCandidate> a, Deque<TeamCandidate> b) {
    int needed = a == b ? 2 : 1;
    while (a.size() >= needed && (a == b || !b.isEmpty())) {
      TeamCandidate first = a.pop();
      TeamCandidate second = b.pop();
      teams.add(new ArrayList<>(List.of(first, second)));
    }
  }

  private static void addToBestTeam(List<List<TeamCandidate>> teams, TeamCandidate person) {
    int best = 0;
    int bestGain = Integer.MIN_VALUE;
    for (int i = 0; i < teams.size(); i++) {
      List<TeamCandidate> team = teams.get(i);
      List<TeamCandidate> withPerson = new ArrayList<>(team);
      withPerson.add(person);
      int gain = score(withPerson) - score(team);
      if (gain > bestGain) {
        bestGain = gain;
        best = i;
      }
    }
    teams.get(best).add(person);
  }

  private static int score(List<TeamCandidate> team) {
    boolean student = team.stream().anyMatch(c -> c.type() == ActivistType.STUDENT);
    boolean citizen = team.stream().anyMatch(c -> c.type() == ActivistType.CITIZEN);
    boolean male = team.stream().anyMatch(c -> c.gender() == Gender.MALE);
    boolean female = team.stream().anyMatch(c -> c.gender() == Gender.FEMALE);
    return 2 * (student && citizen ? 1 : 0) + (male && female ? 1 : 0);
  }
}
