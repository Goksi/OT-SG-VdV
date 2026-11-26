package tech.goksi.vdv.team.dto;

/** {@code teamId == null} takes the activist out of their team. */
public record AssignRequest(Long teamId) {}
