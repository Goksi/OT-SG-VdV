package tech.goksi.vdv.signup;

/** One parsed line of a pasted list: {@code line} is the trimmed original, {@code value} has the list marker stripped. */
public record PasteLine(String line, Kind kind, String value) {

  public enum Kind {
    PHONE,
    NAME
  }
}
