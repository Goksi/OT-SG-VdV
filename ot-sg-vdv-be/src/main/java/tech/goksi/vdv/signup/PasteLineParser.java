package tech.goksi.vdv.signup;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.regex.Pattern;
import org.springframework.stereotype.Component;
import tech.goksi.vdv.common.text.NameNormalizer;
import tech.goksi.vdv.signup.PasteLine.Kind;

/**
 * Splits pasted WhatsApp text into phone and name lines (B3.3). A leading list marker ({@code 1.}, {@code 2)},
 * {@code -}, {@code –}, {@code •}, {@code *}) is stripped; a line without letters and with at least 8 digits is a phone,
 * everything else a name. Repeated phones (same digits) and names (same normalized form) keep only the first line.
 */
@Component
public class PasteLineParser {

  private static final Pattern LIST_MARKER = Pattern.compile("^(\\d{1,3}[.)]|[-–•*])(\\s+|$)");
  private static final int MIN_PHONE_DIGITS = 8;

  public List<PasteLine> parse(String text) {
    List<PasteLine> result = new ArrayList<>();
    if (text == null) {
      return result;
    }
    Set<String> seen = new HashSet<>();
    for (String raw : text.split("\\R")) {
      String line = raw.strip();
      String value = LIST_MARKER.matcher(line).replaceFirst("").strip();
      if (value.isEmpty()) {
        continue;
      }
      Kind kind = isPhone(value) ? Kind.PHONE : Kind.NAME;
      String key = kind == Kind.PHONE ? "P" + value.replaceAll("\\D", "") : nameKey(value);
      if (seen.add(key)) {
        result.add(new PasteLine(line, kind, value));
      }
    }
    return result;
  }

  /** Names dedupe on their normalized form; a name without letters normalizes to "" and keys on its raw value. */
  private static String nameKey(String value) {
    String normalized = NameNormalizer.normalize(value);
    return normalized.isEmpty() ? "R" + value : "N" + normalized;
  }

  private static boolean isPhone(String value) {
    boolean hasLetter = value.codePoints().anyMatch(Character::isLetter);
    return !hasLetter && value.chars().filter(Character::isDigit).count() >= MIN_PHONE_DIGITS;
  }
}
