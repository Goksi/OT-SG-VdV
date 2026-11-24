package tech.goksi.vdv.action.dto;

import java.util.List;
import tech.goksi.vdv.activist.dto.ActivistRef;

public record TeamView(long id, int number, boolean materialGiven, boolean buildingTagGiven, List<ActivistRef> members) {}
