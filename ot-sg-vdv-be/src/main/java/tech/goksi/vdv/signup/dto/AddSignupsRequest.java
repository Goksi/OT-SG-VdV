package tech.goksi.vdv.signup.dto;

import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import java.util.List;

public record AddSignupsRequest(@NotEmpty List<@NotNull Long> activistIds) {}
