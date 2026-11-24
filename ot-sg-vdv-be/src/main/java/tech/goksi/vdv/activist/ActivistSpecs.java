package tech.goksi.vdv.activist;

import jakarta.persistence.criteria.Expression;
import jakarta.persistence.criteria.Predicate;
import java.util.ArrayList;
import java.util.List;
import org.springframework.data.jpa.domain.Specification;
import tech.goksi.vdv.activist.dto.ActivistFilter;
import tech.goksi.vdv.common.text.NameNormalizer;

/**
 * Criteria for the activist list. Search: every token of the normalized query is contained in a different word of
 * "first last", in any order (any script, no diacritics; {@code marko mar} finds Marko Marković, not Marko Petrović), or — when the query has at least 3 digits — the E.164 phone matches {@link #phonePattern} ({@code 064123} finds
 * {@code +381641234567}).
 */
final class ActivistSpecs {

  private static final int MIN_PHONE_DIGITS = 3;
  private static final int MAX_ORDERED_TOKENS = 4;
  private static final String SERBIA_PREFIX = "+381";

  private ActivistSpecs() {}

  static Specification<Activist> matching(ActivistFilter f) {
    return (root, query, cb) -> {
      List<Predicate> and = new ArrayList<>();
      and.add(cb.isNull(root.get("deletedAt")));
      if (f.type() != null) {
        and.add(cb.equal(root.get("type"), f.type()));
      }
      if (f.gender() != null) {
        and.add(cb.equal(root.get("gender"), f.gender()));
      }
      flag(and, cb, root.get("trainingCompleted"), f.trainingCompleted());
      flag(and, cb, root.get("accreditationMade"), f.accreditationMade());
      flag(and, cb, root.get("accreditationGiven"), f.accreditationGiven());
      flag(and, cb, root.get("whatsappJoined"), f.whatsappJoined());

      if (f.q() != null && !f.q().isBlank()) {
        List<Predicate> or = new ArrayList<>();
        String normalized = NameNormalizer.normalize(f.q());
        if (!normalized.isEmpty()) {
          Expression<String> fullName =
              cb.concat(cb.concat(root.get("searchFirstName"), " "), root.get("searchLastName"));
          List<String> tokens = List.of(normalized.split(" "));
          if (tokens.size() > MAX_ORDERED_TOKENS) {
            // Too many orderings to enumerate: fall back to "every token somewhere in the name".
            or.add(cb.and(tokens.stream().map(t -> cb.like(fullName, "%" + t + "%")).toArray(Predicate[]::new)));
          } else {
            List<Predicate> orderings = new ArrayList<>();
            for (List<String> ordering : permutations(tokens)) {
              // Tokens never contain spaces, so "%a% %b%" puts a and b in different words, a's word first.
              orderings.add(cb.like(fullName, "%" + String.join("% %", ordering) + "%"));
            }
            or.add(cb.or(orderings.toArray(Predicate[]::new)));
          }
        }
        String digits = f.q().replaceAll("\\D", "");
        if (digits.length() >= MIN_PHONE_DIGITS) {
          or.add(cb.like(root.get("phone"), phonePattern(digits)));
        }
        and.add(or.isEmpty() ? cb.disjunction() : cb.or(or.toArray(Predicate[]::new)));
      }
      return cb.and(and.toArray(Predicate[]::new));
    };
  }

  /**
   * A query typed the way people dial is anchored at the start of the E.164 number: {@code 00…} is the international
   * prefix ({@code 00387…} → {@code +387…%}) and a single leading {@code 0} is the Serbian trunk prefix
   * ({@code 064} → {@code +38164%}, not "64 anywhere"). Other digits may sit anywhere in the number.
   */
  static String phonePattern(String digits) {
    if (digits.startsWith("00")) {
      return "+" + digits.substring(2) + "%";
    }
    if (digits.startsWith("0")) {
      return SERBIA_PREFIX + digits.substring(1) + "%";
    }
    return "%" + digits + "%";
  }

  static List<List<String>> permutations(List<String> items) {
    if (items.size() <= 1) {
      return List.of(items);
    }
    List<List<String>> result = new ArrayList<>();
    for (int i = 0; i < items.size(); i++) {
      List<String> rest = new ArrayList<>(items);
      String head = rest.remove(i);
      for (List<String> tail : permutations(rest)) {
        List<String> ordering = new ArrayList<>();
        ordering.add(head);
        ordering.addAll(tail);
        result.add(ordering);
      }
    }
    return result;
  }

  private static void flag(
      List<Predicate> and,
      jakarta.persistence.criteria.CriteriaBuilder cb,
      Expression<Boolean> column,
      Boolean wanted) {
    if (wanted != null) {
      and.add(cb.equal(column, wanted));
    }
  }
}
