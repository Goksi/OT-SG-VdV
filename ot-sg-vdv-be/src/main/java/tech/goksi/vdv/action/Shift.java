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

/** One of an action's one or two shifts; {@code nextTeamNumber} hands out team numbers (used from BE-11). */
@Entity
@Table(name = "shift")
public class Shift {

  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "action_id", nullable = false, updatable = false)
  private Action action;

  @Column(nullable = false, updatable = false)
  @JdbcTypeCode(SqlTypes.SMALLINT)
  private int number;

  @Column(name = "next_team_number", nullable = false)
  private int nextTeamNumber = 1;

  protected Shift() {}

  Shift(Action action, int number) {
    this.action = action;
    this.number = number;
  }

  public Long getId() {
    return id;
  }

  public Action getAction() {
    return action;
  }

  public int getNumber() {
    return number;
  }

  public int getNextTeamNumber() {
    return nextTeamNumber;
  }

  /** Hands out the next team number and advances the counter. */
  public int takeNextTeamNumber() {
    return nextTeamNumber++;
  }

  public void resetTeamNumbers() {
    nextTeamNumber = 1;
  }
}
