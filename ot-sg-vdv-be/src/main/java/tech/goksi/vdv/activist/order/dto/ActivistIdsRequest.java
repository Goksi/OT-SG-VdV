package tech.goksi.vdv.activist.order.dto;

import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;

public record ActivistIdsRequest(@NotEmpty @Size(max = 500) List<@NotNull Long> activistIds) {}
