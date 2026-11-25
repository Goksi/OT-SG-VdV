package tech.goksi.vdv.team;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import tech.goksi.vdv.action.Shift;

/** A team within one shift; the number is unique per shift and labels are a frontend concern (D22). */
@Entity
@Table(name = "team")
public class Team {

  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "shift_id", nullable = false, updatable = false)
  private Shift shift;

  @Column(nullable = false, updatable = false)
  private int number;

  @Column(name = "material_given", nullable = false)
  private boolean materialGiven;

  @Column(name = "building_tag_given", nullable = false)
  private boolean buildingTagGiven;

  protected Team() {}

  public Team(Shift shift, int number) {
    this.shift = shift;
    this.number = number;
  }

  /** Applies only the provided flags. */
  public void updateFlags(Boolean materialGiven, Boolean buildingTagGiven) {
    if (materialGiven != null) {
      this.materialGiven = materialGiven;
    }
    if (buildingTagGiven != null) {
      this.buildingTagGiven = buildingTagGiven;
    }
  }

  public Long getId() {
    return id;
  }

  public Shift getShift() {
    return shift;
  }

  public int getNumber() {
    return number;
  }

  public boolean isMaterialGiven() {
    return materialGiven;
  }

  public boolean isBuildingTagGiven() {
    return buildingTagGiven;
  }
}
