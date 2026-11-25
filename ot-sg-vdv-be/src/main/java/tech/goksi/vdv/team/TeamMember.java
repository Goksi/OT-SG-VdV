package tech.goksi.vdv.team;

import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OneToOne;
import jakarta.persistence.Table;
import tech.goksi.vdv.signup.ShiftSignup;

/** Puts a sign-up into a team; the sign-up is unique here, so an activist is in one team per shift. */
@Entity
@Table(name = "team_member")
public class TeamMember {

  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "team_id", nullable = false, updatable = false)
  private Team team;

  @OneToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "signup_id", nullable = false, updatable = false)
  private ShiftSignup signup;

  protected TeamMember() {}

  public Long getId() {
    return id;
  }

  public Team getTeam() {
    return team;
  }

  public ShiftSignup getSignup() {
    return signup;
  }
}
