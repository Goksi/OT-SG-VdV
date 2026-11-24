package tech.goksi.vdv.common.web;

import java.util.List;
import java.util.function.Function;
import org.springframework.data.domain.Page;

/** One page of a server-paged list (§C4.1). {@code page} is zero-based. */
public record PageResponse<T>(List<T> items, int page, int size, long totalElements, boolean hasNext) {

  public static <E, T> PageResponse<T> of(Page<E> page, Function<E, T> mapper) {
    return new PageResponse<>(
        page.getContent().stream().map(mapper).toList(),
        page.getNumber(),
        page.getSize(),
        page.getTotalElements(),
        page.hasNext());
  }
}
