package tech.goksi.vdv.common.error;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** Test-only endpoints that raise each kind of error the handler must translate. */
@RestController
@RequestMapping("/test/errors")
class ErrorProbeController {

  record ProbeRequest(@NotBlank String name, @Size(max = 3) String code, @Email String email) {}

  @GetMapping("/api-exception")
  void apiException() {
    throw new ApiException(ErrorCode.PHONE_TAKEN);
  }

  @PostMapping("/validate")
  void validate(@Valid @RequestBody ProbeRequest request) {}

  /** A constraint on a plain parameter switches Spring to method validation (HandlerMethodValidationException). */
  @PostMapping("/validate-with-param")
  void validateWithParam(@RequestParam @Max(100) int size, @Valid @RequestBody ProbeRequest request) {}

  @GetMapping("/boom")
  void boom() {
    throw new IllegalStateException("secret");
  }
}
