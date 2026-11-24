package tech.goksi.vdv.action.dto;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import tech.goksi.vdv.action.ActionStatus;

public record ActionDetail(
    long id,
    String name,
    LocalDate date,
    String location,
    ActionStatus status,
    Instant finishedAt,
    List<ShiftView> shifts) {}
