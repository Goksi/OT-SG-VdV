package tech.goksi.vdv.activist;

import jakarta.validation.Valid;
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
import tech.goksi.vdv.activist.dto.ActivistDetail;
import tech.goksi.vdv.activist.dto.ActivistFilter;
import tech.goksi.vdv.activist.dto.ActivistRequest;
import tech.goksi.vdv.activist.dto.ActivistSummary;
import tech.goksi.vdv.common.web.PageResponse;

/** {@code /api/activists/**} is Coordinator-only (SecurityConfig; Administrators included). */
@RestController
@RequestMapping("/api/activists")
public class ActivistController {

  private final ActivistService service;

  public ActivistController(ActivistService service) {
    this.service = service;
  }

  @GetMapping
  public PageResponse<ActivistSummary> list(
      @RequestParam(required = false) String q,
      @RequestParam(required = false) ActivistType type,
      @RequestParam(required = false) Gender gender,
      @RequestParam(required = false) Boolean trainingCompleted,
      @RequestParam(required = false) Boolean accreditationMade,
      @RequestParam(required = false) Boolean accreditationGiven,
      @RequestParam(required = false) Boolean whatsappJoined,
      @RequestParam(defaultValue = "0") int page,
      @RequestParam(defaultValue = "50") int size) {
    ActivistFilter filter =
        new ActivistFilter(
            q, type, gender, trainingCompleted, accreditationMade, accreditationGiven, whatsappJoined);
    return service.search(filter, page, size);
  }

  @GetMapping("/{id}")
  public ActivistDetail get(@PathVariable long id) {
    return service.get(id);
  }

  @PostMapping
  @ResponseStatus(HttpStatus.CREATED)
  public ActivistDetail create(@Valid @RequestBody ActivistRequest request) {
    return service.create(request);
  }

  @PutMapping("/{id}")
  public ActivistDetail update(@PathVariable long id, @Valid @RequestBody ActivistRequest request) {
    return service.update(id, request);
  }

  @DeleteMapping("/{id}")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  public void delete(@PathVariable long id) {
    service.softDelete(id);
  }
}
