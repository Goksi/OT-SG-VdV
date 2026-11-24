package tech.goksi.vdv.signup;

import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tech.goksi.vdv.action.ActionGuard;
import tech.goksi.vdv.activist.Activist;
import tech.goksi.vdv.activist.ActivistRepository;
import tech.goksi.vdv.activist.PhoneNormalizer;
import tech.goksi.vdv.activist.dto.ActivistRef;
import tech.goksi.vdv.common.text.NameNormalizer;
import tech.goksi.vdv.signup.dto.ImportPreview;
import tech.goksi.vdv.signup.dto.ImportPreview.Ambiguous;
import tech.goksi.vdv.signup.dto.ImportPreview.Candidate;
import tech.goksi.vdv.signup.dto.ImportPreview.Matched;
import tech.goksi.vdv.signup.dto.ImportPreview.NotFound;

/**
 * Matches pasted lines to live activists without writing anything (B3.4). It still takes the action's row lock through
 * {@link ActionGuard}, so a finished action answers 409 like every other shift endpoint.
 */
@Service
public class ImportPreviewService {

  private static final Comparator<Activist> BY_NAME =
      Comparator.comparing(Activist::getSearchLastName)
          .thenComparing(Activist::getSearchFirstName)
          .thenComparing(Activist::getId);

  /** A NAME line with more tokens than this is not looked up (R5); it keeps variants bounded. */
  private static final int MAX_NAME_TOKENS = 6;

  private final ActionGuard guard;
  private final PasteLineParser parser;
  private final PhoneNormalizer phones;
  private final ActivistRepository activists;
  private final ShiftSignupRepository signups;

  public ImportPreviewService(
      ActionGuard guard,
      PasteLineParser parser,
      PhoneNormalizer phones,
      ActivistRepository activists,
      ShiftSignupRepository signups) {
    this.guard = guard;
    this.parser = parser;
    this.phones = phones;
    this.activists = activists;
    this.signups = signups;
  }

  @Transactional
  public ImportPreview preview(long shiftId, String text) {
    guard.lockActiveByShift(shiftId);
    List<PasteLine> lines = parser.parse(text);

    // Batch the lookups for phones and multi-word names; single words are queried per line.
    Map<PasteLine, String> normalizedPhones = new HashMap<>();
    Set<String> phoneSet = new LinkedHashSet<>();
    Map<PasteLine, List<String>> nameTokens = new HashMap<>();
    Map<PasteLine, Collection<String>> nameVariants = new HashMap<>();
    Set<String> fullNames = new LinkedHashSet<>();
    for (PasteLine line : lines) {
      if (line.kind() == PasteLine.Kind.PHONE) {
        phones
            .normalize(line.value())
            .ifPresent(
                p -> {
                  normalizedPhones.put(line, p);
                  phoneSet.add(p);
                });
      } else {
        List<String> tokens = tokens(line.value());
        if (tokens.size() > MAX_NAME_TOKENS) {
          // Too long to be a person's name: straight to notFound, no lookup.
          nameTokens.put(line, List.of());
          continue;
        }
        nameTokens.put(line, tokens);
        if (tokens.size() >= 2) {
          Collection<String> variants = fullNameVariants(tokens);
          nameVariants.put(line, variants);
          fullNames.addAll(variants);
        }
      }
    }
    Map<String, Activist> byPhone = new HashMap<>();
    if (!phoneSet.isEmpty()) {
      activists.findLiveByPhoneIn(phoneSet).forEach(a -> byPhone.put(a.getPhone(), a));
    }
    Map<String, List<Activist>> byFullName = new HashMap<>();
    if (!fullNames.isEmpty()) {
      for (Activist a : activists.findLiveByFullNames(fullNames)) {
        byFullName.computeIfAbsent(a.getSearchFirstName() + " " + a.getSearchLastName(), k -> new ArrayList<>()).add(a);
      }
    }

    List<Resolved> resolved = new ArrayList<>();
    Set<Long> allIds = new HashSet<>();
    for (PasteLine line : lines) {
      List<Activist> hits;
      if (line.kind() == PasteLine.Kind.PHONE) {
        String phone = normalizedPhones.get(line);
        Activist hit = phone == null ? null : byPhone.get(phone);
        hits = hit == null ? List.of() : List.of(hit);
      } else {
        List<String> tokens = nameTokens.get(line);
        if (tokens.isEmpty()) {
          hits = List.of();
        } else if (tokens.size() == 1) {
          hits = activists.findLiveByFirstOrLast(tokens.get(0));
        } else {
          Map<Long, Activist> distinct = new HashMap<>();
          for (String name : nameVariants.get(line)) {
            byFullName.getOrDefault(name, List.of()).forEach(a -> distinct.put(a.getId(), a));
          }
          hits = new ArrayList<>(distinct.values());
        }
      }
      List<Activist> sorted = hits.stream().sorted(BY_NAME).toList();
      sorted.forEach(a -> allIds.add(a.getId()));
      resolved.add(new Resolved(line, normalizedPhones.get(line), sorted));
    }

    Set<Long> signedUp = allIds.isEmpty() ? Set.of() : signups.findSignedUpActivistIds(shiftId, allIds);
    List<Matched> matched = new ArrayList<>();
    List<Ambiguous> ambiguous = new ArrayList<>();
    List<NotFound> notFound = new ArrayList<>();
    Set<Long> matchedIds = new HashSet<>();
    for (Resolved r : resolved) {
      if (r.hits().size() == 1) {
        Activist a = r.hits().get(0);
        // An activist matched by several lines stays at the first one only.
        if (matchedIds.add(a.getId())) {
          matched.add(new Matched(r.line().line(), ActivistRef.of(a), signedUp.contains(a.getId())));
        }
      } else if (r.hits().size() > 1) {
        List<Candidate> candidates =
            r.hits().stream().map(a -> new Candidate(ActivistRef.of(a), signedUp.contains(a.getId()))).toList();
        ambiguous.add(new Ambiguous(r.line().line(), candidates));
      } else {
        notFound.add(notFound(r));
      }
    }
    return new ImportPreview(matched, ambiguous, notFound);
  }

  private static NotFound notFound(Resolved r) {
    PasteLine line = r.line();
    if (line.kind() == PasteLine.Kind.PHONE) {
      String phone = r.normalizedPhone() != null ? r.normalizedPhone() : line.value();
      return new NotFound(line.line(), ImportPreview.Kind.PHONE, phone, null, null);
    }
    if (line.value().codePoints().noneMatch(Character::isLetter)) {
      // Digits only (e.g. a 7-digit number): nothing sensible to prefill.
      return new NotFound(line.line(), ImportPreview.Kind.NAME, null, null, null);
    }
    String[] words = line.value().split("\\s+", 2);
    String last = words.length > 1 ? words[1] : null;
    return new NotFound(line.line(), ImportPreview.Kind.NAME, null, words[0], last);
  }

  private static List<String> tokens(String value) {
    String normalized = NameNormalizer.normalize(value);
    return normalized.isEmpty() ? List.of() : List.of(normalized.split(" "));
  }

  /** Every "first last" reading of the tokens, in both orders, for each split point. */
  private static Collection<String> fullNameVariants(List<String> tokens) {
    Set<String> names = new LinkedHashSet<>();
    for (int i = 1; i < tokens.size(); i++) {
      String head = String.join(" ", tokens.subList(0, i));
      String tail = String.join(" ", tokens.subList(i, tokens.size()));
      names.add(head + " " + tail);
      names.add(tail + " " + head);
    }
    return names;
  }

  private record Resolved(PasteLine line, String normalizedPhone, List<Activist> hits) {}
}
