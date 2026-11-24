package tech.goksi.vdv.activist;

import com.google.i18n.phonenumbers.NumberParseException;
import com.google.i18n.phonenumbers.PhoneNumberUtil;
import com.google.i18n.phonenumbers.PhoneNumberUtil.PhoneNumberFormat;
import com.google.i18n.phonenumbers.Phonenumber.PhoneNumber;
import java.util.Optional;
import org.springframework.stereotype.Component;

/**
 * Turns a phone typed any common way ({@code 064/123-45-67}, {@code 00381…}, {@code 381…}) into E.164. Serbia is the
 * default region; valid foreign numbers are accepted too (D10). Invalid input yields an empty result.
 */
@Component
public class PhoneNormalizer {

  private static final String DEFAULT_REGION = "RS";

  private final PhoneNumberUtil util = PhoneNumberUtil.getInstance();

  public Optional<String> normalize(String raw) {
    if (raw == null || raw.isBlank()) {
      return Optional.empty();
    }
    String trimmed = raw.strip();
    String digits = trimmed.replaceAll("\\D", "");
    if (digits.isEmpty()) {
      return Optional.empty();
    }
    String candidate;
    if (trimmed.startsWith("+")) {
      candidate = "+" + digits;
    } else if (digits.startsWith("00")) {
      candidate = "+" + digits.substring(2);
    } else if (digits.startsWith("381") && digits.length() >= 11) {
      candidate = "+" + digits;
    } else {
      candidate = digits;
    }
    try {
      PhoneNumber number = util.parse(candidate, DEFAULT_REGION);
      if (!util.isValidNumber(number)) {
        return Optional.empty();
      }
      return Optional.of(util.format(number, PhoneNumberFormat.E164));
    } catch (NumberParseException e) {
      return Optional.empty();
    }
  }
}
