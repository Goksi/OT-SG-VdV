package tech.goksi.vdv.signup;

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
import tech.goksi.vdv.action.Shift;
import tech.goksi.vdv.activist.Activist;

/** An activist signed up to one shift; unique per (shift, activist). */
@Entity
@Table(name = "shift_signup")
public class ShiftSignup {

  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "shift_id", nullable = false, updatable = false)
  private Shift shift;

  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "activist_id", nullable = false, updatable = false)
  private Activist activist;

  @Column(name = "created_at", nullable = false, updatable = false)
  private Instant createdAt = Instant.now();

  protected ShiftSignup() {}

  public ShiftSignup(Shift shift, Activist activist) {
    this.shift = shift;
    this.activist = activist;
  }

  public Long getId() {
    return id;
  }

  public Shift getShift() {
    return shift;
  }

  public Activist getActivist() {
    return activist;
  }
}
