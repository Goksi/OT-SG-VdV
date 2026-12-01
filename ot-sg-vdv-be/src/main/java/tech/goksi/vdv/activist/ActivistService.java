package tech.goksi.vdv.activist;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.stream.Collectors;
import org.hibernate.exception.ConstraintViolationException;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tech.goksi.vdv.action.Action;
import tech.goksi.vdv.action.ActionRepository;
import tech.goksi.vdv.action.Participation;
import tech.goksi.vdv.action.ParticipationRepository;
import tech.goksi.vdv.activist.dto.ActivistDetail;
import tech.goksi.vdv.activist.dto.ActivistFilter;
import tech.goksi.vdv.activist.dto.ActivistRequest;
import tech.goksi.vdv.activist.dto.ActivistSummary;
import tech.goksi.vdv.activist.dto.ParticipationView;
import tech.goksi.vdv.activist.order.AccreditationOrderService;
import tech.goksi.vdv.common.web.PageResponse;
import tech.goksi.vdv.signup.ShiftSignupRepository;
import tech.goksi.vdv.common.error.ApiException;
import tech.goksi.vdv.common.error.ErrorCode;
import tech.goksi.vdv.common.error.FieldErrorCode;
import tech.goksi.vdv.common.error.FieldErrorView;

/** Activist create / read / update / soft delete with normalized, live-unique phone and email (§C4.2, D10–D13). */
@Service
public class ActivistService {

  static final String PHONE_INDEX = "activist_phone_live_uq";
  static final String EMAIL_INDEX = "activist_email_live_uq";
  static final int MAX_PAGE_SIZE = 100;
  private static final Sort SORT_BY_NAME = Sort.by("searchLastName", "searchFirstName", "id");

  private final ActivistRepository repository;
  private final PhoneNormalizer phoneNormalizer;
  private final ShiftSignupRepository signups;

  private final ParticipationRepository participations;
  private final ActionRepository actions;
  private final AccreditationOrderService orders;

  public ActivistService(
      ActivistRepository repository,
      PhoneNormalizer phoneNormalizer,
      ShiftSignupRepository signups,
      ParticipationRepository participations,
      ActionRepository actions,
      AccreditationOrderService orders) {
    this.repository = repository;
    this.phoneNormalizer = phoneNormalizer;
    this.signups = signups;
    this.participations = participations;
    this.actions = actions;
    this.orders = orders;
  }

  @Transactional
  public ActivistDetail create(ActivistRequest request) {
    ActivistData data = toData(request, null);
    return detail(save(new Activist(data)));
  }

  @Transactional
  public ActivistDetail update(long id, ActivistRequest request) {
    Activist activist = live(id);
    activist.apply(toData(request, id));
    // Flush first: the UPDATE takes the activist row lock, so a concurrent draft add (which locks it too) has either
    // committed its row before we drop it below, or sees the new accreditation.
    Activist saved = save(activist);
    if (request.accreditation() != Accreditation.NOT_ORDERED) {
      orders.dropFromDraft(id);
    }
    return detail(saved);
  }

  /** Live activists matching {@code filter}, sorted by normalized last name, first name, id; size is capped at 100. */
  @Transactional(readOnly = true)
  public PageResponse<ActivistSummary> search(ActivistFilter filter, int page, int size) {
    PageRequest request =
        PageRequest.of(Math.max(page, 0), Math.clamp(size, 1, MAX_PAGE_SIZE), SORT_BY_NAME);
    return PageResponse.of(repository.findAll(ActivistSpecs.matching(filter), request), ActivistSummary::of);
  }

  @Transactional(readOnly = true)
  public ActivistDetail get(long id) {
    return detail(live(id));
  }

  @Transactional
  public void softDelete(long id) {
    Activist activist = live(id);
    // Lock the activist's ACTIVE actions first (same lock as finish, action row before activist row) and only then
    // write: a finish in flight has either completed (action no longer ACTIVE, skipped) or waits for us.
    actions.lockActiveByActivistId(id);
    activist.softDelete();
    repository.flush(); // row lock before dropping the draft row, see update
    orders.dropFromDraft(id);
    // D16: drop the activist from ACTIVE actions only; finished actions keep them (shown as deleted).
    signups.deleteActiveByActivistId(id);
  }

  private Activist live(long id) {
    return repository.findLiveById(id).orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND));
  }

  private ActivistDetail detail(Activist activist) {
    return ActivistDetail.of(activist, history(activist.getId()));
  }

  /** One entry per finished action, newest first; {@code shiftCount} is the action's, not the activist's. */
  private List<ParticipationView> history(long activistId) {
    Map<Action, List<Participation>> byAction =
        participations.findByActivistIdWithAction(activistId).stream()
            .collect(Collectors.groupingBy(Participation::getAction, LinkedHashMap::new, Collectors.toList()));
    return byAction.entrySet().stream()
        .map(
            e ->
                new ParticipationView(
                    e.getKey().getId(),
                    e.getKey().getName(),
                    e.getKey().getDate(),
                    e.getKey().getShifts().size(),
                    e.getValue().stream()
                        .map(p -> new ParticipationView.ShiftTeam(p.getShiftNumber(), p.getTeamNumber()))
                        .toList()))
        .toList();
  }

  /** Normalizes the phone and checks live uniqueness; {@code selfId} is the activist being updated, if any. */
  private ActivistData toData(ActivistRequest r, Long selfId) {
    String phone =
        phoneNormalizer
            .normalize(r.phone())
            .orElseThrow(
                () ->
                    new ApiException(
                        ErrorCode.VALIDATION_FAILED,
                        List.of(new FieldErrorView("phone", FieldErrorCode.PHONE_INVALID))));
    repository
        .findLiveByPhone(phone)
        .filter(other -> !other.getId().equals(selfId))
        .ifPresent(other -> {
          throw new ApiException(ErrorCode.PHONE_TAKEN);
        });
    if (r.email() != null) {
      repository
          .findLiveByEmail(r.email())
          .filter(other -> !other.getId().equals(selfId))
          .ifPresent(other -> {
            throw new ApiException(ErrorCode.EMAIL_TAKEN);
          });
    }
    return new ActivistData(
        r.firstName(),
        r.lastName(),
        r.email(),
        phone,
        r.trainingCompleted(),
        r.accreditation(),
        r.whatsappJoined(),
        r.type(),
        r.facultyOrProfession(),
        r.gender());
  }

  /** Flushes so a concurrent duplicate surfaces here, as PHONE_TAKEN / EMAIL_TAKEN instead of a 500. */
  private Activist save(Activist activist) {
    try {
      return repository.saveAndFlush(activist);
    } catch (DataIntegrityViolationException e) {
      String constraint = constraintName(e);
      if (constraint.contains(PHONE_INDEX)) {
        throw new ApiException(ErrorCode.PHONE_TAKEN);
      }
      if (constraint.contains(EMAIL_INDEX)) {
        throw new ApiException(ErrorCode.EMAIL_TAKEN);
      }
      throw e;
    }
  }

  private static String constraintName(Throwable e) {
    for (Throwable t = e; t != null; t = t.getCause()) {
      if (t instanceof ConstraintViolationException cve && cve.getConstraintName() != null) {
        return cve.getConstraintName().toLowerCase(Locale.ROOT);
      }
    }
    return String.valueOf(e.getMessage()).toLowerCase(Locale.ROOT);
  }
}
