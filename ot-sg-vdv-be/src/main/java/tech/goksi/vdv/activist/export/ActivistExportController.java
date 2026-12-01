package tech.goksi.vdv.activist.export;

import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import tech.goksi.vdv.auth.AppUserPrincipal;

@RestController
@RequestMapping("/api/activists/export")
public class ActivistExportController {

  static final MediaType XLSX =
      MediaType.parseMediaType("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");

  private final ActivistExportService service;
  private final ExportHistoryService history;

  public ActivistExportController(ActivistExportService service, ExportHistoryService history) {
    this.service = service;
    this.history = history;
  }

  @GetMapping
  public ResponseEntity<byte[]> export(
      @AuthenticationPrincipal AppUserPrincipal principal,
      @RequestParam(defaultValue = "false") boolean onlyWithActions) {
    ActivistExport export;
    try {
      export = service.export(principal.id(), onlyWithActions);
    } catch (RuntimeException e) {
      try {
        history.record(principal.id(), onlyWithActions, false);
      } catch (RuntimeException logError) {
        e.addSuppressed(logError);
      }
      throw e;
    }
    history.record(principal.id(), onlyWithActions, true);
    return ResponseEntity.ok()
        .contentType(XLSX)
        .header(HttpHeaders.CONTENT_DISPOSITION, ContentDisposition.attachment().filename(export.fileName()).build().toString())
        .body(export.content());
  }
}
