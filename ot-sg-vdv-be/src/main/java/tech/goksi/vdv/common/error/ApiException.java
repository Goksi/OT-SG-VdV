package tech.goksi.vdv.common.error;

import java.util.List;

/** A business-rule failure; {@link GlobalExceptionHandler} turns it into a problem response with its code. */
public class ApiException extends RuntimeException {

  private final ErrorCode code;
  private final List<FieldErrorView> fieldErrors;

  public ApiException(ErrorCode code) {
    this(code, List.of());
  }

  public ApiException(ErrorCode code, List<FieldErrorView> fieldErrors) {
    super(code.name());
    this.code = code;
    this.fieldErrors = List.copyOf(fieldErrors);
  }

  public ErrorCode code() {
    return code;
  }

  public List<FieldErrorView> fieldErrors() {
    return fieldErrors;
  }
}
