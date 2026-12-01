package tech.goksi.vdv.activist.order;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;

/** One activist in the single shared draft of accreditations to order. Rows are inserted via the repository. */
@Entity
@Table(name = "accreditation_order_draft")
public class AccreditationDraft {

  @Id
  @Column(name = "activist_id")
  private Long activistId;

  @Column(name = "added_at", nullable = false)
  private Instant addedAt;

  protected AccreditationDraft() {}

  public Long getActivistId() {
    return activistId;
  }

  public Instant getAddedAt() {
    return addedAt;
  }
}
