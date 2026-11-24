package tech.goksi.vdv.signup;

import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import tech.goksi.vdv.action.dto.ActionDetail;
import tech.goksi.vdv.signup.dto.AddSignupsRequest;
import tech.goksi.vdv.signup.dto.ImportPreview;
import tech.goksi.vdv.signup.dto.ImportPreviewRequest;

/** {@code /api/shifts/**} is Coordinator-only (SecurityConfig; Administrators included). */
@RestController
@RequestMapping("/api/shifts/{shiftId}/signups")
public class SignupController {

  private final SignupService service;
  private final ImportPreviewService importPreview;

  public SignupController(SignupService service, ImportPreviewService importPreview) {
    this.service = service;
    this.importPreview = importPreview;
  }

  @PostMapping
  public ActionDetail add(@PathVariable long shiftId, @Valid @RequestBody AddSignupsRequest request) {
    return service.add(shiftId, request.activistIds());
  }

  @PostMapping("/import-preview")
  public ImportPreview importPreview(@PathVariable long shiftId, @Valid @RequestBody ImportPreviewRequest request) {
    return importPreview.preview(shiftId, request.text());
  }

  @DeleteMapping("/{activistId}")
  public ActionDetail remove(@PathVariable long shiftId, @PathVariable long activistId) {
    return service.remove(shiftId, activistId);
  }
}
