package tech.goksi.vdv.team;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import java.util.random.RandomGenerator;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tech.goksi.vdv.action.Action;
import tech.goksi.vdv.action.ActionGuard;
import tech.goksi.vdv.action.ActionViewMapper;
import tech.goksi.vdv.action.Shift;
import tech.goksi.vdv.action.dto.ActionDetail;
import tech.goksi.vdv.activist.Activist;
import tech.goksi.vdv.common.error.ApiException;
import tech.goksi.vdv.common.error.ErrorCode;
import tech.goksi.vdv.signup.ShiftSignup;
import tech.goksi.vdv.signup.ShiftSignupRepository;
import tech.goksi.vdv.team.dto.TeamPatchRequest;

/** Generates and manually manages a shift's teams (§B3.5, §C4); every mutation goes through {@link ActionGuard}. */
@Service
public class TeamService {

  /** How many times {@link #generate} draws again when a draw repeats the current teams. */
  static final int MAX_DRAWS = 10;

  private final ActionGuard guard;
  private final TeamRepository teams;
  private final TeamMemberRepository members;
  private final ShiftSignupRepository signups;
  private final ActionViewMapper mapper;
  private final RandomGenerator random;

  public TeamService(
      ActionGuard guard,
      TeamRepository teams,
      TeamMemberRepository members,
      ShiftSignupRepository signups,
      ActionViewMapper mapper,
      RandomGenerator random) {
    this.guard = guard;
    this.teams = teams;
    this.members = members;
    this.signups = signups;
    this.mapper = mapper;
    this.random = random;
  }

  /**
   * Replaces all of the shift's teams (flags included) with freshly generated ones, numbered from 1. Draws again (up to
   * {@link #MAX_DRAWS} times) when a draw would split people exactly as the current teams do, so regenerating visibly
   * changes something whenever another split is possible.
   */
  @Transactional
  public ActionDetail generate(long shiftId) {
    Shift shift = guard.lockActiveByShift(shiftId);
    Set<Set<Long>> current = currentSplit(shiftId);
    // The bulk delete runs now; otherwise Hibernate flushes the inserts first and breaks UNIQUE(shift_id, number).
    teams.deleteByShiftId(shiftId);
    shift.resetTeamNumbers();

    Map<Long, ShiftSignup> signupByActivist =
        signups.findByShiftIds(List.of(shiftId)).stream()
            .collect(Collectors.toMap(s -> s.getActivist().getId(), Function.identity()));
    List<TeamCandidate> candidates =
        signupByActivist.values().stream().map(s -> candidate(s.getActivist())).toList();
    List<TeamMember> newMembers = new ArrayList<>();
    List<List<Long>> groups = TeamGenerator.generate(candidates, random);
    for (int draw = 1; draw < MAX_DRAWS && splitOf(groups).equals(current); draw++) {
      groups = TeamGenerator.generate(candidates, random);
    }
    for (List<Long> group : groups) {
      Team team = teams.save(new Team(shift, shift.takeNextTeamNumber()));
      group.forEach(id -> newMembers.add(new TeamMember(team, signupByActivist.get(id))));
    }
    members.saveAll(newMembers);
    return mapper.toDetail(shift.getAction());
  }

  @Transactional
  public ActionDetail createEmpty(long shiftId) {
    Shift shift = guard.lockActiveByShift(shiftId);
    teams.save(new Team(shift, shift.takeNextTeamNumber()));
    return mapper.toDetail(shift.getAction());
  }

  @Transactional
  public ActionDetail delete(long teamId) {
    Team team = guard.lockActiveByTeam(teamId);
    if (members.existsByTeamId(teamId)) {
      throw new ApiException(ErrorCode.TEAM_NOT_EMPTY);
    }
    Action action = team.getShift().getAction();
    teams.delete(team);
    teams.flush();
    return mapper.toDetail(action);
  }

  /** Puts the activist into the team, or out of any team when {@code teamId} is null. */
  @Transactional
  public ActionDetail assign(long shiftId, long activistId, Long teamId) {
    Shift shift = guard.lockActiveByShift(shiftId);
    ShiftSignup signup =
        signups
            .findByShiftIdAndActivistId(shiftId, activistId)
            .orElseThrow(() -> new ApiException(ErrorCode.NOT_SIGNED_UP));
    TeamMember current = members.findBySignupId(signup.getId()).orElse(null);
    if (teamId == null) {
      if (current != null) {
        members.delete(current);
        members.flush();
      }
    } else {
      Team target =
          teams
              .findById(teamId)
              .filter(t -> t.getShift().getId().equals(shiftId))
              .orElseThrow(() -> new ApiException(ErrorCode.TEAM_NOT_IN_SHIFT));
      if (current == null) {
        members.saveAndFlush(new TeamMember(target, signup));
      } else if (!current.getTeam().getId().equals(target.getId())) {
        current.moveTo(target);
        members.flush();
      }
    }
    return mapper.toDetail(shift.getAction());
  }

  @Transactional
  public ActionDetail patch(long teamId, TeamPatchRequest request) {
    Team team = guard.lockActiveByTeam(teamId);
    team.updateFlags(request.materialGiven(), request.buildingTagGiven());
    teams.flush();
    return mapper.toDetail(team.getShift().getAction());
  }

  /** Who is with whom in the shift's non-empty teams, ignoring team numbers. */
  private Set<Set<Long>> currentSplit(long shiftId) {
    return members.findByShiftIds(List.of(shiftId)).stream()
        .collect(
            Collectors.groupingBy(
                m -> m.getTeam().getId(),
                Collectors.mapping(m -> m.getSignup().getActivist().getId(), Collectors.toSet())))
        .values()
        .stream()
        .collect(Collectors.toSet());
  }

  private static Set<Set<Long>> splitOf(List<List<Long>> groups) {
    return groups.stream().map(Set::copyOf).collect(Collectors.toSet());
  }

  private static TeamCandidate candidate(Activist a) {
    return new TeamCandidate(
        a.getId(), a.getType(), a.getGender(), a.getSearchLastName() + " " + a.getSearchFirstName());
  }
}
