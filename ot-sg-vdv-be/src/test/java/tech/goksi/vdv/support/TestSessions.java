package tech.goksi.vdv.support;

import jakarta.servlet.http.Cookie;
import java.util.UUID;
import org.springframework.stereotype.Component;
import tech.goksi.vdv.auth.SessionCookies;
import tech.goksi.vdv.auth.SessionTokenService;
import tech.goksi.vdv.user.AppUser;
import tech.goksi.vdv.user.AppUserRepository;
import tech.goksi.vdv.user.UserRole;
import tech.goksi.vdv.user.UserStatus;

/** Persists users in a given state and builds the {@code vdv_session} cookie that signs them in. */
@Component
public class TestSessions {

  private final AppUserRepository repository;
  private final SessionTokenService tokens;

  public TestSessions(AppUserRepository repository, SessionTokenService tokens) {
    this.repository = repository;
    this.tokens = tokens;
  }

  public Cookie cookieFor(AppUser user) {
    return new Cookie(SessionCookies.NAME, tokens.issue(user.getId()));
  }

  public AppUser user(UserRole role, UserStatus status) {
    String id = UUID.randomUUID().toString();
    return repository.save(new AppUser("sub-" + id, id + "@example.com", "User " + id.substring(0, 8), role, status));
  }

  public AppUser activeCoordinator() {
    return user(UserRole.COORDINATOR, UserStatus.ACTIVE);
  }

  public AppUser activeAdmin() {
    return user(UserRole.ADMINISTRATOR, UserStatus.ACTIVE);
  }

  public AppUser pending() {
    return user(UserRole.COORDINATOR, UserStatus.PENDING);
  }

  public AppUser suspended() {
    return user(UserRole.COORDINATOR, UserStatus.SUSPENDED);
  }
}
