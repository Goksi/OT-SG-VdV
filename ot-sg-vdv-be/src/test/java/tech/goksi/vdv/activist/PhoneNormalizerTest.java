package tech.goksi.vdv.activist;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.NullSource;
import org.junit.jupiter.params.provider.ValueSource;

class PhoneNormalizerTest {

  private final PhoneNormalizer normalizer = new PhoneNormalizer();

  @ParameterizedTest
  @ValueSource(
      strings = {
        "0641234567",
        "064 123 4567",
        "064/123-45-67",
        "(064) 1234567",
        "+381 64 123 4567",
        "+381641234567",
        "00381641234567",
        "381641234567"
      })
  void normalizesSerbianMobile(String raw) {
    assertThat(normalizer.normalize(raw)).contains("+381641234567");
  }

  @Test
  void normalizesLandline() {
    assertThat(normalizer.normalize("011 3234567")).contains("+381113234567");
  }

  @Test
  void acceptsForeign() {
    assertThat(normalizer.normalize("+387 61 123 456")).contains("+38761123456");
    assertThat(normalizer.normalize("+49 1512 3456789")).contains("+4915123456789");
  }

  @ParameterizedTest
  @NullSource
  @ValueSource(strings = {"", "   ", "123", "064", "abc", "+381 1", "0641234567890123"})
  void rejects(String raw) {
    assertThat(normalizer.normalize(raw)).isEmpty();
  }
}
