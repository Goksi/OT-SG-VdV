package tech.goksi.vdv.signup;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import org.junit.jupiter.api.Test;
import tech.goksi.vdv.signup.PasteLine.Kind;

class PasteLineParserTest {

  private final PasteLineParser parser = new PasteLineParser();

  @Test
  void numberedNameLosesMarker() {
    assertThat(parser.parse("1. Marko Marković"))
        .containsExactly(new PasteLine("1. Marko Marković", Kind.NAME, "Marko Marković"));
  }

  @Test
  void dashedPhone() {
    List<PasteLine> lines = parser.parse("- 064 123 4567");
    assertThat(lines).hasSize(1);
    assertThat(lines.get(0).kind()).isEqualTo(Kind.PHONE);
    assertThat(lines.get(0).value()).isEqualTo("064 123 4567");
  }

  @Test
  void bulletCyrillicName() {
    assertThat(parser.parse("• Ана")).containsExactly(new PasteLine("• Ана", Kind.NAME, "Ана"));
  }

  @Test
  void parenthesisAndAsteriskMarkers() {
    assertThat(parser.parse("2) Ana\n* Petar")).extracting(PasteLine::value).containsExactly("Ana", "Petar");
  }

  @Test
  void sevenDigitsIsName() {
    assertThat(parser.parse("064 12 34")).extracting(PasteLine::kind).containsExactly(Kind.NAME);
  }

  @Test
  void differentLetterlessNamesAreNotDeduplicated() {
    assertThat(parser.parse("064 12 34\n065 98 76")).extracting(PasteLine::value).containsExactly("064 12 34", "065 98 76");
    assertThat(parser.parse("064 12 34\n064 12 34")).hasSize(1);
  }

  @Test
  void lettersMakeItAName() {
    assertThat(parser.parse("Marko 0641234567")).extracting(PasteLine::kind).containsExactly(Kind.NAME);
  }

  @Test
  void blankLinesSkipped() {
    assertThat(parser.parse("\n  \r\nAna\n\n- \n")).extracting(PasteLine::value).containsExactly("Ana");
    assertThat(parser.parse(null)).isEmpty();
  }

  @Test
  void duplicatePhonesCollapse() {
    assertThat(parser.parse("0641234567\n064 123 4567"))
        .hasSize(1)
        .first()
        .extracting(PasteLine::line)
        .isEqualTo("0641234567");
  }

  @Test
  void duplicateNamesCollapseAfterNormalization() {
    assertThat(parser.parse("Marko\nmarko")).hasSize(1).first().extracting(PasteLine::value).isEqualTo("Marko");
    assertThat(parser.parse("Марко\nMarko")).hasSize(1);
  }

  @Test
  void phoneAndNameWithSameTextDoNotCollapse() {
    assertThat(parser.parse("0641234567\nMarko")).hasSize(2);
  }
}
