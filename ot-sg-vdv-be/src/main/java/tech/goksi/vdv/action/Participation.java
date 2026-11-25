package tech.goksi.vdv.action;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

/**
 * Read-only history row: the activist was in team {@code teamNumber} of shift {@code shiftNumber} when the action was
 * finished. Rows are written only by {@link ParticipationRepository#insertForAction}.
 */
@Entity
@Table(name = "participation")
public class Participation {

  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  @Column(name = "activist_id", nullable = false, insertable = false, updatable = false)
  private long activistId;

  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "action_id", nullable = false, insertable = false, updatable = false)
  private Action action;

  @Column(name = "shift_id", nullable = false, insertable = false, updatable = false)
  private long shiftId;

  @Column(name = "shift_number", nullable = false, insertable = false, updatable = false)
  @JdbcTypeCode(SqlTypes.SMALLINT)
  private int shiftNumber;

  @Column(name = "team_number", nullable = false, insertable = false, updatable = false)
  private int teamNumber;

  protected Participation() {}

  public Long getId() {
    return id;
  }

  public long getActivistId() {
    return activistId;
  }

  public Action getAction() {
    return action;
  }

  public long getShiftId() {
    return shiftId;
  }

  public int getShiftNumber() {
    return shiftNumber;
  }

  public int getTeamNumber() {
    return teamNumber;
  }
}
