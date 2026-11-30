package tech.goksi.vdv.activist.export;

/** A rendered export: the suggested download name and the xlsx bytes. */
public record ActivistExport(String fileName, byte[] content) {}
