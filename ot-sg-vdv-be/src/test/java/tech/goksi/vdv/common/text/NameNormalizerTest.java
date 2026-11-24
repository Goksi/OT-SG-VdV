package tech.goksi.vdv.common.text;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class NameNormalizerTest {

  @Test
  void cyrillicAndLatinDiacriticsMeet() {
    assertThat(NameNormalizer.normalize("Ђорђевић")).isEqualTo("djordjevic");
    assertThat(NameNormalizer.normalize("Đorđević")).isEqualTo("djordjevic");
  }

  @Test
  void lowercasesAndCollapsesSpaces() {
    assertThat(NameNormalizer.normalize("  Marko   MARKOVIĆ ")).isEqualTo("marko markovic");
  }

  @Test
  void digraphs() {
    assertThat(NameNormalizer.normalize("Љубица Његош")).isEqualTo("ljubica njegos");
    assertThat(NameNormalizer.normalize("Џоновић")).isEqualTo("dzonovic");
  }

  @Test
  void nonLettersBecomeSpaces() {
    assertThat(NameNormalizer.normalize("Ana-Marija")).isEqualTo("ana marija");
  }

  @Test
  void nullIsEmpty() {
    assertThat(NameNormalizer.normalize(null)).isEmpty();
  }
}
