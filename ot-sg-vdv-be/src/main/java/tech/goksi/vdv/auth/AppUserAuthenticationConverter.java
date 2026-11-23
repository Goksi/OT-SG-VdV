package tech.goksi.vdv.auth;

import java.util.List;
import org.springframework.core.convert.converter.Converter;
import org.springframework.security.authentication.AbstractAuthenticationToken;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.server.resource.InvalidBearerTokenException;
import tech.goksi.vdv.user.AppUser;
import tech.goksi.vdv.user.AppUserRepository;
import tech.goksi.vdv.user.UserRole;
import tech.goksi.vdv.user.UserStatus;

/**
 * Turns a valid session JWT into the current user, reloaded from the DB on every request so suspension takes effect
 * immediately (D4). PENDING users get no role; ACTIVE coordinators ROLE_COORDINATOR; ACTIVE administrators both roles.
 *
 * <p>Built by {@code SecurityConfig}, not a bean: a {@code Converter} bean would be picked up by MVC's conversion
 * service and by {@code @WebMvcTest} slices.
 */
public class AppUserAuthenticationConverter implements Converter<Jwt, AbstractAuthenticationToken> {

  static final String ROLE_COORDINATOR = "ROLE_COORDINATOR";
  static final String ROLE_ADMINISTRATOR = "ROLE_ADMINISTRATOR";

  private final AppUserRepository repository;

  public AppUserAuthenticationConverter(AppUserRepository repository) {
    this.repository = repository;
  }

  @Override
  public AbstractAuthenticationToken convert(Jwt jwt) {
    long userId;
    try {
      userId = Long.parseLong(jwt.getSubject());
    } catch (NumberFormatException | NullPointerException e) {
      throw new InvalidBearerTokenException("Bad subject");
    }
    AppUser user = repository.findById(userId).orElseThrow(() -> new InvalidBearerTokenException("Unknown user"));
    if (user.getStatus() == UserStatus.SUSPENDED) {
      throw new AccountSuspendedException();
    }
    return new AppUserAuthentication(
        new AppUserPrincipal(user.getId(), user.getRole(), user.getStatus()), authorities(user));
  }

  private static List<GrantedAuthority> authorities(AppUser user) {
    if (user.getStatus() != UserStatus.ACTIVE) {
      return List.of();
    }
    if (user.getRole() == UserRole.ADMINISTRATOR) {
      return List.of(new SimpleGrantedAuthority(ROLE_COORDINATOR), new SimpleGrantedAuthority(ROLE_ADMINISTRATOR));
    }
    return List.of(new SimpleGrantedAuthority(ROLE_COORDINATOR));
  }

  static final class AppUserAuthentication extends AbstractAuthenticationToken {

    private final AppUserPrincipal principal;

    AppUserAuthentication(AppUserPrincipal principal, List<GrantedAuthority> authorities) {
      super(authorities);
      this.principal = principal;
      setAuthenticated(true);
    }

    @Override
    public Object getCredentials() {
      return "";
    }

    @Override
    public AppUserPrincipal getPrincipal() {
      return principal;
    }

    @Override
    public String getName() {
      return Long.toString(principal.id());
    }
  }
}
