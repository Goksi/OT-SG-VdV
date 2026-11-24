package tech.goksi.vdv.action.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;

/** Create/update body (§C4.1); strings are trimmed before validation. */
public record ActionRequest(
    @NotBlank @Size(max = 200) String name,
    @NotNull LocalDate date,
    @NotBlank @Size(max = 300) String location,
    @NotNull @Min(1) @Max(2) Integer shiftCount) {

  public ActionRequest {
    name = name == null ? null : name.strip();
    location = location == null ? null : location.strip();
  }
}
