package tech.goksi.vdv.signup.dto;

import java.util.List;
import tech.goksi.vdv.activist.dto.ActivistRef;

/** Result of matching a pasted list against the activists; nothing is written (§C4.1). Inapplicable fields are null. */
public record ImportPreview(List<Matched> matched, List<Ambiguous> ambiguous, List<NotFound> notFound) {

  public record Matched(String line, ActivistRef activist, boolean alreadySignedUp) {}

  public record Candidate(ActivistRef activist, boolean alreadySignedUp) {}

  public record Ambiguous(String line, List<Candidate> candidates) {}

  public enum Kind {
    PHONE,
    NAME
  }

  public record NotFound(String line, Kind kind, String phone, String firstName, String lastName) {}
}
