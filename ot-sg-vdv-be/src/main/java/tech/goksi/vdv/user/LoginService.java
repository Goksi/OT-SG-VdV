package tech.goksi.vdv.user;

import java.util.Locale;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tech.goksi.vdv.auth.GoogleIdentity;
import tech.goksi.vdv.config.AppProperties;

/** Finds or creates the user behind a verified Google identity and applies the bootstrap-admin rule (§C3, D7). */
@Service
public class LoginService {

  private final AppUserRepository repository;
  private final String bootstrapAdminEmail;

  public LoginService(AppUserRepository repository, AppProperties properties) {
    this.repository = repository;
    String bootstrap = properties.bootstrapAdminEmail();
    this.bootstrapAdminEmail = bootstrap == null ? "" : bootstrap.trim().toLowerCase(Locale.ROOT);
  }

  @Transactional
  public AppUser login(GoogleIdentity identity) {
    String displayName = displayName(identity);
    AppUser user =
        repository
            .findByGoogleSubject(identity.subject())
            .or(() -> repository.findByEmailIgnoreCase(identity.email()))
            .orElse(null);

    if (user == null) {
      user = new AppUser(identity.subject(), identity.email(), displayName, UserRole.COORDINATOR, UserStatus.PENDING);
    } else {
      user.updateIdentity(identity.subject(), emailFor(user, identity.email()), displayName);
    }
    if (isBootstrap(identity.email())) {
      user.upgradeToBootstrapAdmin();
    }
    return repository.save(user);
  }

  /** Takes the new Google email unless another user row already holds it (unique index); then keeps the old one. */
  private String emailFor(AppUser user, String newEmail) {
    boolean takenByOther =
        repository.findByEmailIgnoreCase(newEmail).filter(other -> !other.getId().equals(user.getId())).isPresent();
    return takenByOther ? user.getEmail() : newEmail;
  }

  private boolean isBootstrap(String email) {
    return !bootstrapAdminEmail.isEmpty() && email != null && bootstrapAdminEmail.equals(email.trim().toLowerCase(Locale.ROOT));
  }

  /** D34: Google may omit {@code name}; fall back to the email's local part. */
  private static String displayName(GoogleIdentity identity) {
    if (identity.name() != null && !identity.name().isBlank()) {
      return identity.name().trim();
    }
    String email = identity.email() == null ? "" : identity.email();
    int at = email.indexOf('@');
    return at > 0 ? email.substring(0, at) : email;
  }
}
