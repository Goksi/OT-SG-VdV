package tech.goksi.vdv.user;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import org.junit.jupiter.api.Test;
import tech.goksi.vdv.common.error.ApiException;
import tech.goksi.vdv.common.error.ErrorCode;

class AppUserTest {

  private static AppUser user(UserRole role, UserStatus status) {
    return new AppUser("sub", "a@example.com", "A", role, status);
  }

  private static void assertFails(Runnable action, ErrorCode code) {
    assertThatThrownBy(action::run).isInstanceOfSatisfying(ApiException.class, e -> assertThat(e.code()).isEqualTo(code));
  }

  @Test
  void approveOnlyFromPendingMakesActiveCoordinator() {
    AppUser u = user(UserRole.COORDINATOR, UserStatus.PENDING);
    u.approve();
    assertThat(u.getStatus()).isEqualTo(UserStatus.ACTIVE);
    assertThat(u.getRole()).isEqualTo(UserRole.COORDINATOR);

    assertFails(user(UserRole.COORDINATOR, UserStatus.ACTIVE)::approve, ErrorCode.INVALID_USER_TRANSITION);
    assertFails(user(UserRole.COORDINATOR, UserStatus.SUSPENDED)::approve, ErrorCode.INVALID_USER_TRANSITION);
  }

  @Test
  void rejectPendingMakesSuspended() {
    AppUser u = user(UserRole.COORDINATOR, UserStatus.PENDING);
    u.reject();
    assertThat(u.getStatus()).isEqualTo(UserStatus.SUSPENDED);

    assertFails(user(UserRole.COORDINATOR, UserStatus.ACTIVE)::reject, ErrorCode.INVALID_USER_TRANSITION);
  }

  @Test
  void promoteOnlyActiveCoordinator() {
    AppUser u = user(UserRole.COORDINATOR, UserStatus.ACTIVE);
    u.promote();
    assertThat(u.getRole()).isEqualTo(UserRole.ADMINISTRATOR);
    assertThat(u.getStatus()).isEqualTo(UserStatus.ACTIVE);

    assertFails(user(UserRole.COORDINATOR, UserStatus.PENDING)::promote, ErrorCode.INVALID_USER_TRANSITION);
    assertFails(user(UserRole.COORDINATOR, UserStatus.SUSPENDED)::promote, ErrorCode.INVALID_USER_TRANSITION);
    assertFails(user(UserRole.ADMINISTRATOR, UserStatus.ACTIVE)::promote, ErrorCode.INVALID_USER_TRANSITION);
  }

  @Test
  void suspendActiveCoordinator() {
    AppUser u = user(UserRole.COORDINATOR, UserStatus.ACTIVE);
    u.suspend();
    assertThat(u.getStatus()).isEqualTo(UserStatus.SUSPENDED);
  }

  @Test
  void suspendAdministratorIsCannotSuspendAdmin() {
    assertFails(user(UserRole.ADMINISTRATOR, UserStatus.ACTIVE)::suspend, ErrorCode.CANNOT_SUSPEND_ADMIN);
  }

  @Test
  void suspendPendingIsInvalidTransition() {
    assertFails(user(UserRole.COORDINATOR, UserStatus.PENDING)::suspend, ErrorCode.INVALID_USER_TRANSITION);
    assertFails(user(UserRole.COORDINATOR, UserStatus.SUSPENDED)::suspend, ErrorCode.INVALID_USER_TRANSITION);
  }

  @Test
  void reactivateOnlySuspendedKeepsRole() {
    AppUser u = user(UserRole.COORDINATOR, UserStatus.SUSPENDED);
    u.reactivate();
    assertThat(u.getStatus()).isEqualTo(UserStatus.ACTIVE);
    assertThat(u.getRole()).isEqualTo(UserRole.COORDINATOR);

    assertFails(user(UserRole.COORDINATOR, UserStatus.ACTIVE)::reactivate, ErrorCode.INVALID_USER_TRANSITION);
    assertFails(user(UserRole.COORDINATOR, UserStatus.PENDING)::reactivate, ErrorCode.INVALID_USER_TRANSITION);
  }
}
