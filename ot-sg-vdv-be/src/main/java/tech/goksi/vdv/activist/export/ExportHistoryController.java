package tech.goksi.vdv.activist.export;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import tech.goksi.vdv.activist.export.dto.ExportHistoryEntry;
import tech.goksi.vdv.common.web.PageResponse;

@RestController
@RequestMapping("/api/exports")
public class ExportHistoryController {

  private final ExportHistoryService service;

  public ExportHistoryController(ExportHistoryService service) {
    this.service = service;
  }

  @GetMapping
  public PageResponse<ExportHistoryEntry> list(
      @RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "20") int size) {
    return service.list(page, size);
  }
}
