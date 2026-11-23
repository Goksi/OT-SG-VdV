package tech.goksi.vdv.user;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import tech.goksi.vdv.auth.GoogleIdentity;
import tech.goksi.vdv.support.IntegrationTest;

/** Bootstrap admin email in the test profile is {@code boot@example.com}. */
@IntegrationTest
class LoginServiceIT {

  @Autowired LoginService loginService;
  @Autowired AppUserRepository repository;

  @BeforeEach
  void clean() {
    repository.deleteAll();
  }

  @Test
  void newUserIsPendingCoordinator() {
    AppUser user = loginService.login(new GoogleIdentity("sub-1", "pera@example.com", "Pera Perić"));

    AppUser stored = repository.findById(user.getId()).orElseThrow();
    assertThat(stored.getStatus()).isEqualTo(UserStatus.PENDING);
    assertThat(stored.getRole()).isEqualTo(UserRole.COORDINATOR);
    assertThat(stored.getGoogleSubject()).isEqualTo("sub-1");
    assertThat(stored.getDisplayName()).isEqualTo("Pera Perić");
  }

  @Test
  void bootstrapEmailCreatesActiveAdmin() {
    AppUser user = loginService.login(new GoogleIdentity("sub-boot", "Boot@Example.com", "Boot"));

    assertThat(user.getStatus()).isEqualTo(UserStatus.ACTIVE);
    assertThat(user.getRole()).isEqualTo(UserRole.ADMINISTRATOR);
  }

  @Test
  void pendingBootstrapUserIsUpgradedOnLogin() {
    repository.save(new AppUser("sub-boot", "boot@example.com", "Boot", UserRole.COORDINATOR, UserStatus.PENDING));

    AppUser user = loginService.login(new GoogleIdentity("sub-boot", "boot@example.com", "Boot"));

    assertThat(user.getStatus()).isEqualTo(UserStatus.ACTIVE);
    assertThat(user.getRole()).isEqualTo(UserRole.ADMINISTRATOR);
  }

  @Test
  void suspendedBootstrapUserStaysSuspended() {
    repository.save(new AppUser("sub-boot", "boot@example.com", "Boot", UserRole.COORDINATOR, UserStatus.SUSPENDED));

    AppUser user = loginService.login(new GoogleIdentity("sub-boot", "boot@example.com", "Boot"));

    assertThat(user.getStatus()).isEqualTo(UserStatus.SUSPENDED);
    assertThat(user.getRole()).isEqualTo(UserRole.COORDINATOR);
  }

  @Test
  void activeBootstrapCoordinatorIsNotPromoted() {
    repository.save(new AppUser("sub-boot", "boot@example.com", "Boot", UserRole.COORDINATOR, UserStatus.ACTIVE));

    AppUser user = loginService.login(new GoogleIdentity("sub-boot", "boot@example.com", "Boot"));

    assertThat(user.getRole()).isEqualTo(UserRole.COORDINATOR);
  }

  @Test
  void existingUserMatchedBySubjectUpdatesEmailAndName() {
    AppUser existing =
        repository.save(new AppUser("sub-1", "old@example.com", "Old", UserRole.COORDINATOR, UserStatus.ACTIVE));

    AppUser user = loginService.login(new GoogleIdentity("sub-1", "new@example.com", "New Name"));

    assertThat(user.getId()).isEqualTo(existing.getId());
    AppUser stored = repository.findById(existing.getId()).orElseThrow();
    assertThat(stored.getEmail()).isEqualTo("new@example.com");
    assertThat(stored.getDisplayName()).isEqualTo("New Name");
    assertThat(stored.getStatus()).isEqualTo(UserStatus.ACTIVE);
    assertThat(repository.count()).isEqualTo(1);
  }

  /** D33: a recreated Google account with the same email takes over the row; role and status are kept. */
  @Test
  void existingUserMatchedByEmailIsRelinkedToNewSubject() {
    AppUser existing =
        repository.save(new AppUser("sub-old", "mika@example.com", "Mika", UserRole.ADMINISTRATOR, UserStatus.ACTIVE));

    AppUser user = loginService.login(new GoogleIdentity("sub-new", "MIKA@example.com", "Mika"));

    assertThat(user.getId()).isEqualTo(existing.getId());
    AppUser stored = repository.findById(existing.getId()).orElseThrow();
    assertThat(stored.getGoogleSubject()).isEqualTo("sub-new");
    assertThat(stored.getRole()).isEqualTo(UserRole.ADMINISTRATOR);
    assertThat(stored.getStatus()).isEqualTo(UserStatus.ACTIVE);
    assertThat(repository.count()).isEqualTo(1);
  }

  /** Review finding: a Google email change onto an address another row holds must not break sign-in (500). */
  @Test
  void emailChangeToAddressHeldByAnotherUserKeepsOldEmail() {
    AppUser a = repository.save(new AppUser("sub-a", "a@example.com", "A", UserRole.COORDINATOR, UserStatus.ACTIVE));
    repository.save(new AppUser("sub-b", "b@example.com", "B", UserRole.COORDINATOR, UserStatus.ACTIVE));

    AppUser user = loginService.login(new GoogleIdentity("sub-a", "B@example.com", "A New"));

    assertThat(user.getId()).isEqualTo(a.getId());
    AppUser stored = repository.findById(a.getId()).orElseThrow();
    assertThat(stored.getEmail()).isEqualTo("a@example.com");
    assertThat(stored.getDisplayName()).isEqualTo("A New");
  }

  /** D34: no name claim → email local part. */
  @Test
  void missingNameUsesEmailLocalPart() {
    AppUser user = loginService.login(new GoogleIdentity("sub-2", "zika.zikic@example.com", null));
    assertThat(user.getDisplayName()).isEqualTo("zika.zikic");

    AppUser blank = loginService.login(new GoogleIdentity("sub-3", "laza@example.com", "  "));
    assertThat(blank.getDisplayName()).isEqualTo("laza");
  }
}
