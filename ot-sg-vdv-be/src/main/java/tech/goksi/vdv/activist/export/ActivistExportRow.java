package tech.goksi.vdv.activist.export;

import java.time.LocalDate;
import java.util.Map;

/** One exported activist: person columns plus the number of shifts per date. */
public record ActivistExportRow(
    String firstName,
    String lastName,
    String phone,
    String email,
    Map<LocalDate, Integer> shiftsByDate) {}
