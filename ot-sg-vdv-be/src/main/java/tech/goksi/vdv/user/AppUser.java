package tech.goksi.vdv.user;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import java.time.Instant;
import tech.goksi.vdv.common.error.ApiException;
import tech.goksi.vdv.common.error.ErrorCode;

/** A person who signed in with Google. State changes go only through the transition methods. */
@Entity
@Table(name = "app_user")
public class AppUser {

  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  @Column(name = "google_subject", nullable = false, unique = true)
  private String googleSubject;

  @Column(nullable = false)
  private String email;

  @Column(name = "display_name", nullable = false)
  private String displayName;

  @Enumerated(EnumType.STRING)
  @Column(nullable = false)
  private UserRole role;

  @Enumerated(EnumType.STRING)
  @Column(nullable = false)
  private UserStatus status;

  @Column(name = "created_at", nullable = false, updatable = false)
  private Instant createdAt = Instant.now();

  @Column(name = "updated_at", nullable = false)
  private Instant updatedAt = Instant.now();

  protected AppUser() {}

  public AppUser(String googleSubject, String email, String displayName, UserRole role, UserStatus status) {
    this.googleSubject = googleSubject;
    this.email = email;
    this.displayName = displayName;
    this.role = role;
    this.status = status;
  }

  @PreUpdate
  void touch() {
    updatedAt = Instant.now();
  }

  /** Refreshes the Google profile data on every sign-in (D33: the subject may change for a recreated account). */
  void updateIdentity(String googleSubject, String email, String displayName) {
    this.googleSubject = googleSubject;
    this.email = email;
    this.displayName = displayName;
  }

  /** D7: a PENDING bootstrap user becomes an active administrator; any other state is left alone. */
  void upgradeToBootstrapAdmin() {
    if (status == UserStatus.PENDING) {
      status = UserStatus.ACTIVE;
      role = UserRole.ADMINISTRATOR;
    }
  }

  public void approve() {
    require(status == UserStatus.PENDING);
    status = UserStatus.ACTIVE;
    role = UserRole.COORDINATOR;
  }

  /** D6: rejecting keeps the row as SUSPENDED so it can be reactivated later. */
  public void reject() {
    require(status == UserStatus.PENDING);
    status = UserStatus.SUSPENDED;
  }

  public void promote() {
    require(status == UserStatus.ACTIVE && role == UserRole.COORDINATOR);
    role = UserRole.ADMINISTRATOR;
  }

  public void suspend() {
    if (role == UserRole.ADMINISTRATOR) {
      throw new ApiException(ErrorCode.CANNOT_SUSPEND_ADMIN);
    }
    require(status == UserStatus.ACTIVE);
    status = UserStatus.SUSPENDED;
  }

  public void reactivate() {
    require(status == UserStatus.SUSPENDED);
    status = UserStatus.ACTIVE;
  }

  private static void require(boolean allowed) {
    if (!allowed) {
      throw new ApiException(ErrorCode.INVALID_USER_TRANSITION);
    }
  }

  public Long getId() {
    return id;
  }

  public String getGoogleSubject() {
    return googleSubject;
  }

  public String getEmail() {
    return email;
  }

  public String getDisplayName() {
    return displayName;
  }

  public UserRole getRole() {
    return role;
  }

  public UserStatus getStatus() {
    return status;
  }

  public Instant getCreatedAt() {
    return createdAt;
  }
}
