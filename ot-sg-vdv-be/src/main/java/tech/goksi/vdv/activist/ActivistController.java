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
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import tech.goksi.vdv.activist.dto.ActivistDetail;
import tech.goksi.vdv.activist.dto.ActivistRequest;

/** {@code /api/activists/**} is Coordinator-only (SecurityConfig; Administrators included). */
@RestController
@RequestMapping("/api/activists")
public class ActivistController {

  private final ActivistService service;

  public ActivistController(ActivistService service) {
    this.service = service;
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
