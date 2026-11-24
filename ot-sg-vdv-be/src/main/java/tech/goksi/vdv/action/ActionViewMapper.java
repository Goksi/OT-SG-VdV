package tech.goksi.vdv.action;

import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import org.springframework.stereotype.Component;
import tech.goksi.vdv.action.dto.ActionDetail;
import tech.goksi.vdv.action.dto.ActionSummary;
import tech.goksi.vdv.action.dto.ShiftView;
import tech.goksi.vdv.action.dto.TeamView;
import tech.goksi.vdv.activist.dto.ActivistRef;
import tech.goksi.vdv.signup.ActionSignupCount;
import tech.goksi.vdv.signup.ShiftSignup;
import tech.goksi.vdv.signup.ShiftSignupRepository;
import tech.goksi.vdv.team.TeamMemberRepository;
import tech.goksi.vdv.team.TeamRepository;

/**
 * The only place that builds action views. Loads sign-ups, teams and members for all of the action's shifts in one
 * query each; people are sorted last, first, id by the repositories.
 */
@Component
public class ActionViewMapper {

  private final ShiftSignupRepository signups;
  private final TeamRepository teams;
  private final TeamMemberRepository members;

  public ActionViewMapper(ShiftSignupRepository signups, TeamRepository teams, TeamMemberRepository members) {
    this.signups = signups;
    this.teams = teams;
    this.members = members;
  }

  public ActionDetail toDetail(Action action) {
    List<Long> shiftIds = action.getShifts().stream().map(Shift::getId).toList();
    Map<Long, List<ActivistRef>> signupsByShift =
        signups.findByShiftIds(shiftIds).stream()
            .collect(
                Collectors.groupingBy(s -> s.getShift().getId(), Collectors.mapping(this::ref, Collectors.toList())));
    Map<Long, List<ActivistRef>> membersByTeam =
        members.findByShiftIds(shiftIds).stream()
            .collect(
                Collectors.groupingBy(
                    m -> m.getTeam().getId(), Collectors.mapping(m -> ref(m.getSignup()), Collectors.toList())));
    Map<Long, List<TeamView>> teamsByShift =
        teams.findByShiftIdInOrderByNumber(shiftIds).stream()
            .collect(
                Collectors.groupingBy(
                    t -> t.getShift().getId(),
                    Collectors.mapping(
                        t ->
                            new TeamView(
                                t.getId(),
                                t.getNumber(),
                                t.isMaterialGiven(),
                                t.isBuildingTagGiven(),
                                membersByTeam.getOrDefault(t.getId(), List.of())),
                        Collectors.toList())));
    List<ShiftView> shifts =
        action.getShifts().stream()
            .map(
                s ->
                    new ShiftView(
                        s.getId(),
                        s.getNumber(),
                        signupsByShift.getOrDefault(s.getId(), List.of()),
                        teamsByShift.getOrDefault(s.getId(), List.of())))
            .toList();
    return new ActionDetail(
        action.getId(),
        action.getName(),
        action.getDate(),
        action.getLocation(),
        action.getStatus(),
        action.getFinishedAt(),
        shifts);
  }

  /** Summaries in the given order; the distinct sign-up counts come from one query for all actions. */
  public List<ActionSummary> toSummaries(Collection<Action> actions) {
    Map<Long, Long> counts =
        signups.countDistinctActivists(actions.stream().map(Action::getId).toList()).stream()
            .collect(Collectors.toMap(ActionSignupCount::actionId, ActionSignupCount::count));
    return actions.stream().map(a -> ActionSummary.of(a, counts.getOrDefault(a.getId(), 0L).intValue())).toList();
  }

  private ActivistRef ref(ShiftSignup signup) {
    return ActivistRef.of(signup.getActivist());
  }
}
