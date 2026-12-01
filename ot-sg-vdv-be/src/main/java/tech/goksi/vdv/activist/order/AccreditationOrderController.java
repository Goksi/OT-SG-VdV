package tech.goksi.vdv.activist.order;

import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import tech.goksi.vdv.activist.order.dto.ActivistIdsRequest;
import tech.goksi.vdv.activist.order.dto.DraftEntry;

/** {@code /api/accreditation-orders/**} is Coordinator-only (SecurityConfig; Administrators included). */
@RestController
@RequestMapping("/api/accreditation-orders")
public class AccreditationOrderController {

  private final AccreditationOrderService service;

  public AccreditationOrderController(AccreditationOrderService service) {
    this.service = service;
  }

  @GetMapping("/draft")
  public List<DraftEntry> draft() {
    return service.draft();
  }

  @PostMapping("/draft")
  public List<DraftEntry> add(@Valid @RequestBody ActivistIdsRequest request) {
    return service.add(request.activistIds());
  }

  @PostMapping
  public List<DraftEntry> order(@Valid @RequestBody ActivistIdsRequest request) {
    return service.order(request.activistIds());
  }

  @DeleteMapping("/draft/{activistId}")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  public void remove(@PathVariable long activistId) {
    service.remove(activistId);
  }
}
