package tech.goksi.vdv.action;

import java.util.List;
import org.springframework.stereotype.Component;
import tech.goksi.vdv.action.dto.ActionDetail;
import tech.goksi.vdv.action.dto.ShiftView;

/** The only place that builds the nested action view. Sign-ups and teams are empty until BE-11. */
@Component
public class ActionViewMapper {

  public ActionDetail toDetail(Action action) {
    List<ShiftView> shifts =
        action.getShifts().stream()
            .map(s -> new ShiftView(s.getId(), s.getNumber(), List.of(), List.of()))
            .toList();
    return new ActionDetail(
        action.getId(),
        action.getName(),
        action.getDate(),
        action.getLocation(),
        action.getStatus(),
        action.getFinishedAt(),
        shifts);
  }
}
