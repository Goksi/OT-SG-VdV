package tech.goksi.vdv.activist.export;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.time.Instant;
import tech.goksi.vdv.user.AppUser;

/** One attempt to export activists. The user is null once that user has been deleted. */
@Entity
@Table(name = "activist_export_log")
public class ActivistExportLog {

  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  @ManyToOne(fetch = FetchType.LAZY, optional = true)
  @JoinColumn(name = "user_id")
  private AppUser user;

  @Column(name = "only_with_actions", nullable = false)
  private boolean onlyWithActions;

  @Column(nullable = false)
  private boolean succeeded;

  @Column(name = "exported_at", nullable = false)
  private Instant exportedAt;

  protected ActivistExportLog() {}

  public ActivistExportLog(AppUser user, boolean onlyWithActions, boolean succeeded, Instant exportedAt) {
    this.user = user;
    this.onlyWithActions = onlyWithActions;
    this.succeeded = succeeded;
    this.exportedAt = exportedAt;
  }

  public Long getId() {
    return id;
  }

  public AppUser getUser() {
    return user;
  }

  public boolean isOnlyWithActions() {
    return onlyWithActions;
  }

  public boolean isSucceeded() {
    return succeeded;
  }

  public Instant getExportedAt() {
    return exportedAt;
  }
}
