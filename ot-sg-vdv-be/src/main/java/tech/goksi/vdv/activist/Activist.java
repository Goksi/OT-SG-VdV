package tech.goksi.vdv.activist;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import java.time.Instant;
import tech.goksi.vdv.common.text.NameNormalizer;

/**
 * A campaign volunteer. Never hard-deleted: {@link #softDelete()} hides it from lists and pickers while historical
 * actions keep referencing it. {@code actionCount} changes only when an action is finished.
 */
@Entity
@Table(name = "activist")
public class Activist {

  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  @Column(name = "first_name", nullable = false)
  private String firstName;

  @Column(name = "last_name", nullable = false)
  private String lastName;

  private String email;

  @Column(nullable = false)
  private String phone;

  @Column(name = "training_completed", nullable = false)
  private boolean trainingCompleted;

  @Column(name = "accreditation_made", nullable = false)
  private boolean accreditationMade;

  @Column(name = "accreditation_given", nullable = false)
  private boolean accreditationGiven;

  @Column(name = "whatsapp_joined", nullable = false)
  private boolean whatsappJoined;

  @Enumerated(EnumType.STRING)
  @Column(nullable = false)
  private ActivistType type;

  @Column(name = "faculty_or_profession")
  private String facultyOrProfession;

  @Enumerated(EnumType.STRING)
  @Column(nullable = false)
  private Gender gender;

  @Column(name = "action_count", nullable = false, insertable = false, updatable = false)
  private int actionCount;

  @Column(name = "search_first_name", nullable = false)
  private String searchFirstName;

  @Column(name = "search_last_name", nullable = false)
  private String searchLastName;

  @Column(name = "deleted_at")
  private Instant deletedAt;

  @Column(name = "created_at", nullable = false, updatable = false)
  private Instant createdAt = Instant.now();

  @Column(name = "updated_at", nullable = false)
  private Instant updatedAt = Instant.now();

  protected Activist() {}

  public Activist(ActivistData data) {
    apply(data);
  }

  /** Replaces every editable field; {@code actionCount} is not editable (D12). */
  public void apply(ActivistData data) {
    this.firstName = data.firstName();
    this.lastName = data.lastName();
    this.email = data.email();
    this.phone = data.phone();
    this.trainingCompleted = data.trainingCompleted();
    this.accreditationMade = data.accreditationMade();
    this.accreditationGiven = data.accreditationGiven();
    this.whatsappJoined = data.whatsappJoined();
    this.type = data.type();
    this.facultyOrProfession = data.facultyOrProfession();
    this.gender = data.gender();
  }

  public void softDelete() {
    if (deletedAt == null) {
      deletedAt = Instant.now();
    }
  }

  @PrePersist
  @PreUpdate
  void beforeSave() {
    searchFirstName = NameNormalizer.normalize(firstName);
    searchLastName = NameNormalizer.normalize(lastName);
    updatedAt = Instant.now();
  }

  public boolean isDeleted() {
    return deletedAt != null;
  }

  public Long getId() {
    return id;
  }

  public String getFirstName() {
    return firstName;
  }

  public String getLastName() {
    return lastName;
  }

  public String getEmail() {
    return email;
  }

  public String getPhone() {
    return phone;
  }

  public boolean isTrainingCompleted() {
    return trainingCompleted;
  }

  public boolean isAccreditationMade() {
    return accreditationMade;
  }

  public boolean isAccreditationGiven() {
    return accreditationGiven;
  }

  public boolean isWhatsappJoined() {
    return whatsappJoined;
  }

  public ActivistType getType() {
    return type;
  }

  public String getFacultyOrProfession() {
    return facultyOrProfession;
  }

  public Gender getGender() {
    return gender;
  }

  public int getActionCount() {
    return actionCount;
  }

  public String getSearchFirstName() {
    return searchFirstName;
  }

  public String getSearchLastName() {
    return searchLastName;
  }

  public Instant getDeletedAt() {
    return deletedAt;
  }
}
