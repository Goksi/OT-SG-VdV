package tech.goksi.vdv.common.text;

import java.text.Normalizer;
import java.util.Locale;
import java.util.Map;
import java.util.regex.Pattern;

/**
 * Folds a name to a script- and diacritic-insensitive search key: Serbian Cyrillic is transliterated to Latin,
 * diacritics are dropped ({@code Ђорђевић} and {@code Đorđević} both become {@code djordjevic}), anything that is not a
 * letter becomes a single space.
 */
public final class NameNormalizer {

  private static final Map<Character, String> TRANSLITERATION =
      Map.ofEntries(
          Map.entry('а', "a"), Map.entry('б', "b"), Map.entry('в', "v"), Map.entry('г', "g"),
          Map.entry('д', "d"), Map.entry('ђ', "dj"), Map.entry('е', "e"), Map.entry('ж', "z"),
          Map.entry('з', "z"), Map.entry('и', "i"), Map.entry('ј', "j"), Map.entry('к', "k"),
          Map.entry('л', "l"), Map.entry('љ', "lj"), Map.entry('м', "m"), Map.entry('н', "n"),
          Map.entry('њ', "nj"), Map.entry('о', "o"), Map.entry('п', "p"), Map.entry('р', "r"),
          Map.entry('с', "s"), Map.entry('т', "t"), Map.entry('ћ', "c"), Map.entry('у', "u"),
          Map.entry('ф', "f"), Map.entry('х', "h"), Map.entry('ц', "c"), Map.entry('ч', "c"),
          Map.entry('џ', "dz"), Map.entry('ш', "s"),
          // đ has no decomposition, so NFD below would leave it alone.
          Map.entry('đ', "dj"));

  private static final Pattern COMBINING_MARKS = Pattern.compile("\\p{M}+");
  private static final Pattern NON_LETTERS = Pattern.compile("[^\\p{L}]+");

  private NameNormalizer() {}

  public static String normalize(String value) {
    if (value == null) {
      return "";
    }
    String lower = value.toLowerCase(Locale.ROOT);
    StringBuilder latin = new StringBuilder(lower.length());
    for (int i = 0; i < lower.length(); i++) {
      char c = lower.charAt(i);
      String mapped = TRANSLITERATION.get(c);
      if (mapped != null) {
        latin.append(mapped);
      } else {
        latin.append(c);
      }
    }
    String stripped = COMBINING_MARKS.matcher(Normalizer.normalize(latin, Normalizer.Form.NFD)).replaceAll("");
    return NON_LETTERS.matcher(stripped).replaceAll(" ").strip();
  }
}
