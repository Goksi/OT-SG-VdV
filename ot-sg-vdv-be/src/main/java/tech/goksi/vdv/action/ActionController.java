package tech.goksi.vdv.action;

import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import tech.goksi.vdv.action.dto.ActionDetail;
import tech.goksi.vdv.action.dto.ActionRequest;
import tech.goksi.vdv.action.dto.ActionSummary;

/** {@code /api/actions/**} is Coordinator-only (SecurityConfig; Administrators included). */
@RestController
@RequestMapping("/api/actions")
public class ActionController {

  private final ActionService service;

  private final FinishActionService finishService;

  public ActionController(ActionService service, FinishActionService finishService) {
    this.service = service;
    this.finishService = finishService;
  }

  @PostMapping("/{id}/finish")
  public ActionDetail finish(@PathVariable long id) {
    return finishService.finish(id);
  }

  /** {@code status} defaults to ACTIVE when omitted. */
  @GetMapping
  public List<ActionSummary> list(@RequestParam(defaultValue = "ACTIVE") ActionStatus status) {
    return service.list(status);
  }

  @GetMapping("/{id}")
  public ActionDetail get(@PathVariable long id) {
    return service.get(id);
  }

  @PostMapping
  @ResponseStatus(HttpStatus.CREATED)
  public ActionDetail create(@Valid @RequestBody ActionRequest request) {
    return service.create(request);
  }

  @PutMapping("/{id}")
  public ActionDetail update(@PathVariable long id, @Valid @RequestBody ActionRequest request) {
    return service.update(id, request);
  }

  @DeleteMapping("/{id}")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  public void delete(@PathVariable long id) {
    service.delete(id);
  }
}
