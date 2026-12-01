package tech.goksi.vdv.action;

import java.time.LocalDate;

/** Number of shifts an activist worked on one action date (finished actions only). */
public record ShiftCountByDate(long activistId, LocalDate date, long shifts) {}
