package tech.goksi.vdv.user;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import java.time.Duration;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import tech.goksi.vdv.auth.GoogleIdentity;
import tech.goksi.vdv.config.AppProperties;

class LoginServiceTest {

  private final AppUserRepository repository = mock(AppUserRepository.class);

  private LoginService service(String bootstrapEmail) {
    when(repository.findByGoogleSubject(any())).thenReturn(Optional.empty());
    when(repository.findByEmailIgnoreCase(any())).thenReturn(Optional.empty());
    when(repository.save(any())).thenAnswer(inv -> inv.getArgument(0));
    AppProperties props =
        new AppProperties(
            new AppProperties.Google("client"),
            bootstrapEmail,
            new AppProperties.Jwt("x".repeat(48)),
            new AppProperties.Session(true, Duration.ofDays(7)));
    return new LoginService(repository, props);
  }

  @Test
  void blankBootstrapEmailNeverMatches() {
    AppUser user = service("").login(new GoogleIdentity("s1", "", "No Email"));
    assertThat(user.getStatus()).isEqualTo(UserStatus.PENDING);
    assertThat(user.getRole()).isEqualTo(UserRole.COORDINATOR);
  }

  @Test
  void nullBootstrapEmailNeverMatches() {
    AppUser user = service(null).login(new GoogleIdentity("s1", "someone@example.com", "Someone"));
    assertThat(user.getStatus()).isEqualTo(UserStatus.PENDING);
  }
}
