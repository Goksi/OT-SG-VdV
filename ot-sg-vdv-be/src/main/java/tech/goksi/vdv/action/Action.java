package tech.goksi.vdv.action;

import jakarta.persistence.CascadeType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.OneToMany;
import jakarta.persistence.OrderBy;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

/** A door-to-door action with one or two shifts. Once FINISHED it is read-only (see {@link ActionGuard}). */
@Entity
@Table(name = "action")
public class Action {

  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  @Column(nullable = false)
  private String name;

  @Column(name = "action_date", nullable = false)
  private LocalDate date;

  @Column(nullable = false)
  private String location;

  @Enumerated(EnumType.STRING)
  @Column(nullable = false)
  private ActionStatus status = ActionStatus.ACTIVE;

  @Column(name = "finished_at")
  private Instant finishedAt;

  @Column(name = "created_at", nullable = false, updatable = false)
  private Instant createdAt = Instant.now();

  @Column(name = "updated_at", nullable = false)
  private Instant updatedAt = Instant.now();

  @OneToMany(mappedBy = "action", cascade = CascadeType.ALL, orphanRemoval = true)
  @OrderBy("number")
  private List<Shift> shifts = new ArrayList<>();

  protected Action() {}

  public Action(String name, LocalDate date, String location, int shiftCount) {
    edit(name, date, location, shiftCount);
  }

  /** Replaces the editable fields; growing adds shift 2, shrinking drops it (with its sign-ups and teams, D14). */
  public void edit(String name, LocalDate date, String location, int shiftCount) {
    this.name = name;
    this.date = date;
    this.location = location;
    while (shifts.size() < shiftCount) {
      shifts.add(new Shift(this, shifts.size() + 1));
    }
    while (shifts.size() > shiftCount) {
      shifts.remove(shifts.size() - 1);
    }
  }

  /** Marks the action FINISHED; status and {@code finished_at} are tied by a DB CHECK, so they change together. */
  public void markFinished(Instant at) {
    this.status = ActionStatus.FINISHED;
    this.finishedAt = at;
  }

  public boolean isFinished() {
    return status == ActionStatus.FINISHED;
  }

  @PreUpdate
  void beforeUpdate() {
    updatedAt = Instant.now();
  }

  public Long getId() {
    return id;
  }

  public String getName() {
    return name;
  }

  public LocalDate getDate() {
    return date;
  }

  public String getLocation() {
    return location;
  }

  public ActionStatus getStatus() {
    return status;
  }

  public Instant getFinishedAt() {
    return finishedAt;
  }

  /** Shifts ordered by number. */
  public List<Shift> getShifts() {
    return shifts;
  }
}
