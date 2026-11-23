package tech.goksi.vdv.user;

import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.function.Consumer;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tech.goksi.vdv.common.error.ApiException;
import tech.goksi.vdv.common.error.ErrorCode;
import tech.goksi.vdv.user.dto.UserResponse;

/** Administrator-only user management (§C4.2): list and the five status/role transitions. */
@Service
public class UserAdminService {

  private static final Comparator<AppUser> PENDING_FIRST_THEN_EMAIL =
      Comparator.comparing((AppUser u) -> u.getStatus() != UserStatus.PENDING)
          .thenComparing(u -> u.getEmail().toLowerCase(Locale.ROOT))
          .thenComparing(AppUser::getId);

  private final AppUserRepository repository;

  public UserAdminService(AppUserRepository repository) {
    this.repository = repository;
  }

  @Transactional(readOnly = true)
  public List<UserResponse> list(UserStatus status) {
    return repository.findAll().stream()
        .filter(u -> status == null || u.getStatus() == status)
        .sorted(PENDING_FIRST_THEN_EMAIL)
        .map(UserResponse::of)
        .toList();
  }

  @Transactional
  public UserResponse approve(long id) {
    return apply(id, AppUser::approve);
  }

  @Transactional
  public UserResponse reject(long id) {
    return apply(id, AppUser::reject);
  }

  @Transactional
  public UserResponse promote(long id) {
    return apply(id, AppUser::promote);
  }

  @Transactional
  public UserResponse suspend(long id) {
    return apply(id, AppUser::suspend);
  }

  @Transactional
  public UserResponse reactivate(long id) {
    return apply(id, AppUser::reactivate);
  }

  private UserResponse apply(long id, Consumer<AppUser> transition) {
    AppUser user = repository.findById(id).orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND));
    transition.accept(user);
    return UserResponse.of(repository.saveAndFlush(user));
  }
}
