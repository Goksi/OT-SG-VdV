package tech.goksi.vdv.signup.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record ImportPreviewRequest(@NotNull @Size(max = 20000) String text) {}
