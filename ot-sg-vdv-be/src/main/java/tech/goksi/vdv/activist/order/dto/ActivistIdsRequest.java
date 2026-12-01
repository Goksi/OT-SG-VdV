package tech.goksi.vdv.activist.order.dto;

import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import java.util.List;

public record ActivistIdsRequest(@NotEmpty List<@NotNull Long> activistIds) {}
