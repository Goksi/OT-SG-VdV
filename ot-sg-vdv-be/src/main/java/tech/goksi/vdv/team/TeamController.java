package tech.goksi.vdv.team;

import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;
import tech.goksi.vdv.action.dto.ActionDetail;
import tech.goksi.vdv.team.dto.AssignRequest;
import tech.goksi.vdv.team.dto.TeamPatchRequest;

/** {@code /api/shifts/**} and {@code /api/teams/**} are Coordinator-only (SecurityConfig). */
@RestController
public class TeamController {

  private final TeamService service;

  public TeamController(TeamService service) {
    this.service = service;
  }

  @PostMapping("/api/shifts/{shiftId}/teams/generate")
  public ActionDetail generate(@PathVariable long shiftId) {
    return service.generate(shiftId);
  }

  @PostMapping("/api/shifts/{shiftId}/teams")
  public ActionDetail createEmpty(@PathVariable long shiftId) {
    return service.createEmpty(shiftId);
  }

  @PutMapping("/api/shifts/{shiftId}/assignments/{activistId}")
  public ActionDetail assign(
      @PathVariable long shiftId, @PathVariable long activistId, @Valid @RequestBody AssignRequest request) {
    return service.assign(shiftId, activistId, request.teamId());
  }

  @PatchMapping("/api/teams/{teamId}")
  public ActionDetail patch(@PathVariable long teamId, @Valid @RequestBody TeamPatchRequest request) {
    return service.patch(teamId, request);
  }

  @DeleteMapping("/api/teams/{teamId}")
  public ActionDetail delete(@PathVariable long teamId) {
    return service.delete(teamId);
  }
}
