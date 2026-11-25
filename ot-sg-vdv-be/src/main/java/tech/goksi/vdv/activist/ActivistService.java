package tech.goksi.vdv.activist;

import java.util.List;
import java.util.Locale;
import org.hibernate.exception.ConstraintViolationException;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tech.goksi.vdv.activist.dto.ActivistDetail;
import tech.goksi.vdv.activist.dto.ActivistFilter;
import tech.goksi.vdv.activist.dto.ActivistRequest;
import tech.goksi.vdv.activist.dto.ActivistSummary;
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

  public ActivistService(
      ActivistRepository repository, PhoneNormalizer phoneNormalizer, ShiftSignupRepository signups) {
    this.repository = repository;
    this.phoneNormalizer = phoneNormalizer;
    this.signups = signups;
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
    return detail(save(activist));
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
    live(id).softDelete();
    // D16: drop the activist from ACTIVE actions only; finished actions keep them (shown as deleted).
    signups.deleteActiveByActivistId(id);
  }

  private Activist live(long id) {
    return repository.findLiveById(id).orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND));
  }

  private ActivistDetail detail(Activist activist) {
    // Participation history is filled once finished actions exist (BE-15).
    return ActivistDetail.of(activist, List.of());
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
        r.accreditationMade(),
        r.accreditationGiven(),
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
