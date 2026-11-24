package tech.goksi.vdv.action.dto;

import java.util.List;
import tech.goksi.vdv.activist.dto.ActivistRef;

/** {@code signups} sorted last, first, id; {@code teams} sorted by number. */
public record ShiftView(long id, int number, List<ActivistRef> signups, List<TeamView> teams) {}
